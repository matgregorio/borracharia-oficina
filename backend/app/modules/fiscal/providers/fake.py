from dataclasses import dataclass
from datetime import datetime, timezone
from decimal import Decimal
import hashlib
import threading
from typing import Any
from xml.sax.saxutils import escape as xml_escape

from app.modules.fiscal.enums import (
    FiscalDocumentStatus,
    FiscalDocumentType,
    FiscalEnvironment,
)
from app.modules.fiscal.providers.base import (
    FiscalEmissionRequest,
    FiscalIssuerData,
    FiscalProviderResult,
)


def _pdf_escape(text: str) -> str:
    ascii_text = text.encode("latin-1", "replace").decode("latin-1")
    return ascii_text.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")


def build_minimal_pdf(lines: list[str]) -> bytes:
    """Gera PDF 1.4 válido em memória para DANFE/NFSe simulado sem dependências externas."""
    stream_ops = ["BT", "/F1 11 Tf", "40 780 Td", "15 TL"]
    for idx, line in enumerate(lines):
        escaped = _pdf_escape(line[:95])
        if idx == 0:
            stream_ops.append(f"({escaped}) Tj")
        else:
            stream_ops.append(f"T* ({escaped}) Tj")
    stream_ops.append("ET")
    stream_data = ("\n".join(stream_ops) + "\n").encode("latin-1")

    objects = [
        b"1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
        b"2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
        b"3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>\nendobj\n",
        b"4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
        (
            f"5 0 obj\n<< /Length {len(stream_data)} >>\nstream\n".encode("latin-1")
            + stream_data
            + b"endstream\nendobj\n"
        ),
    ]

    output = bytearray(b"%PDF-1.4\n")
    offsets: list[int] = [0]
    for obj in objects:
        offsets.append(len(output))
        output.extend(obj)

    xref_pos = len(output)
    output.extend(f"xref\n0 {len(offsets)}\n".encode("latin-1"))
    output.extend(b"0000000000 65535 f \n")
    for offset in offsets[1:]:
        output.extend(f"{offset:010d} 00000 n \n".encode("latin-1"))

    output.extend(
        (
            f"trailer\n<< /Size {len(offsets)} /Root 1 0 R >>\n"
            f"startxref\n{xref_pos}\n%%EOF\n"
        ).encode("latin-1")
    )
    return bytes(output)


def _mod11_dv(base_43: str) -> str:
    weight = 2
    total = 0
    for ch in reversed(base_43):
        total += int(ch) * weight
        weight = 2 if weight == 9 else weight + 1
    rem = total % 11
    return "0" if rem in (0, 1) else str(11 - rem)


def _build_access_key(request: FiscalEmissionRequest) -> str:
    if request.doc_type == FiscalDocumentType.NFSE:
        digest = hashlib.sha256(
            f"{request.issuer.cnpj}:{request.series}:{request.number}:{request.document_id}".encode()
        ).hexdigest().upper()
        return f"NFSE-{digest[:16]}"

    model = "65" if request.doc_type == FiscalDocumentType.NFCE else "55"
    uf_code = (request.issuer.city_ibge_code[:2] if request.issuer.city_ibge_code else "35").zfill(2)
    aamm = request.issued_at.strftime("%y%m")
    cnpj = request.issuer.cnpj.zfill(14)[:14]
    series_digits = "".join(c for c in request.series if c.isdigit()) or "1"
    serie = series_digits.zfill(3)[-3:]
    nnf = str(request.number).zfill(9)[-9:]
    cnf = str(int(hashlib.sha256(str(request.document_id).encode()).hexdigest()[:8], 16) % 100000000).zfill(8)
    base_43 = f"{uf_code}{aamm}{cnpj}{model}{serie}{nnf}1{cnf}"
    return f"{base_43}{_mod11_dv(base_43)}"


def _build_protocol_number(request: FiscalEmissionRequest) -> str:
    suffix = str(int(hashlib.sha256(str(request.document_id).encode()).hexdigest()[:10], 16) % 10**10).zfill(10)
    return f"135{request.issued_at.strftime('%y')}{suffix}"


