from dataclasses import dataclass, field
from datetime import datetime
from decimal import Decimal
from typing import Any, Protocol
import uuid

from app.modules.fiscal.enums import (
    FiscalDocumentStatus,
    FiscalDocumentType,
    FiscalEnvironment,
    FiscalTaxRegime,
)


@dataclass(frozen=True)
class FiscalIssuerData:
    """Dados do emitente enviados ao provedor. Campos secretos possuem repr=False."""

    unit_id: uuid.UUID
    cnpj: str
    legal_name: str
    trade_name: str | None
    state_registration: str | None
    municipal_registration: str | None
    cnae_main: str | None
    tax_regime: FiscalTaxRegime
    cep: str
    street: str
    address_number: str
    complement: str | None
    neighborhood: str
    city: str
    city_ibge_code: str
    state: str
    phone: str | None
    email: str | None
    provider_account_id: str | None = None
    csc_id: str | None = None
    default_service_code: str | None = None
    default_iss_rate: Decimal | None = None
    default_csosn: str | None = None
    certificate_pfx_bytes: bytes | None = field(default=None, repr=False)
    certificate_password: str | None = field(default=None, repr=False)
    provider_api_key: str | None = field(default=None, repr=False)
    provider_api_secret: str | None = field(default=None, repr=False)
    csc_token: str | None = field(default=None, repr=False)


@dataclass(frozen=True)
class FiscalRecipientData:
    """Dados do cliente/destinatário congelados no momento da emissão."""

    full_name: str
    cpf_cnpj: str | None = None
    ie_indicator: str = "9"
    email: str | None = None
    phone: str | None = None
    cep: str | None = None
    street: str | None = None
    address_number: str | None = None
    complement: str | None = None
    neighborhood: str | None = None
    city: str | None = None
    city_ibge_code: str | None = None
    state: str | None = None


@dataclass(frozen=True)
class FiscalItemData:
    """Item separado (SERVICE para NFS-e ou PRODUCT para NFC-e/NF-e)."""

    item_type: str
    description: str
    quantity: int
    unit_price: Decimal
    total_price: Decimal
    unit_measure: str = "UN"
    ncm: str | None = None
    cfop: str | None = None
    cest: str | None = None
    service_code: str | None = None
    iss_rate: Decimal | None = None
    csosn: str | None = None


@dataclass(frozen=True)
class FiscalEmissionRequest:
    """Requisição imutável enviada para emissão junto ao FiscalProvider."""

    document_id: uuid.UUID
    idempotency_key: str
    doc_type: FiscalDocumentType
    environment: FiscalEnvironment
    series: str
    number: int
    issued_at: datetime
    issuer: FiscalIssuerData
    recipient: FiscalRecipientData
    items: list[FiscalItemData]
    discount_amount: Decimal
    total_amount: Decimal
    work_order_id: uuid.UUID
    work_order_number: int
    simulation_mode: str | None = None


@dataclass(frozen=True)
class FiscalProviderResult:
    """Resposta normalizada retornada por qualquer provedor fiscal."""

    status: FiscalDocumentStatus
    external_id: str | None = None
    access_key: str | None = None
    protocol_number: str | None = None
    nf_number: int | None = None
    series: str | None = None
    xml_content: bytes | None = None
    pdf_content: bytes | None = None
    error_code: str | None = None
    error_message: str | None = None
    raw_response_safe: dict[str, Any] = field(default_factory=dict)
    authorized_at: datetime | None = None


class FiscalProvider(Protocol):
    """Interface abstrata que desacopla o módulo fiscal do provedor externo."""

    provider_name: str

    def emit(self, request: FiscalEmissionRequest) -> FiscalProviderResult:
        """Dispara emissão do documento fiscal junto ao provedor."""
        ...

    def get_status(
        self,
        *,
        external_id: str,
        doc_type: FiscalDocumentType,
        environment: FiscalEnvironment,
        issuer: FiscalIssuerData,
    ) -> FiscalProviderResult:
        """Consulta situação atual de um documento já submetido."""
        ...

    def cancel(
        self,
        *,
        external_id: str,
        access_key: str | None,
        reason: str,
        doc_type: FiscalDocumentType,
        environment: FiscalEnvironment,
        issuer: FiscalIssuerData,
    ) -> FiscalProviderResult:
        """Solicita cancelamento de nota fiscal autorizada."""
        ...

    def download_xml(
        self,
        *,
        external_id: str,
        doc_type: FiscalDocumentType,
        environment: FiscalEnvironment,
        issuer: FiscalIssuerData,
    ) -> bytes:
        """Obtém o conteúdo XML autorizado do documento."""
        ...

    def download_pdf(
        self,
        *,
        external_id: str,
        doc_type: FiscalDocumentType,
        environment: FiscalEnvironment,
        issuer: FiscalIssuerData,
    ) -> bytes:
        """Obtém o DANFE/PDF do documento autorizado."""
        ...
