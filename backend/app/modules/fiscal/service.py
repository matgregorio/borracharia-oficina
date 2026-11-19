from datetime import datetime, timezone
from decimal import Decimal, ROUND_HALF_UP
import hashlib
import re
from typing import Any
import uuid

import sqlalchemy as sa
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.config import get_settings
from app.core.audit.service import log_audit
from app.core.contracts import service_registry
from app.core.contracts.fiscal import FiscalConfigStatusContract
from app.core.contracts.inventory import InventoryServiceContract
from app.core.contracts.work_orders import (
    WorkOrderFiscalItemSnapshot,
    WorkOrderFiscalSnapshot,
    WorkOrderServiceContract,
)
from app.core.exceptions import AppException
from app.modules.fiscal.crypto import (
    decrypt_bytes,
    decrypt_json,
    decrypt_text,
    encrypt_bytes,
    encrypt_json,
    encrypt_text,
    validate_and_parse_pkcs12,
)
from app.modules.fiscal.enums import (
    FiscalAttemptOperation,
    FiscalAttemptStatus,
    FiscalDocumentStatus,
    FiscalDocumentType,
    FiscalEnvironment,
    FiscalTaxRegime,
)
from app.modules.fiscal.models import FiscalAttempt, FiscalDocument, FiscalUnitConfig
from app.modules.fiscal.providers import (
    FiscalEmissionRequest,
    FiscalIssuerData,
    FiscalItemData,
    FiscalProvider,
    FiscalProviderResult,
    FiscalRecipientData,
    fake_fiscal_provider,
    real_fiscal_provider,
)
from app.modules.fiscal.schemas import (
    FiscalAttemptResponse,
    FiscalCancelRequest,
    FiscalDocumentDetailResponse,
    FiscalDocumentItemSnapshot,
    FiscalDocumentResponse,
    FiscalEmitRequest,
    FiscalEnvironmentUpdateRequest,
    FiscalRecipientOverride,
    FiscalRecipientSnapshot,
    FiscalUnitConfigResponse,
    FiscalUnitConfigUpdateRequest,
    digits_only,
    format_decimal,
)
from app.modules.fiscal.storage import read_fiscal_file, save_fiscal_file

_DIGITS_ONLY_RE = re.compile(r"\D+")


def _escape_like(text: str, escape_char: str = "\\") -> str:
    return (
        text.replace(escape_char, escape_char + escape_char)
        .replace("%", escape_char + "%")
        .replace("_", escape_char + "_")
    )


def _scope_idempotency_key(
    unit_id: uuid.UUID,
    work_order_id: uuid.UUID,
    doc_type: FiscalDocumentType,
    raw_key: str | None,
) -> str:
    cleaned = (raw_key or "").strip()
    if not cleaned:
        digest = hashlib.sha256(
            f"{unit_id}:{work_order_id}:{doc_type.value}:{uuid.uuid4().hex}".encode("utf-8")
        ).hexdigest()
        return f"auto:{digest}"
    digest = hashlib.sha256(
        f"{unit_id}:{work_order_id}:{doc_type.value}:{cleaned}".encode("utf-8")
    ).hexdigest()
    return f"scoped:{digest}"


def _get_effective_provider_name(config: FiscalUnitConfig | None = None) -> str:
    configured = (get_settings().fiscal_provider or "").strip().lower()
    if configured:
        return configured
    if config and config.provider_name:
        return config.provider_name.strip().lower()
    return "fake"


def _resolve_provider(provider_name: str) -> FiscalProvider:
    if provider_name == "fake":
        return fake_fiscal_provider
    return real_fiscal_provider


def _sanitize_error_message(message: str | None) -> str | None:
    if not message:
        return None
    cleaned = message.strip()
    if len(cleaned) > 500:
        cleaned = cleaned[:497] + "..."
    return cleaned


def _evaluate_completeness(
    config: FiscalUnitConfig | None,
    effective_provider: str,
) -> tuple[bool, list[str]]:
    if config is None:
        return False, [
            "CNPJ da unidade",
            "Razão Social",
            "Regime Tributário",
            "Endereço fiscal completo (CEP, rua, número, bairro, cidade, UF e Código IBGE)",
            "Pelo menos 1 tipo de nota habilitado (NFS-e, NFC-e ou NF-e)",
            "Certificado digital A1 (.pfx/.p12) e senha",
        ]

    missing: list[str] = []
    if not config.cnpj or len(_DIGITS_ONLY_RE.sub("", config.cnpj)) != 14:
        missing.append("CNPJ da unidade (14 dígitos)")
    if not config.legal_name or not config.legal_name.strip():
        missing.append("Razão Social")
    if not config.tax_regime:
        missing.append("Regime Tributário")

    address_ok = all(
        [
            config.cep and len(_DIGITS_ONLY_RE.sub("", config.cep)) == 8,
            config.street and config.street.strip(),
            config.address_number and config.address_number.strip(),
            config.neighborhood and config.neighborhood.strip(),
            config.city and config.city.strip(),
            config.city_ibge_code and len(_DIGITS_ONLY_RE.sub("", config.city_ibge_code)) == 7,
            config.state and len(config.state.strip()) == 2,
        ]
    )
    if not address_ok:
        missing.append(
            "Endereço fiscal completo (CEP, rua, número, bairro, cidade, UF e Código IBGE)"
        )

    any_type_enabled = bool(
        config.nfse_enabled or config.nfce_enabled or config.nfe_enabled
    )
    if not any_type_enabled:
        missing.append("Pelo menos 1 tipo de nota habilitado (NFS-e, NFC-e ou NF-e)")

    if config.nfse_enabled:
        if not config.municipal_registration or not config.municipal_registration.strip():
            missing.append("Inscrição Municipal (obrigatória para NFS-e)")
        if not config.nfse_series or config.nfse_next_number < 1:
            missing.append("Série e próximo número da NFS-e")

    if config.nfce_enabled:
        if not config.state_registration or not config.state_registration.strip():
            missing.append("Inscrição Estadual (obrigatória para NFC-e)")
        if not config.nfce_series or config.nfce_next_number < 1:
            missing.append("Série e próximo número da NFC-e")
        if effective_provider != "fake" and (
            not config.csc_id or not config.csc_token_encrypted
        ):
            missing.append("ID do CSC e Código CSC (obrigatórios para NFC-e)")

    if config.nfe_enabled:
        if not config.state_registration or not config.state_registration.strip():
            missing.append("Inscrição Estadual (obrigatória para NF-e)")
        if not config.nfe_series or config.nfe_next_number < 1:
            missing.append("Série e próximo número da NF-e")

    now = datetime.now(timezone.utc)
    if not config.certificate_pfx_encrypted or not config.certificate_password_encrypted:
        missing.append("Certificado digital A1 (.pfx/.p12) e senha")
    elif config.certificate_expires_at is None:
        missing.append("Validade do certificado digital A1")
    else:
        exp = config.certificate_expires_at
        if exp.tzinfo is None:
            exp = exp.replace(tzinfo=timezone.utc)
        if exp <= now:
            missing.append("Certificado digital A1 válido (o atual está vencido)")

    if effective_provider != "fake":
        creds_ok = False
        if config.provider_credentials_encrypted:
            try:
                creds = decrypt_json(config.provider_credentials_encrypted)
                creds_ok = bool(creds.get("api_key"))
            except AppException:
                creds_ok = False
        if not creds_ok:
            missing.append("Credenciais de API do provedor fiscal")

    return len(missing) == 0, missing