def _build_xml(
    request: FiscalEmissionRequest,
    access_key: str,
    protocol_number: str,
    authorized_at: datetime,
) -> bytes:
    tag = request.doc_type.value
    items_xml = "\n".join(
        (
            f"    <item index=\"{idx + 1}\">\n"
            f"      <type>{xml_escape(it.item_type)}</type>\n"
            f"      <description>{xml_escape(it.description)}</description>\n"
            f"      <quantity>{it.quantity}</quantity>\n"
            f"      <unitPrice>{it.unit_price:.2f}</unitPrice>\n"
            f"      <totalPrice>{it.total_price:.2f}</totalPrice>\n"
            f"      <ncm>{xml_escape(it.ncm or '')}</ncm>\n"
            f"      <cfop>{xml_escape(it.cfop or '')}</cfop>\n"
            f"      <cest>{xml_escape(it.cest or '')}</cest>\n"
            f"      <serviceCode>{xml_escape(it.service_code or '')}</serviceCode>\n"
            f"    </item>"
        )
        for idx, it in enumerate(request.items)
    )
    xml_str = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        f"<{tag} simulated=\"true\">\n"
        f"  <environment>{xml_escape(request.environment.value)}</environment>\n"
        f"  <accessKey>{xml_escape(access_key)}</accessKey>\n"
        f"  <protocol>{xml_escape(protocol_number)}</protocol>\n"
        f"  <series>{xml_escape(request.series)}</series>\n"
        f"  <number>{request.number}</number>\n"
        f"  <workOrderNumber>{request.work_order_number}</workOrderNumber>\n"
        f"  <authorizedAt>{authorized_at.isoformat()}</authorizedAt>\n"
        f"  <issuer>\n"
        f"    <cnpj>{xml_escape(request.issuer.cnpj)}</cnpj>\n"
        f"    <legalName>{xml_escape(request.issuer.legal_name)}</legalName>\n"
        f"  </issuer>\n"
        f"  <recipient>\n"
        f"    <name>{xml_escape(request.recipient.full_name)}</name>\n"
        f"    <document>{xml_escape(request.recipient.cpf_cnpj or '')}</document>\n"
        f"  </recipient>\n"
        f"  <items>\n{items_xml}\n  </items>\n"
        f"  <totals>\n"
        f"    <discount>{request.discount_amount:.2f}</discount>\n"
        f"    <totalAmount>{request.total_amount:.2f}</totalAmount>\n"
        f"  </totals>\n"
        f"</{tag}>\n"
    )
    return xml_str.encode("utf-8")


def _build_pdf_for_request(
    request: FiscalEmissionRequest,
    access_key: str,
    protocol_number: str,
) -> bytes:
    env_label = (
        "AMBIENTE DE HOMOLOGACAO - SEM VALOR FISCAL"
        if request.environment == FiscalEnvironment.HOMOLOGATION
        else "AMBIENTE DE PRODUCAO - DOCUMENTO SIMULADO"
    )
    lines = [
        f"DOCUMENTO FISCAL SIMULADO - {request.doc_type.value}",
        env_label,
        f"Numero: {request.number:06d}   Serie: {request.series}   OS: #{request.work_order_number:04d}",
        f"Emitente: {request.issuer.legal_name} (CNPJ {request.issuer.cnpj})",
        f"Destinatario: {request.recipient.full_name} ({request.recipient.cpf_cnpj or 'Nao informado'})",
        f"Chave / Verificador: {access_key}",
        f"Protocolo: {protocol_number}",
        "------------------------------------------------------------------",
    ]
    for it in request.items[:15]:
        lines.append(f"{it.quantity}x {it.description[:45]} - R$ {it.total_price:.2f}")
    lines.append("------------------------------------------------------------------")
    lines.append(f"Desconto: R$ {request.discount_amount:.2f} | Total: R$ {request.total_amount:.2f}")
    return build_minimal_pdf(lines)


@dataclass
class _FakeStoredDoc:
    external_id: str
    doc_type: FiscalDocumentType
    environment: FiscalEnvironment
    access_key: str
    protocol_number: str
    nf_number: int
    series: str
    xml_content: bytes
    pdf_content: bytes
    remaining_polls: int
    status: FiscalDocumentStatus
    authorized_at: datetime | None


