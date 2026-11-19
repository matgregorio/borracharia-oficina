"""Esqueleto isolado para adaptador de provedor fiscal real (Fase 6).

IMPORTANTE: Conforme `docs/08-especialista-fiscal.md` e `docs/fiscal/PLANO.md`, o provedor
fiscal pago (ex.: Focus NFe, Nuvem Fiscal, PlugNotas, Webmania) não foi escolhido
unilateralmente nesta fase porque depende de contratação comercial e validação junto ao
contador das oficinas.

Quando o provedor for selecionado:
1. Mapeie `FiscalEmissionRequest` para o payload HTTP JSON/XML exigido pelo provedor.
2. Utilize apenas os campos descriptografados em memória em `FiscalIssuerData`
   (`provider_api_key`, `provider_api_secret`, `certificate_pfx_bytes`,
   `certificate_password`, `csc_id`, `csc_token`) — nunca grave nenhum deles em log.
3. Envie `Idempotency-Key: request.idempotency_key` com timeouts explícitos
   (`connect=5s`, `read=20s`) usando `httpx.Client` fora de locks longos do PostgreSQL.
4. Normalize a resposta do gateway para `FiscalProviderResult`, sanitizando
   `raw_response_safe` antes de devolver ao serviço.
"""

from fastapi import status

from app.core.exceptions import AppException
from app.modules.fiscal.enums import FiscalDocumentType, FiscalEnvironment
from app.modules.fiscal.providers.base import (
    FiscalEmissionRequest,
    FiscalIssuerData,
    FiscalProviderResult,
)


class RealFiscalProviderAdapter:
    """Esqueleto documentado do adaptador real de API fiscal externa."""

    provider_name = "real_gateway"

    def _raise_not_configured(self) -> None:
        raise AppException(
            status_code=status.HTTP_501_NOT_IMPLEMENTED,
            code="FISCAL_REAL_PROVIDER_NOT_CONFIGURED",
            message=(
                "O provedor fiscal real ainda não foi contratado e integrado neste ambiente. "
                "Mantenha FISCAL_PROVIDER=fake até definir o integrador com o contador."
            ),
        )

    def emit(self, request: FiscalEmissionRequest) -> FiscalProviderResult:
        self._raise_not_configured()

    def get_status(
        self,
        *,
        external_id: str,
        doc_type: FiscalDocumentType,
        environment: FiscalEnvironment,
        issuer: FiscalIssuerData,
    ) -> FiscalProviderResult:
        self._raise_not_configured()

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
        self._raise_not_configured()

    def download_xml(
        self,
        *,
        external_id: str,
        doc_type: FiscalDocumentType,
        environment: FiscalEnvironment,
        issuer: FiscalIssuerData,
    ) -> bytes:
        self._raise_not_configured()

    def download_pdf(
        self,
        *,
        external_id: str,
        doc_type: FiscalDocumentType,
        environment: FiscalEnvironment,
        issuer: FiscalIssuerData,
    ) -> bytes:
        self._raise_not_configured()


real_fiscal_provider = RealFiscalProviderAdapter()