class FiscalService(FiscalConfigStatusContract):
    """Serviço de configuração e emissão manual do módulo Fiscal."""

    def is_config_complete(self, db: Session, unit_id: uuid.UUID) -> bool:
        config = db.execute(
            sa.select(FiscalUnitConfig).where(FiscalUnitConfig.unit_id == unit_id)
        ).scalar_one_or_none()
        effective_provider = _get_effective_provider_name(config)
        is_complete, _ = _evaluate_completeness(config, effective_provider)
        return is_complete

    def serialize_config(
        self,
        unit_id: uuid.UUID,
        config: FiscalUnitConfig | None,
    ) -> FiscalUnitConfigResponse:
        effective_provider = _get_effective_provider_name(config)
        is_complete, missing = _evaluate_completeness(config, effective_provider)

        if config is None:
            return FiscalUnitConfigResponse(
                unit_id=unit_id,
                environment=FiscalEnvironment.HOMOLOGATION,
                provider_name=effective_provider,
                is_complete=False,
                missing_fields=missing,
            )

        return FiscalUnitConfigResponse(
            id=config.id,
            unit_id=config.unit_id,
            cnpj=config.cnpj,
            legal_name=config.legal_name,
            trade_name=config.trade_name,
            state_registration=config.state_registration,
            municipal_registration=config.municipal_registration,
            cnae_main=config.cnae_main,
            tax_regime=FiscalTaxRegime(config.tax_regime) if config.tax_regime else None,
            cep=config.cep,
            street=config.street,
            address_number=config.address_number,
            complement=config.complement,
            neighborhood=config.neighborhood,
            city=config.city,
            city_ibge_code=config.city_ibge_code,
            state=config.state,
            phone=config.phone,
            email=config.email,
            environment=FiscalEnvironment(config.environment),
            production_confirmed_at=config.production_confirmed_at,
            production_confirmed_by=config.production_confirmed_by,
            provider_name=effective_provider,
            provider_account_id=config.provider_account_id,
            has_provider_credentials=bool(config.provider_credentials_encrypted),
            csc_id=config.csc_id,
            has_csc=bool(config.csc_id and config.csc_token_encrypted),
            has_certificate=bool(config.certificate_pfx_encrypted),
            has_certificate_password=bool(config.certificate_password_encrypted),
            certificate_filename=config.certificate_filename,
            certificate_subject=config.certificate_subject,
            certificate_expires_at=config.certificate_expires_at,
            certificate_uploaded_at=config.certificate_uploaded_at,
            nfse_enabled=config.nfse_enabled,
            nfse_series=config.nfse_series,
            nfse_next_number=config.nfse_next_number,
            nfce_enabled=config.nfce_enabled,
            nfce_series=config.nfce_series,
            nfce_next_number=config.nfce_next_number,
            nfe_enabled=config.nfe_enabled,
            nfe_series=config.nfe_series,
            nfe_next_number=config.nfe_next_number,
            default_service_code=config.default_service_code,
            default_iss_rate=format_decimal(config.default_iss_rate),
            default_ncm=config.default_ncm,
            default_cfop_product=config.default_cfop_product,
            default_csosn=config.default_csosn,
            is_complete=is_complete,
            missing_fields=missing,
            updated_at=config.updated_at,
        )

    def _get_or_create_config(
        self,
        db: Session,
        unit_id: uuid.UUID,
        *,
        for_update: bool = False,
    ) -> FiscalUnitConfig:
        stmt = sa.select(FiscalUnitConfig).where(FiscalUnitConfig.unit_id == unit_id)
        if for_update:
            stmt = stmt.with_for_update()
        config = db.execute(stmt).scalar_one_or_none()
        if config is None:
            config = FiscalUnitConfig(
                unit_id=unit_id,
                environment=FiscalEnvironment.HOMOLOGATION.value,
                provider_name=_get_effective_provider_name(),
            )
            db.add(config)
            db.flush()
        return config

    def get_config(self, db: Session, unit_id: uuid.UUID) -> FiscalUnitConfigResponse:
        config = db.execute(
            sa.select(FiscalUnitConfig).where(FiscalUnitConfig.unit_id == unit_id)
        ).scalar_one_or_none()
        return self.serialize_config(unit_id, config)

    def update_config(
        self,
        db: Session,
        *,
        unit_id: uuid.UUID,
        payload: FiscalUnitConfigUpdateRequest,
        actor_id: uuid.UUID,
        ip_address: str | None,
    ) -> FiscalUnitConfigResponse:
        config = self._get_or_create_config(db, unit_id, for_update=True)

        config.cnpj = payload.cnpj
        config.legal_name = payload.legal_name
        config.trade_name = payload.trade_name
        config.state_registration = payload.state_registration
        config.municipal_registration = payload.municipal_registration
        config.cnae_main = payload.cnae_main
        config.tax_regime = payload.tax_regime.value if payload.tax_regime else None
        config.cep = payload.cep
        config.street = payload.street
        config.address_number = payload.address_number
        config.complement = payload.complement
        config.neighborhood = payload.neighborhood
        config.city = payload.city
        config.city_ibge_code = payload.city_ibge_code
        config.state = payload.state
        config.phone = payload.phone
        config.email = payload.email

        config.provider_name = _get_effective_provider_name(config)
        config.provider_account_id = payload.provider_account_id

        # Preserva segredos existentes quando omitidos ou nulos no PUT
        existing_creds: dict[str, Any] = {}
        if config.provider_credentials_encrypted:
            try:
                existing_creds = decrypt_json(config.provider_credentials_encrypted)
            except AppException:
                existing_creds = {}

        updated_creds = dict(existing_creds)
        if payload.provider_api_key is not None and payload.provider_api_key.strip():
            updated_creds["api_key"] = payload.provider_api_key.strip()
        if payload.provider_api_secret is not None and payload.provider_api_secret.strip():
            updated_creds["api_secret"] = payload.provider_api_secret.strip()
        if updated_creds:
            config.provider_credentials_encrypted = encrypt_json(updated_creds)

        config.csc_id = payload.csc_id
        if payload.csc_token is not None and payload.csc_token.strip():
            config.csc_token_encrypted = encrypt_text(payload.csc_token.strip())

        config.nfse_enabled = payload.nfse_enabled
        config.nfse_series = payload.nfse_series
        config.nfse_next_number = payload.nfse_next_number
        config.nfce_enabled = payload.nfce_enabled
        config.nfce_series = payload.nfce_series
        config.nfce_next_number = payload.nfce_next_number
        config.nfe_enabled = payload.nfe_enabled
        config.nfe_series = payload.nfe_series
        config.nfe_next_number = payload.nfe_next_number

        config.default_service_code = payload.default_service_code
        config.default_iss_rate = (
            Decimal(payload.default_iss_rate)
            if payload.default_iss_rate is not None
            else None
        )
        config.default_ncm = payload.default_ncm
        config.default_cfop_product = payload.default_cfop_product
        config.default_csosn = payload.default_csosn
        config.updated_by = actor_id
        config.updated_at = datetime.now(timezone.utc)

        log_audit(
            db,
            user_id=actor_id,
            unit_id=unit_id,
            action="FISCAL_CONFIG_UPDATED",
            entity_type="fiscal_unit_config",
            entity_id=config.id,
            ip_address=ip_address,
            details={
                "tax_regime": config.tax_regime,
                "nfse_enabled": config.nfse_enabled,
                "nfce_enabled": config.nfce_enabled,
                "nfe_enabled": config.nfe_enabled,
                "environment": config.environment,
            },
        )
        db.commit()
        db.refresh(config)
        return self.serialize_config(unit_id, config)

    def upload_certificate(
        self,
        db: Session,
        *,
        unit_id: uuid.UUID,
        pfx_bytes: bytes,
        password: str,
        filename: str | None,
        actor_id: uuid.UUID,
        ip_address: str | None,
    ) -> FiscalUnitConfigResponse:
        metadata = validate_and_parse_pkcs12(pfx_bytes, password, filename)
        config = self._get_or_create_config(db, unit_id, for_update=True)

        now = datetime.now(timezone.utc)
        config.certificate_pfx_encrypted = encrypt_bytes(pfx_bytes)
        config.certificate_password_encrypted = encrypt_text(password)
        config.certificate_filename = metadata.filename
        config.certificate_subject = metadata.subject
        config.certificate_expires_at = metadata.expires_at
        config.certificate_uploaded_at = now
        config.updated_by = actor_id
        config.updated_at = now

        log_audit(
            db,
            user_id=actor_id,
            unit_id=unit_id,
            action="FISCAL_CERTIFICATE_UPLOADED",
            entity_type="fiscal_unit_config",
            entity_id=config.id,
            ip_address=ip_address,
            details={
                "certificate_filename": metadata.filename,
                "certificate_subject": metadata.subject,
                "certificate_expires_at": metadata.expires_at.isoformat(),
            },
        )
        db.commit()
        db.refresh(config)
        return self.serialize_config(unit_id, config)

    def update_environment(
        self,
        db: Session,
        *,
        unit_id: uuid.UUID,
        payload: FiscalEnvironmentUpdateRequest,
        actor_id: uuid.UUID,
        ip_address: str | None,
    ) -> FiscalUnitConfigResponse:
        config = self._get_or_create_config(db, unit_id, for_update=True)
        effective_provider = _get_effective_provider_name(config)

        if payload.environment == FiscalEnvironment.PRODUCTION:
            phrase = (payload.confirmation_phrase or "").strip().upper()
            if not payload.confirm_production or phrase != "PRODUCAO":
                raise AppException(
                    status_code=422,
                    code="FISCAL_PRODUCTION_CONFIRMATION_REQUIRED",
                    message=(
                        "Para ativar o modo PRODUÇÃO, é obrigatória a confirmação explícita "
                        "do dono (confirm_production=true e frase 'PRODUCAO')."
                    ),
                )

            is_complete, missing = _evaluate_completeness(config, effective_provider)
            if not is_complete:
                raise AppException(
                    status_code=409,
                    code="FISCAL_CONFIG_INCOMPLETE",
                    message=(
                        "Não é possível mudar para PRODUÇÃO com configuração fiscal incompleta. "
                        f"Pendências: {', '.join(missing)}."
                    ),
                )

            app_env = get_settings().app_env.strip().lower()
            if effective_provider == "fake" and app_env not in {"development", "test"}:
                raise AppException(
                    status_code=409,
                    code="FISCAL_REAL_PROVIDER_REQUIRED",
                    message=(
                        "Não é permitido ativar ambiente de PRODUÇÃO com provedor simulado ('fake'). "
                        "Configure um provedor fiscal real antes de alternar."
                    ),
                )

            now = datetime.now(timezone.utc)
            config.environment = FiscalEnvironment.PRODUCTION.value
            config.production_confirmed_at = now
            config.production_confirmed_by = actor_id
        else:
            config.environment = FiscalEnvironment.HOMOLOGATION.value

        config.updated_by = actor_id
        config.updated_at = datetime.now(timezone.utc)

        log_audit(
            db,
            user_id=actor_id,
            unit_id=unit_id,
            action="FISCAL_ENVIRONMENT_CHANGED",
            entity_type="fiscal_unit_config",
            entity_id=config.id,
            ip_address=ip_address,
            details={"environment": config.environment},
        )
        db.commit()
        db.refresh(config)
        return self.serialize_config(unit_id, config)

    def _serialize_document_summary(self, doc: FiscalDocument) -> FiscalDocumentResponse:
        return FiscalDocumentResponse(
            id=doc.id,
            unit_id=doc.unit_id,
            work_order_id=doc.work_order_id,
            work_order_number=doc.work_order_number,
            vehicle_plate=doc.vehicle_plate,
            client_name=doc.client_name,
            doc_type=FiscalDocumentType(doc.doc_type),
            environment=FiscalEnvironment(doc.environment),
            status=FiscalDocumentStatus(doc.status),
            series=doc.series,
            number=doc.number,
            provider_name=doc.provider_name,
            external_id=doc.external_id,
            access_key=doc.access_key,
            protocol_number=doc.protocol_number,
            total_services=format_decimal(doc.total_services) or "0.00",
            total_products=format_decimal(doc.total_products) or "0.00",
            discount_amount=format_decimal(doc.discount_amount) or "0.00",
            total_amount=format_decimal(doc.total_amount) or "0.00",
            has_xml=bool(doc.xml_storage_path),
            has_pdf=bool(doc.pdf_storage_path),
            last_error_code=doc.last_error_code,
            last_error_message=doc.last_error_message,
            cancellation_reason=doc.cancellation_reason,
            issued_at=doc.issued_at,
            authorized_at=doc.authorized_at,
            canceled_at=doc.canceled_at,
            created_by=doc.created_by,
            canceled_by=doc.canceled_by,
            created_at=doc.created_at,
            updated_at=doc.updated_at,
        )

    def _serialize_document_detail(self, doc: FiscalDocument) -> FiscalDocumentDetailResponse:
        summary = self._serialize_document_summary(doc)
        items_snapshot = [
            FiscalDocumentItemSnapshot(**item)
            for item in (doc.items_snapshot_json or [])
        ]
        recipient_snapshot = FiscalRecipientSnapshot(**(doc.recipient_snapshot_json or {}))
        attempts = [
            FiscalAttemptResponse(
                id=att.id,
                attempt_number=att.attempt_number,
                operation=att.operation,  # type: ignore[arg-type]
                provider_name=att.provider_name,
                status=att.status,  # type: ignore[arg-type]
                http_status=att.http_status,
                provider_code=att.provider_code,
                provider_message=att.provider_message,
                actor_user_id=att.actor_user_id,
                created_at=att.created_at,
            )
            for att in (doc.attempts or [])
        ]
        return FiscalDocumentDetailResponse(
            **summary.model_dump(),
            items_snapshot=items_snapshot,
            recipient_snapshot=recipient_snapshot,
            attempts=attempts,
        )

    def list_documents(
        self,
        db: Session,
        *,
        unit_id: uuid.UUID,
        status_filter: FiscalDocumentStatus | None = None,
        doc_type: FiscalDocumentType | None = None,
        work_order_id: uuid.UUID | None = None,
        q: str | None = None,
        page: int = 1,
        page_size: int = 20,
    ) -> tuple[list[FiscalDocumentResponse], int]:
        stmt = sa.select(FiscalDocument).where(FiscalDocument.unit_id == unit_id)

        if status_filter is not None:
            stmt = stmt.where(FiscalDocument.status == status_filter.value)
        if doc_type is not None:
            stmt = stmt.where(FiscalDocument.doc_type == doc_type.value)
        if work_order_id is not None:
            stmt = stmt.where(FiscalDocument.work_order_id == work_order_id)
        if q and q.strip():
            term = q.strip()
            pattern = f"%{_escape_like(term)}%"
            filters = [
                FiscalDocument.vehicle_plate.ilike(pattern, escape="\\"),
                FiscalDocument.client_name.ilike(pattern, escape="\\"),
                FiscalDocument.access_key.ilike(pattern, escape="\\"),
            ]
            if term.isdigit():
                num_val = int(term)
                filters.append(FiscalDocument.number == num_val)
                filters.append(FiscalDocument.work_order_number == num_val)
            stmt = stmt.where(sa.or_(*filters))

        total = int(
            db.execute(sa.select(sa.func.count()).select_from(stmt.subquery())).scalar_one()
        )
        rows = (
            db.execute(
                stmt.order_by(FiscalDocument.created_at.desc())
                .offset((page - 1) * page_size)
                .limit(page_size)
            )
            .scalars()
            .all()
        )
        return [self._serialize_document_summary(r) for r in rows], total

    def get_document(
        self,
        db: Session,
        *,
        unit_id: uuid.UUID,
        document_id: uuid.UUID,
    ) -> FiscalDocumentDetailResponse:
        doc = db.execute(
            sa.select(FiscalDocument).where(
                FiscalDocument.unit_id == unit_id,
                FiscalDocument.id == document_id,
            )
        ).scalar_one_or_none()
        if doc is None:
            raise AppException(
                status_code=404,
                code="FISCAL_DOCUMENT_NOT_FOUND",
                message="Nota fiscal não encontrada nesta unidade.",
            )
        return self._serialize_document_detail(doc)

    def _build_issuer_data(self, config: FiscalUnitConfig) -> FiscalIssuerData:
        creds: dict[str, Any] = {}
        if config.provider_credentials_encrypted:
            creds = decrypt_json(config.provider_credentials_encrypted)

        pfx_bytes = (
            decrypt_bytes(config.certificate_pfx_encrypted)
            if config.certificate_pfx_encrypted
            else None
        )
        cert_password = (
            decrypt_text(config.certificate_password_encrypted)
            if config.certificate_password_encrypted
            else None
        )
        csc_token = (
            decrypt_text(config.csc_token_encrypted)
            if config.csc_token_encrypted
            else None
        )

        return FiscalIssuerData(
            unit_id=config.unit_id,
            cnpj=config.cnpj or "",
            legal_name=config.legal_name or "",
            trade_name=config.trade_name,
            state_registration=config.state_registration,
            municipal_registration=config.municipal_registration,
            cnae_main=config.cnae_main,
            tax_regime=FiscalTaxRegime(
                config.tax_regime or FiscalTaxRegime.SIMPLES_NACIONAL.value
            ),
            cep=config.cep or "",
            street=config.street or "",
            address_number=config.address_number or "",
            complement=config.complement,
            neighborhood=config.neighborhood or "",
            city=config.city or "",
            city_ibge_code=config.city_ibge_code or "",
            state=config.state or "",
            phone=config.phone,
            email=config.email,
            provider_account_id=config.provider_account_id,
            csc_id=config.csc_id,
            default_service_code=config.default_service_code,
            default_iss_rate=config.default_iss_rate,
            default_csosn=config.default_csosn,
            certificate_pfx_bytes=pfx_bytes,
            certificate_password=cert_password,
            provider_api_key=creds.get("api_key"),
            provider_api_secret=creds.get("api_secret"),
            csc_token=csc_token,
        )

    def _prepare_items_and_totals(
        self,
        db: Session,
        *,
        unit_id: uuid.UUID,
        config: FiscalUnitConfig,
        wo: WorkOrderFiscalSnapshot,
        doc_type: FiscalDocumentType,
        service_code_override: str | None,
    ) -> tuple[list[FiscalItemData], list[dict[str, Any]], Decimal, Decimal, Decimal, Decimal]:
        if doc_type == FiscalDocumentType.NFSE:
            selected_raw: list[WorkOrderFiscalItemSnapshot] = wo.service_items
        else:
            selected_raw = wo.product_items

        if not selected_raw:
            tipo_label = (
                "serviços (mão de obra)"
                if doc_type == FiscalDocumentType.NFSE
                else "produtos/peças"
            )
            raise AppException(
                status_code=422,
                code="FISCAL_NO_ELIGIBLE_ITEMS",
                message=f"Esta Ordem de Serviço não possui itens de {tipo_label} para emitir {doc_type.value}.",
            )

        inventory_contract = service_registry.get(InventoryServiceContract)
        product_snapshots = {}
        if doc_type != FiscalDocumentType.NFSE:
            product_ids = [it.product_id for it in selected_raw if it.product_id is not None]
            if inventory_contract is not None and product_ids:
                product_snapshots = inventory_contract.get_products_snapshots(
                    db, unit_id, product_ids
                )

        provider_items: list[FiscalItemData] = []
        snapshot_dicts: list[dict[str, Any]] = []
        clean_svc_override = service_code_override.strip() if service_code_override else None

        for it in selected_raw:
            if doc_type == FiscalDocumentType.NFSE:
                svc_code = it.service_code or clean_svc_override or config.default_service_code
                if not svc_code:
                    raise AppException(
                        status_code=422,
                        code="FISCAL_ITEM_MISSING_TAX_DATA",
                        message=(
                            f"O serviço '{it.name}' não possui código de serviço municipal (NFS-e). "
                            "Informe o código do serviço antes de emitir."
                        ),
                    )
                provider_items.append(
                    FiscalItemData(
                        item_type="SERVICE",
                        description=it.name,
                        quantity=it.quantity,
                        unit_price=Decimal(it.unit_price),
                        total_price=Decimal(it.total_price),
                        unit_measure="UN",
                        service_code=svc_code,
                        iss_rate=config.default_iss_rate,
                    )
                )
                snapshot_dicts.append(
                    {
                        "item_type": "SERVICE",
                        "product_id": None,
                        "name": it.name,
                        "quantity": it.quantity,
                        "unit_price": format_decimal(Decimal(it.unit_price)) or "0.00",
                        "total_price": format_decimal(Decimal(it.total_price)) or "0.00",
                        "unit_measure": "UN",
                        "ncm": None,
                        "cfop": None,
                        "cest": None,
                        "service_code": svc_code,
                    }
                )
            else:
                snap = product_snapshots.get(it.product_id) if it.product_id else None
                ncm = (snap.ncm if snap else None) or config.default_ncm
                cfop = (snap.cfop if snap else None) or config.default_cfop_product
                cest = snap.cest if snap else None
                unit_measure = snap.unit_measure if snap else "UN"

                if not ncm or not cfop:
                    raise AppException(
                        status_code=422,
                        code="FISCAL_ITEM_MISSING_TAX_DATA",
                        message=(
                            f"O produto '{it.name}' não possui NCM ou CFOP configurado. "
                            "Preencha os dados fiscais do produto (ou padrão da unidade) antes de emitir."
                        ),
                    )

                provider_items.append(
                    FiscalItemData(
                        item_type="PRODUCT",
                        description=it.name,
                        quantity=it.quantity,
                        unit_price=Decimal(it.unit_price),
                        total_price=Decimal(it.total_price),
                        unit_measure=unit_measure,
                        ncm=ncm,
                        cfop=cfop,
                        cest=cest,
                        csosn=config.default_csosn,
                    )
                )
                snapshot_dicts.append(
                    {
                        "item_type": "PRODUCT",
                        "product_id": str(it.product_id) if it.product_id else None,
                        "name": it.name,
                        "quantity": it.quantity,
                        "unit_price": format_decimal(Decimal(it.unit_price)) or "0.00",
                        "total_price": format_decimal(Decimal(it.total_price)) or "0.00",
                        "unit_measure": unit_measure,
                        "ncm": ncm,
                        "cfop": cfop,
                        "cest": cest,
                        "service_code": None,
                    }
                )

        gross_selected = sum(
            (Decimal(it.total_price) for it in selected_raw), Decimal("0.00")
        )
        wo_gross = Decimal(wo.subtotal_services) + Decimal(wo.subtotal_products)
        wo_discount = Decimal(wo.discount or Decimal("0.00"))

        if wo_discount > Decimal("0.00") and wo_gross > Decimal("0.00"):
            ratio = gross_selected / wo_gross
            doc_discount = (wo_discount * ratio).quantize(
                Decimal("0.01"), rounding=ROUND_HALF_UP
            )
            if doc_discount > gross_selected:
                doc_discount = gross_selected
        else:
            doc_discount = Decimal("0.00")

        total_amount = (gross_selected - doc_discount).quantize(
            Decimal("0.01"), rounding=ROUND_HALF_UP
        )
        if total_amount < Decimal("0.00"):
            total_amount = Decimal("0.00")

        total_services = (
            gross_selected if doc_type == FiscalDocumentType.NFSE else Decimal("0.00")
        )
        total_products = (
            gross_selected if doc_type != FiscalDocumentType.NFSE else Decimal("0.00")
        )
        return (
            provider_items,
            snapshot_dicts,
            total_services,
            total_products,
            doc_discount,
            total_amount,
        )

    def _build_recipient(
        self,
        *,
        wo: WorkOrderFiscalSnapshot,
        doc_type: FiscalDocumentType,
        override: FiscalRecipientOverride | None,
    ) -> tuple[FiscalRecipientData, dict[str, Any]]:
        full_name = (
            override.full_name.strip()
            if override and override.full_name and override.full_name.strip()
            else wo.client_name
        )
        cpf_cnpj = (
            override.cpf_cnpj
            if override and override.cpf_cnpj
            else digits_only(wo.client_cpf_cnpj)
        )
        ie_indicator = (override.ie_indicator if override and override.ie_indicator else "9")
        cep = override.cep if override else None
        street = override.street.strip() if override and override.street else None
        number = override.number.strip() if override and override.number else None
        complement = (
            override.complement.strip() if override and override.complement else None
        )
        neighborhood = (
            override.neighborhood.strip() if override and override.neighborhood else None
        )
        city = override.city.strip() if override and override.city else None
        city_ibge_code = override.city_ibge_code if override else None
        state = override.state.strip().upper() if override and override.state else None

        if doc_type == FiscalDocumentType.NFE:
            missing_rec: list[str] = []
            if not full_name:
                missing_rec.append("Nome/Razão Social")
            if not cpf_cnpj or len(cpf_cnpj) not in (11, 14):
                missing_rec.append("CPF/CNPJ")
            if not cep or len(cep) != 8:
                missing_rec.append("CEP")
            if not street:
                missing_rec.append("Logradouro")
            if not number:
                missing_rec.append("Número")
            if not neighborhood:
                missing_rec.append("Bairro")
            if not city:
                missing_rec.append("Cidade")
            if not city_ibge_code or len(city_ibge_code) != 7:
                missing_rec.append("Código IBGE (7 dígitos)")
            if not state or len(state) != 2:
                missing_rec.append("UF")

            if missing_rec:
                raise AppException(
                    status_code=422,
                    code="FISCAL_RECIPIENT_INCOMPLETE",
                    message=(
                        "Para emitir NF-e, preencha os dados obrigatórios do destinatário: "
                        f"{', '.join(missing_rec)}."
                    ),
                )

        recipient_data = FiscalRecipientData(
            full_name=full_name or "Consumidor Final",
            cpf_cnpj=cpf_cnpj,
            ie_indicator=ie_indicator,
            phone=wo.client_phone,
            cep=cep,
            street=street,
            address_number=number,
            complement=complement,
            neighborhood=neighborhood,
            city=city,
            city_ibge_code=city_ibge_code,
            state=state,
        )
        snapshot_dict = {
            "full_name": recipient_data.full_name,
            "cpf_cnpj": cpf_cnpj,
            "ie_indicator": ie_indicator,
            "cep": cep,
            "street": street,
            "number": number,
            "complement": complement,
            "neighborhood": neighborhood,
            "city": city,
            "city_ibge_code": city_ibge_code,
            "state": state,
        }
        return recipient_data, snapshot_dict

    def _validate_doc_type_enabled(
        self,
        config: FiscalUnitConfig,
        doc_type: FiscalDocumentType,
    ) -> tuple[str, int]:
        if doc_type == FiscalDocumentType.NFSE:
            if not config.nfse_enabled:
                raise AppException(
                    status_code=409,
                    code="FISCAL_TYPE_DISABLED",
                    message="Emissão de NFS-e não está habilitada na configuração fiscal desta unidade.",
                )
            return config.nfse_series, config.nfse_next_number
        if doc_type == FiscalDocumentType.NFCE:
            if not config.nfce_enabled:
                raise AppException(
                    status_code=409,
                    code="FISCAL_TYPE_DISABLED",
                    message="Emissão de NFC-e não está habilitada na configuração fiscal desta unidade.",
                )
            return config.nfce_series, config.nfce_next_number
        if not config.nfe_enabled:
            raise AppException(
                status_code=409,
                code="FISCAL_TYPE_DISABLED",
                message="Emissão de NF-e não está habilitada na configuração fiscal desta unidade.",
            )
        return config.nfe_series, config.nfe_next_number

    def _apply_provider_result(
        self,
        db: Session,
        *,
        doc: FiscalDocument,
        result: FiscalProviderResult,
        operation: FiscalAttemptOperation,
        attempt_number: int,
        actor_id: uuid.UUID,
        provider_name: str,
    ) -> None:
        now = datetime.now(timezone.utc)
        doc.external_id = result.external_id or doc.external_id
        doc.access_key = result.access_key or doc.access_key
        doc.protocol_number = result.protocol_number or doc.protocol_number
        doc.status = result.status.value
        doc.updated_at = now

        if result.status == FiscalDocumentStatus.AUTHORIZED:
            doc.authorized_at = result.authorized_at or now
            doc.last_error_code = None
            doc.last_error_message = None
            if result.xml_content:
                doc.xml_storage_path = save_fiscal_file(
                    unit_id=doc.unit_id,
                    document_id=doc.id,
                    ext="xml",
                    content=result.xml_content,
                )
            if result.pdf_content:
                doc.pdf_storage_path = save_fiscal_file(
                    unit_id=doc.unit_id,
                    document_id=doc.id,
                    ext="pdf",
                    content=result.pdf_content,
                )
            att_status = FiscalAttemptStatus.SUCCESS.value
        elif result.status == FiscalDocumentStatus.PROCESSING:
            doc.last_error_code = None
            doc.last_error_message = None
            att_status = FiscalAttemptStatus.PROCESSING.value
        elif result.status == FiscalDocumentStatus.CANCELED:
            doc.canceled_at = now
            doc.canceled_by = actor_id
            if result.xml_content:
                doc.xml_storage_path = save_fiscal_file(
                    unit_id=doc.unit_id,
                    document_id=doc.id,
                    ext="xml",
                    content=result.xml_content,
                )
            att_status = FiscalAttemptStatus.SUCCESS.value
        elif result.status == FiscalDocumentStatus.REJECTED:
            doc.last_error_code = result.error_code
            doc.last_error_message = _sanitize_error_message(result.error_message)
            att_status = FiscalAttemptStatus.REJECTED.value
        else:
            doc.last_error_code = result.error_code
            doc.last_error_message = _sanitize_error_message(result.error_message)
            att_status = FiscalAttemptStatus.ERROR.value

        attempt = FiscalAttempt(
            fiscal_document_id=doc.id,
            unit_id=doc.unit_id,
            attempt_number=attempt_number,
            operation=operation.value,
            provider_name=provider_name,
            status=att_status,
            provider_code=result.error_code,
            provider_message=_sanitize_error_message(result.error_message)
            or (
                "Documento autorizado com sucesso."
                if result.status == FiscalDocumentStatus.AUTHORIZED
                else "Aguardando processamento assíncrono do provedor."
                if result.status == FiscalDocumentStatus.PROCESSING
                else "Nota cancelada com sucesso."
                if result.status == FiscalDocumentStatus.CANCELED
                else None
            ),
            response_summary_json=result.raw_response_safe or {},
            actor_user_id=actor_id,
        )
        db.add(attempt)

    def _next_attempt_number(self, db: Session, document_id: uuid.UUID) -> int:
        current_max = db.execute(
            sa.select(sa.func.coalesce(sa.func.max(FiscalAttempt.attempt_number), 0)).where(
                FiscalAttempt.fiscal_document_id == document_id
            )
        ).scalar_one()
        return int(current_max) + 1

    def _safe_simulation_mode(
        self,
        requested_mode: str | None,
        provider_name: str,
    ) -> str | None:
        if provider_name != "fake":
            return None
        if get_settings().app_env.strip().lower() not in {"development", "test"}:
            return None
        return requested_mode

    def emit_for_work_order(
        self,
        db: Session,
        *,
        unit_id: uuid.UUID,
        work_order_id: uuid.UUID,
        payload: FiscalEmitRequest,
        actor_id: uuid.UUID,
        idempotency_key: str | None,
        ip_address: str | None,
    ) -> tuple[FiscalDocumentDetailResponse, bool]:
        # 1. Consulta idempotente rápida antes de reservar numeração
        existing_active = db.execute(
            sa.select(FiscalDocument).where(
                FiscalDocument.unit_id == unit_id,
                FiscalDocument.work_order_id == work_order_id,
                FiscalDocument.doc_type == payload.doc_type.value,
                FiscalDocument.status != FiscalDocumentStatus.CANCELED.value,
            )
        ).scalar_one_or_none()
        if existing_active is not None:
            return self._serialize_document_detail(existing_active), False

        scoped_idem = (
            _scope_idempotency_key(unit_id, work_order_id, payload.doc_type, idempotency_key)
            if idempotency_key and idempotency_key.strip()
            else None
        )
        if scoped_idem is not None:
            existing_by_key = db.execute(
                sa.select(FiscalDocument).where(
                    FiscalDocument.unit_id == unit_id,
                    FiscalDocument.idempotency_key == scoped_idem,
                )
            ).scalar_one_or_none()
            if existing_by_key is not None:
                return self._serialize_document_detail(existing_by_key), False

        # 2. Carrega OS via contrato desacoplado (nunca altera OS/estoque/caixa)
        wo_contract = service_registry.get(WorkOrderServiceContract)
        if wo_contract is None:
            raise AppException(
                status_code=503,
                code="WORK_ORDER_SERVICE_UNAVAILABLE",
                message="Serviço de Ordens de Serviço indisponível no momento.",
            )
        wo = wo_contract.get_fiscal_snapshot(db, unit_id, work_order_id)
        if wo is None:
            raise AppException(
                status_code=404,
                code="WORK_ORDER_NOT_FOUND",
                message="Ordem de Serviço não encontrada nesta unidade.",
            )
        if wo.status in {"DRAFT", "CANCELED"}:
            raise AppException(
                status_code=409,
                code="FISCAL_WORK_ORDER_NOT_ELIGIBLE",
                message="Ordens de Serviço em rascunho ou canceladas não podem gerar nota fiscal.",
            )

        # 3. Valida configuração fiscal e composição dos itens
        config_ro = db.execute(
            sa.select(FiscalUnitConfig).where(FiscalUnitConfig.unit_id == unit_id)
        ).scalar_one_or_none()
        effective_provider = _get_effective_provider_name(config_ro)
        is_complete, missing = _evaluate_completeness(config_ro, effective_provider)
        if not is_complete or config_ro is None:
            raise AppException(
                status_code=409,
                code="FISCAL_CONFIG_INCOMPLETE",
                message=(
                    "Configuração fiscal da unidade está incompleta. "
                    f"Pendências: {', '.join(missing)}."
                ),
            )

        self._validate_doc_type_enabled(config_ro, payload.doc_type)

        (
            provider_items,
            items_snapshot_dicts,
            total_services,
            total_products,
            doc_discount,
            total_amount,
        ) = self._prepare_items_and_totals(
            db,
            unit_id=unit_id,
            config=config_ro,
            wo=wo,
            doc_type=payload.doc_type,
            service_code_override=payload.service_code_override,
        )

        recipient_data, recipient_snapshot_dict = self._build_recipient(
            wo=wo,
            doc_type=payload.doc_type,
            override=payload.recipient_override,
        )

        # Descriptografa credenciais/certificado antes de reservar numeração e criar PENDING
        issuer_data = self._build_issuer_data(config_ro)
        provider = _resolve_provider(effective_provider)

        # 4. Transação curta com lock pessimista na config para reservar número e criar PENDING
        clean_idem = scoped_idem or _scope_idempotency_key(
            unit_id, work_order_id, payload.doc_type, None
        )

        doc: FiscalDocument
        try:
            locked_cfg = db.execute(
                sa.select(FiscalUnitConfig)
                .where(FiscalUnitConfig.unit_id == unit_id)
                .with_for_update()
            ).scalar_one()

            recheck = db.execute(
                sa.select(FiscalDocument).where(
                    FiscalDocument.unit_id == unit_id,
                    FiscalDocument.work_order_id == work_order_id,
                    FiscalDocument.doc_type == payload.doc_type.value,
                    FiscalDocument.status != FiscalDocumentStatus.CANCELED.value,
                )
            ).scalar_one_or_none()
            if recheck is not None:
                detail = self._serialize_document_detail(recheck)
                db.rollback()
                return detail, False

            series, allocated_number = self._validate_doc_type_enabled(
                locked_cfg, payload.doc_type
            )
            if payload.doc_type == FiscalDocumentType.NFSE:
                locked_cfg.nfse_next_number = allocated_number + 1
            elif payload.doc_type == FiscalDocumentType.NFCE:
                locked_cfg.nfce_next_number = allocated_number + 1
            else:
                locked_cfg.nfe_next_number = allocated_number + 1

            now = datetime.now(timezone.utc)
            doc = FiscalDocument(
                unit_id=unit_id,
                work_order_id=work_order_id,
                work_order_number=wo.number,
                vehicle_plate=wo.vehicle_plate,
                client_name=recipient_data.full_name,
                doc_type=payload.doc_type.value,
                environment=locked_cfg.environment,
                status=FiscalDocumentStatus.PENDING.value,
                idempotency_key=clean_idem,
                series=series,
                number=allocated_number,
                provider_name=effective_provider,
                total_services=total_services,
                total_products=total_products,
                discount_amount=doc_discount,
                total_amount=total_amount,
                items_snapshot_json=items_snapshot_dicts,
                recipient_snapshot_json=recipient_snapshot_dict,
                issued_at=now,
                created_by=actor_id,
            )
            db.add(doc)
            db.commit()
            db.refresh(doc)
        except IntegrityError:
            db.rollback()
            concurrent_doc = db.execute(
                sa.select(FiscalDocument).where(
                    FiscalDocument.unit_id == unit_id,
                    FiscalDocument.work_order_id == work_order_id,
                    FiscalDocument.doc_type == payload.doc_type.value,
                    FiscalDocument.status != FiscalDocumentStatus.CANCELED.value,
                )
            ).scalar_one_or_none()
            if concurrent_doc is None and scoped_idem is not None:
                concurrent_doc = db.execute(
                    sa.select(FiscalDocument).where(
                        FiscalDocument.unit_id == unit_id,
                        FiscalDocument.idempotency_key == clean_idem,
                    )
                ).scalar_one_or_none()
            if concurrent_doc is not None:
                return self._serialize_document_detail(concurrent_doc), False
            raise

        # 5. Chamada ao provedor FORA de lock prolongado
        req = FiscalEmissionRequest(
            document_id=doc.id,
            idempotency_key=doc.idempotency_key,
            doc_type=payload.doc_type,
            environment=FiscalEnvironment(doc.environment),
            series=doc.series,
            number=doc.number or 1,
            issued_at=doc.issued_at or datetime.now(timezone.utc),
            issuer=issuer_data,
            recipient=recipient_data,
            items=provider_items,
            discount_amount=doc.discount_amount,
            total_amount=doc.total_amount,
            work_order_id=wo.id,
            work_order_number=wo.number,
            simulation_mode=self._safe_simulation_mode(
                payload.simulation_mode, effective_provider
            ),
        )

        try:
            result = provider.emit(req)
        except AppException as exc:
            if exc.status_code == 501:
                result = FiscalProviderResult(
                    status=FiscalDocumentStatus.ERROR,
                    error_code=exc.code,
                    error_message=exc.message,
                    raw_response_safe={"provider": effective_provider, "status": 501},
                )
                self._apply_provider_result(
                    db,
                    doc=doc,
                    result=result,
                    operation=FiscalAttemptOperation.EMIT,
                    attempt_number=1,
                    actor_id=actor_id,
                    provider_name=effective_provider,
                )
                db.commit()
                raise
            result = FiscalProviderResult(
                status=FiscalDocumentStatus.ERROR,
                error_code=exc.code,
                error_message=exc.message,
                raw_response_safe={"provider": effective_provider},
            )
        except Exception:
            result = FiscalProviderResult(
                status=FiscalDocumentStatus.ERROR,
                error_code="FISCAL_PROVIDER_ERROR",
                error_message="Falha inesperada na comunicação com o provedor fiscal. Tente reenviar.",
                raw_response_safe={"provider": effective_provider},
            )

        self._apply_provider_result(
            db,
            doc=doc,
            result=result,
            operation=FiscalAttemptOperation.EMIT,
            attempt_number=1,
            actor_id=actor_id,
            provider_name=effective_provider,
        )
        log_audit(
            db,
            user_id=actor_id,
            unit_id=unit_id,
            action="FISCAL_DOCUMENT_EMITTED",
            entity_type="fiscal_document",
            entity_id=doc.id,
            ip_address=ip_address,
            details={
                "doc_type": doc.doc_type,
                "status": doc.status,
                "environment": doc.environment,
                "work_order_id": str(work_order_id),
                "number": doc.number,
                "series": doc.series,
            },
        )
        db.commit()
        db.refresh(doc)
        return self._serialize_document_detail(doc), True

    def retry_document(
        self,
        db: Session,
        *,
        unit_id: uuid.UUID,
        document_id: uuid.UUID,
        payload: FiscalEmitRequest | None,
        actor_id: uuid.UUID,
        ip_address: str | None,
    ) -> FiscalDocumentDetailResponse:
        doc = db.execute(
            sa.select(FiscalDocument)
            .where(
                FiscalDocument.unit_id == unit_id,
                FiscalDocument.id == document_id,
            )
            .with_for_update()
        ).scalar_one_or_none()
        if doc is None:
            raise AppException(
                status_code=404,
                code="FISCAL_DOCUMENT_NOT_FOUND",
                message="Nota fiscal não encontrada nesta unidade.",
            )

        if doc.status not in {
            FiscalDocumentStatus.REJECTED.value,
            FiscalDocumentStatus.ERROR.value,
        }:
            raise AppException(
                status_code=409,
                code="FISCAL_DOCUMENT_NOT_RETRYABLE",
                message="Somente notas rejeitadas ou com erro podem ser reenviadas.",
            )

        config = db.execute(
            sa.select(FiscalUnitConfig).where(FiscalUnitConfig.unit_id == unit_id)
        ).scalar_one_or_none()
        effective_provider = _get_effective_provider_name(config)
        is_complete, missing = _evaluate_completeness(config, effective_provider)
        if not is_complete or config is None:
            raise AppException(
                status_code=409,
                code="FISCAL_CONFIG_INCOMPLETE",
                message=f"Configuração fiscal incompleta: {', '.join(missing)}.",
            )

        doc_type = FiscalDocumentType(doc.doc_type)
        if payload is not None and payload.doc_type != doc_type:
            raise AppException(
                status_code=400,
                code="FISCAL_DOC_TYPE_MISMATCH",
                message="O tipo da nota no reenvio deve ser o mesmo da nota original.",
            )

        # Recompõe dados da OS se disponível para refletir correções cadastrais no reenvio
        wo_contract = service_registry.get(WorkOrderServiceContract)
        wo = (
            wo_contract.get_fiscal_snapshot(db, unit_id, doc.work_order_id)
            if wo_contract is not None
            else None
        )
        if wo is not None and wo.status not in {"DRAFT", "CANCELED"}:
            (
                provider_items,
                items_snapshot_dicts,
                total_services,
                total_products,
                doc_discount,
                total_amount,
            ) = self._prepare_items_and_totals(
                db,
                unit_id=unit_id,
                config=config,
                wo=wo,
                doc_type=doc_type,
                service_code_override=payload.service_code_override if payload else None,
            )
            recipient_data, recipient_snapshot_dict = self._build_recipient(
                wo=wo,
                doc_type=doc_type,
                override=payload.recipient_override if payload else None,
            )
            doc.items_snapshot_json = items_snapshot_dicts
            doc.recipient_snapshot_json = recipient_snapshot_dict
            doc.client_name = recipient_data.full_name
            doc.vehicle_plate = wo.vehicle_plate
            doc.total_services = total_services
            doc.total_products = total_products
            doc.discount_amount = doc_discount
            doc.total_amount = total_amount
        else:
            rec_dict = doc.recipient_snapshot_json or {}
            recipient_data = FiscalRecipientData(
                full_name=rec_dict.get("full_name") or doc.client_name or "Consumidor",
                cpf_cnpj=rec_dict.get("cpf_cnpj"),
                ie_indicator=rec_dict.get("ie_indicator") or "9",
                cep=rec_dict.get("cep"),
                street=rec_dict.get("street"),
                address_number=rec_dict.get("number"),
                complement=rec_dict.get("complement"),
                neighborhood=rec_dict.get("neighborhood"),
                city=rec_dict.get("city"),
                city_ibge_code=rec_dict.get("city_ibge_code"),
                state=rec_dict.get("state"),
            )
            provider_items = [
                FiscalItemData(
                    item_type=it["item_type"],
                    description=it["name"],
                    quantity=int(it["quantity"]),
                    unit_price=Decimal(str(it["unit_price"])),
                    total_price=Decimal(str(it["total_price"])),
                    unit_measure=it.get("unit_measure") or "UN",
                    ncm=it.get("ncm"),
                    cfop=it.get("cfop"),
                    cest=it.get("cest"),
                    service_code=it.get("service_code"),
                )
                for it in (doc.items_snapshot_json or [])
            ]

        issuer_data = self._build_issuer_data(config)
        provider = _resolve_provider(effective_provider)
        next_attempt = self._next_attempt_number(db, doc.id)

        # Marca PENDING em transação curta antes de chamar o provedor para impedir corrida de duplo clique
        doc.status = FiscalDocumentStatus.PENDING.value
        doc.last_error_code = None
        doc.last_error_message = None
        doc.updated_at = datetime.now(timezone.utc)
        db.commit()
        db.refresh(doc)

        req = FiscalEmissionRequest(
            document_id=doc.id,
            idempotency_key=f"{doc.idempotency_key}:retry:{next_attempt}",
            doc_type=doc_type,
            environment=FiscalEnvironment(doc.environment),
            series=doc.series,
            number=doc.number or 1,
            issued_at=doc.issued_at or datetime.now(timezone.utc),
            issuer=issuer_data,
            recipient=recipient_data,
            items=provider_items,
            discount_amount=doc.discount_amount,
            total_amount=doc.total_amount,
            work_order_id=doc.work_order_id,
            work_order_number=doc.work_order_number,
            simulation_mode=self._safe_simulation_mode(
                payload.simulation_mode if payload else None, effective_provider
            ),
        )

        try:
            result = provider.emit(req)
        except AppException as exc:
            result = FiscalProviderResult(
                status=FiscalDocumentStatus.ERROR,
                error_code=exc.code,
                error_message=exc.message,
                raw_response_safe={"provider": effective_provider},
            )
        except Exception:
            result = FiscalProviderResult(
                status=FiscalDocumentStatus.ERROR,
                error_code="FISCAL_PROVIDER_ERROR",
                error_message="Falha temporária no reenvio com o provedor fiscal.",
                raw_response_safe={"provider": effective_provider},
            )

        locked_doc = db.execute(
            sa.select(FiscalDocument)
            .where(
                FiscalDocument.unit_id == unit_id,
                FiscalDocument.id == document_id,
            )
            .with_for_update()
        ).scalar_one()
        final_attempt = max(next_attempt, self._next_attempt_number(db, locked_doc.id))
        self._apply_provider_result(
            db,
            doc=locked_doc,
            result=result,
            operation=FiscalAttemptOperation.RETRY,
            attempt_number=final_attempt,
            actor_id=actor_id,
            provider_name=effective_provider,
        )
        log_audit(
            db,
            user_id=actor_id,
            unit_id=unit_id,
            action="FISCAL_DOCUMENT_RETRIED",
            entity_type="fiscal_document",
            entity_id=locked_doc.id,
            ip_address=ip_address,
            details={"attempt_number": final_attempt, "status": locked_doc.status},
        )
        db.commit()
        db.refresh(locked_doc)
        return self._serialize_document_detail(locked_doc)

    def refresh_status(
        self,
        db: Session,
        *,
        unit_id: uuid.UUID,
        document_id: uuid.UUID,
        actor_id: uuid.UUID,
        ip_address: str | None,
    ) -> FiscalDocumentDetailResponse:
        doc = db.execute(
            sa.select(FiscalDocument)
            .where(
                FiscalDocument.unit_id == unit_id,
                FiscalDocument.id == document_id,
            )
            .with_for_update()
        ).scalar_one_or_none()
        if doc is None:
            raise AppException(
                status_code=404,
                code="FISCAL_DOCUMENT_NOT_FOUND",
                message="Nota fiscal não encontrada nesta unidade.",
            )

        if doc.status not in {
            FiscalDocumentStatus.PENDING.value,
            FiscalDocumentStatus.PROCESSING.value,
        }:
            return self._serialize_document_detail(doc)

        config = db.execute(
            sa.select(FiscalUnitConfig).where(FiscalUnitConfig.unit_id == unit_id)
        ).scalar_one_or_none()
        if config is None:
            raise AppException(
                status_code=409,
                code="FISCAL_CONFIG_INCOMPLETE",
                message="Configuração fiscal da unidade não encontrada.",
            )

        effective_provider = _get_effective_provider_name(config)
        issuer_data = self._build_issuer_data(config)
        provider = _resolve_provider(effective_provider)
        next_attempt = self._next_attempt_number(db, doc.id)
        ext_id = doc.external_id or f"{effective_provider}-{doc.doc_type.lower()}-{doc.id}"

        try:
            result = provider.get_status(
                external_id=ext_id,
                doc_type=FiscalDocumentType(doc.doc_type),
                environment=FiscalEnvironment(doc.environment),
                issuer=issuer_data,
            )
        except AppException as exc:
            result = FiscalProviderResult(
                status=FiscalDocumentStatus.PROCESSING,
                external_id=ext_id,
                error_code=exc.code,
                error_message=exc.message,
                raw_response_safe={"provider": effective_provider},
            )
        except Exception:
            result = FiscalProviderResult(
                status=FiscalDocumentStatus.PROCESSING,
                external_id=ext_id,
                error_code="FISCAL_PROVIDER_ERROR",
                error_message="Não foi possível consultar o provedor agora. Tente novamente em instantes.",
                raw_response_safe={"provider": effective_provider},
            )

        self._apply_provider_result(
            db,
            doc=doc,
            result=result,
            operation=FiscalAttemptOperation.STATUS_CHECK,
            attempt_number=next_attempt,
            actor_id=actor_id,
            provider_name=effective_provider,
        )
        log_audit(
            db,
            user_id=actor_id,
            unit_id=unit_id,
            action="FISCAL_DOCUMENT_STATUS_CHECKED",
            entity_type="fiscal_document",
            entity_id=doc.id,
            ip_address=ip_address,
            details={"attempt_number": next_attempt, "status": doc.status},
        )
        db.commit()
        db.refresh(doc)
        return self._serialize_document_detail(doc)

    def cancel_document(
        self,
        db: Session,
        *,
        unit_id: uuid.UUID,
        document_id: uuid.UUID,
        payload: FiscalCancelRequest,
        actor_id: uuid.UUID,
        ip_address: str | None,
    ) -> FiscalDocumentDetailResponse:
        clean_reason = payload.reason.strip()
        if len(clean_reason) < 15:
            raise AppException(
                status_code=422,
                code="FISCAL_INVALID_CANCEL_REASON",
                message="Escreva o motivo do cancelamento com pelo menos 15 caracteres.",
            )

        doc = db.execute(
            sa.select(FiscalDocument)
            .where(
                FiscalDocument.unit_id == unit_id,
                FiscalDocument.id == document_id,
            )
            .with_for_update()
        ).scalar_one_or_none()
        if doc is None:
            raise AppException(
                status_code=404,
                code="FISCAL_DOCUMENT_NOT_FOUND",
                message="Nota fiscal não encontrada nesta unidade.",
            )

        if doc.status != FiscalDocumentStatus.AUTHORIZED.value:
            raise AppException(
                status_code=409,
                code="FISCAL_DOCUMENT_CANNOT_CANCEL",
                message="Somente notas fiscais autorizadas podem ser canceladas.",
            )

        config = db.execute(
            sa.select(FiscalUnitConfig).where(FiscalUnitConfig.unit_id == unit_id)
        ).scalar_one_or_none()
        if config is None:
            raise AppException(
                status_code=409,
                code="FISCAL_CONFIG_INCOMPLETE",
                message="Configuração fiscal da unidade não encontrada.",
            )

        effective_provider = _get_effective_provider_name(config)
        issuer_data = self._build_issuer_data(config)
        provider = _resolve_provider(effective_provider)
        next_attempt = self._next_attempt_number(db, doc.id)
        ext_id = doc.external_id or f"{effective_provider}-{doc.doc_type.lower()}-{doc.id}"

        result = provider.cancel(
            external_id=ext_id,
            access_key=doc.access_key,
            reason=clean_reason,
            doc_type=FiscalDocumentType(doc.doc_type),
            environment=FiscalEnvironment(doc.environment),
            issuer=issuer_data,
        )

        if result.status == FiscalDocumentStatus.CANCELED:
            doc.cancellation_reason = clean_reason
            self._apply_provider_result(
                db,
                doc=doc,
                result=result,
                operation=FiscalAttemptOperation.CANCEL,
                attempt_number=next_attempt,
                actor_id=actor_id,
                provider_name=effective_provider,
            )
            log_audit(
                db,
                user_id=actor_id,
                unit_id=unit_id,
                action="FISCAL_DOCUMENT_CANCELED",
                entity_type="fiscal_document",
                entity_id=doc.id,
                ip_address=ip_address,
                details={
                    "doc_type": doc.doc_type,
                    "number": doc.number,
                    "reason": clean_reason,
                },
            )
            db.commit()
            db.refresh(doc)
            return self._serialize_document_detail(doc)

        # Falha no cancelamento: mantém AUTHORIZED, registra tentativa e retorna 409
        attempt = FiscalAttempt(
            fiscal_document_id=doc.id,
            unit_id=doc.unit_id,
            attempt_number=next_attempt,
            operation=FiscalAttemptOperation.CANCEL.value,
            provider_name=effective_provider,
            status=FiscalAttemptStatus.ERROR.value,
            provider_code=result.error_code,
            provider_message=_sanitize_error_message(result.error_message),
            response_summary_json=result.raw_response_safe or {},
            actor_user_id=actor_id,
        )
        db.add(attempt)
        db.commit()
        raise AppException(
            status_code=409,
            code="FISCAL_DOCUMENT_CANNOT_CANCEL",
            message=result.error_message
            or "Não foi possível cancelar a nota fiscal junto ao provedor.",
        )

    def download_file(
        self,
        db: Session,
        *,
        unit_id: uuid.UUID,
        document_id: uuid.UUID,
        kind: str,
    ) -> tuple[bytes, str]:
        doc = db.execute(
            sa.select(FiscalDocument).where(
                FiscalDocument.unit_id == unit_id,
                FiscalDocument.id == document_id,
            )
        ).scalar_one_or_none()
        if doc is None:
            raise AppException(
                status_code=404,
                code="FISCAL_DOCUMENT_NOT_FOUND",
                message="Nota fiscal não encontrada nesta unidade.",
            )

        path = doc.xml_storage_path if kind == "xml" else doc.pdf_storage_path
        content = read_fiscal_file(path)
        num_part = f"{doc.number:06d}" if doc.number else str(doc.id)[:8]
        filename = f"{doc.doc_type.lower()}-{num_part}.{kind}"
        return content, filename


fiscal_service = FiscalService()