class FakeFiscalProvider:
    """Provedor fiscal determinístico para desenvolvimento e testes automatizados."""

    provider_name = "fake"

    def __init__(self, delay_polls: int = 1) -> None:
        self._delay_polls = max(1, delay_polls)
        self._lock = threading.Lock()
        self._docs: dict[str, _FakeStoredDoc] = {}

    def reset(self) -> None:
        with self._lock:
            self._docs.clear()

    def _detect_scenario(self, request: FiscalEmissionRequest) -> str:
        mode = (request.simulation_mode or "").strip().upper()
        if mode in {"REJECT", "ASYNC_DELAY", "ERROR"}:
            return mode
        descriptions = " ".join(it.description.upper() for it in request.items)
        if "[SIMULAR_REJEICAO]" in descriptions:
            return "REJECT"
        if "[SIMULAR_ERRO]" in descriptions:
            return "ERROR"
        if "[SIMULAR_DEMORA]" in descriptions:
            return "ASYNC_DELAY"
        if request.recipient.cpf_cnpj in {"00000000000", "99999999999999"}:
            return "REJECT"
        return "AUTHORIZE"

    def emit(self, request: FiscalEmissionRequest) -> FiscalProviderResult:
        scenario = self._detect_scenario(request)
        external_id = f"fake-{request.doc_type.value.lower()}-{request.document_id}"

        if scenario == "REJECT":
            return FiscalProviderResult(
                status=FiscalDocumentStatus.REJECTED,
                external_id=external_id,
                nf_number=request.number,
                series=request.series,
                error_code="SEFAZ_SIMULATED_REJECTION",
                error_message=(
                    "Rejeição simulada pela SEFAZ/Prefeitura: confira o CPF/CNPJ do cliente ou os códigos fiscais dos itens e reenvie."
                ),
                raw_response_safe={"provider": "fake", "scenario": "REJECT"},
            )

        if scenario == "ERROR":
            return FiscalProviderResult(
                status=FiscalDocumentStatus.ERROR,
                external_id=external_id,
                nf_number=request.number,
                series=request.series,
                error_code="PROVIDER_COMMUNICATION_ERROR",
                error_message=(
                    "Falha temporária simulada na comunicação com o provedor fiscal. Tente reenviar em instantes."
                ),
                raw_response_safe={"provider": "fake", "scenario": "ERROR"},
            )

        now = datetime.now(timezone.utc)
        access_key = _build_access_key(request)
        protocol_number = _build_protocol_number(request)
        xml_bytes = _build_xml(request, access_key, protocol_number, now)
        pdf_bytes = _build_pdf_for_request(request, access_key, protocol_number)

        if scenario == "ASYNC_DELAY":
            stored = _FakeStoredDoc(
                external_id=external_id,
                doc_type=request.doc_type,
                environment=request.environment,
                access_key=access_key,
                protocol_number=protocol_number,
                nf_number=request.number,
                series=request.series,
                xml_content=xml_bytes,
                pdf_content=pdf_bytes,
                remaining_polls=self._delay_polls,
                status=FiscalDocumentStatus.PROCESSING,
                authorized_at=None,
            )
            with self._lock:
                self._docs[external_id] = stored
            return FiscalProviderResult(
                status=FiscalDocumentStatus.PROCESSING,
                external_id=external_id,
                nf_number=request.number,
                series=request.series,
                raw_response_safe={
                    "provider": "fake",
                    "scenario": "ASYNC_DELAY",
                    "queued": True,
                },
            )

        stored = _FakeStoredDoc(
            external_id=external_id,
            doc_type=request.doc_type,
            environment=request.environment,
            access_key=access_key,
            protocol_number=protocol_number,
            nf_number=request.number,
            series=request.series,
            xml_content=xml_bytes,
            pdf_content=pdf_bytes,
            remaining_polls=0,
            status=FiscalDocumentStatus.AUTHORIZED,
            authorized_at=now,
        )
        with self._lock:
            self._docs[external_id] = stored

        return FiscalProviderResult(
            status=FiscalDocumentStatus.AUTHORIZED,
            external_id=external_id,
            access_key=access_key,
            protocol_number=protocol_number,
            nf_number=request.number,
            series=request.series,
            xml_content=xml_bytes,
            pdf_content=pdf_bytes,
            raw_response_safe={"provider": "fake", "scenario": "AUTHORIZE"},
            authorized_at=now,
        )

    def get_status(
        self,
        *,
        external_id: str,
        doc_type: FiscalDocumentType,
        environment: FiscalEnvironment,
        issuer: FiscalIssuerData,
    ) -> FiscalProviderResult:
        now = datetime.now(timezone.utc)
        with self._lock:
            stored = self._docs.get(external_id)
            if stored is not None:
                if stored.status == FiscalDocumentStatus.PROCESSING:
                    stored.remaining_polls -= 1
                    if stored.remaining_polls > 0:
                        return FiscalProviderResult(
                            status=FiscalDocumentStatus.PROCESSING,
                            external_id=external_id,
                            nf_number=stored.nf_number,
                            series=stored.series,
                            raw_response_safe={
                                "provider": "fake",
                                "remaining_polls": stored.remaining_polls,
                            },
                        )
                    stored.status = FiscalDocumentStatus.AUTHORIZED
                    stored.authorized_at = now

                return FiscalProviderResult(
                    status=stored.status,
                    external_id=external_id,
                    access_key=stored.access_key,
                    protocol_number=stored.protocol_number,
                    nf_number=stored.nf_number,
                    series=stored.series,
                    xml_content=stored.xml_content,
                    pdf_content=stored.pdf_content,
                    raw_response_safe={"provider": "fake", "polled": True},
                    authorized_at=stored.authorized_at or now,
                )

        # Fallback determinístico caso a instância tenha reiniciado entre emissão e consulta
        digest = hashlib.sha256(external_id.encode("utf-8")).hexdigest().upper()
        fallback_key = (
            f"NFSE-{digest[:16]}"
            if doc_type == FiscalDocumentType.NFSE
            else f"352611{issuer.cnpj.zfill(14)[:14]}550010000000011{digest[:8]}"[:44]
        )
        fallback_protocol = f"13526{digest[:10]}"
        fallback_xml = (
            '<?xml version="1.0" encoding="UTF-8"?>\n'
            f"<{doc_type.value} simulated=\"true\">\n"
            f"  <environment>{xml_escape(environment.value)}</environment>\n"
            f"  <accessKey>{xml_escape(fallback_key)}</accessKey>\n"
            f"  <protocol>{xml_escape(fallback_protocol)}</protocol>\n"
            f"</{doc_type.value}>\n"
        ).encode("utf-8")
        fallback_pdf = build_minimal_pdf(
            [
                f"DOCUMENTO FISCAL SIMULADO - {doc_type.value}",
                f"Emitente: {issuer.legal_name} (CNPJ {issuer.cnpj})",
                f"Chave: {fallback_key}",
                f"Protocolo: {fallback_protocol}",
            ]
        )
        return FiscalProviderResult(
            status=FiscalDocumentStatus.AUTHORIZED,
            external_id=external_id,
            access_key=fallback_key,
            protocol_number=fallback_protocol,
            xml_content=fallback_xml,
            pdf_content=fallback_pdf,
            raw_response_safe={"provider": "fake", "polled": True, "reconstructed": True},
            authorized_at=now,
        )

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
        if "[SIMULAR_ERRO_CANCELAMENTO]" in reason.upper():
            return FiscalProviderResult(
                status=FiscalDocumentStatus.ERROR,
                external_id=external_id,
                access_key=access_key,
                error_code="FAKE_CANCEL_ERROR",
                error_message="Erro simulado ao solicitar cancelamento no provedor fiscal.",
                raw_response_safe={"provider": "fake", "canceled": False},
            )

        now = datetime.now(timezone.utc)
        protocol = f"CANC{hashlib.sha256(external_id.encode()).hexdigest()[:12].upper()}"
        cancel_xml = (
            '<?xml version="1.0" encoding="UTF-8"?>\n'
            f"<FiscalCancellation simulated=\"true\">\n"
            f"  <docType>{xml_escape(doc_type.value)}</docType>\n"
            f"  <environment>{xml_escape(environment.value)}</environment>\n"
            f"  <accessKey>{xml_escape(access_key or '')}</accessKey>\n"
            f"  <protocol>{xml_escape(protocol)}</protocol>\n"
            f"  <reason>{xml_escape(reason)}</reason>\n"
            f"  <canceledAt>{now.isoformat()}</canceledAt>\n"
            f"</FiscalCancellation>\n"
        ).encode("utf-8")

        with self._lock:
            stored = self._docs.get(external_id)
            if stored is not None:
                stored.status = FiscalDocumentStatus.CANCELED
                stored.xml_content = cancel_xml

        return FiscalProviderResult(
            status=FiscalDocumentStatus.CANCELED,
            external_id=external_id,
            access_key=access_key,
            protocol_number=protocol,
            xml_content=cancel_xml,
            raw_response_safe={"provider": "fake", "canceled": True},
            authorized_at=now,
        )

    def download_xml(
        self,
        *,
        external_id: str,
        doc_type: FiscalDocumentType,
        environment: FiscalEnvironment,
        issuer: FiscalIssuerData,
    ) -> bytes:
        with self._lock:
            stored = self._docs.get(external_id)
            if stored is not None:
                return stored.xml_content
        result = self.get_status(
            external_id=external_id,
            doc_type=doc_type,
            environment=environment,
            issuer=issuer,
        )
        return result.xml_content or b""

    def download_pdf(
        self,
        *,
        external_id: str,
        doc_type: FiscalDocumentType,
        environment: FiscalEnvironment,
        issuer: FiscalIssuerData,
    ) -> bytes:
        with self._lock:
            stored = self._docs.get(external_id)
            if stored is not None:
                return stored.pdf_content
        result = self.get_status(
            external_id=external_id,
            doc_type=doc_type,
            environment=environment,
            issuer=issuer,
        )
        return result.pdf_content or b""


fake_fiscal_provider = FakeFiscalProvider()
