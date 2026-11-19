import uuid

from fastapi import (
    APIRouter,
    Body,
    Depends,
    File,
    Form,
    Header,
    Query,
    Request,
    Response,
    UploadFile,
    status,
)
from sqlalchemy.orm import Session

from app.core.auth.dependencies import (
    get_current_user,
    require_module_enabled,
    require_owner,
    require_unit_access,
)
from app.core.units.models import Unit
from app.core.users.models import User
from app.database import get_db
from app.modules.fiscal.crypto import MAX_CERTIFICATE_SIZE_BYTES
from app.modules.fiscal.enums import FiscalDocumentStatus, FiscalDocumentType
from app.modules.fiscal.schemas import (
    FiscalCancelRequest,
    FiscalDocumentDetailResponse,
    FiscalEmitRequest,
    FiscalEnvironmentUpdateRequest,
    FiscalUnitConfigResponse,
    FiscalUnitConfigUpdateRequest,
    PaginatedFiscalDocumentsResponse,
)
from app.modules.fiscal.service import fiscal_service

router = APIRouter(
    prefix="/api/v1/units/{unit_id}/fiscal",
    tags=["Fiscal"],
)


# ------------------------------------------------------------------------------
# Configuração Fiscal da Unidade (Exclusiva OWNER; acessível com módulo desligado)
# ------------------------------------------------------------------------------


@router.get(
    "/config",
    response_model=FiscalUnitConfigResponse,
    summary="Consulta a configuração fiscal da unidade (somente OWNER; disponível mesmo com módulo desligado)",
)
def get_fiscal_unit_config(
    unit_id: uuid.UUID,
    unit: Unit = Depends(require_unit_access),
    _owner: User = Depends(require_owner),
    db: Session = Depends(get_db),
) -> FiscalUnitConfigResponse:
    return fiscal_service.get_config(db, unit.id)


@router.put(
    "/config",
    response_model=FiscalUnitConfigResponse,
    summary="Atualiza dados cadastrais, séries/numeração e credenciais fiscais da unidade (somente OWNER; sem alterar environment)",
)
def update_fiscal_unit_config(
    unit_id: uuid.UUID,
    payload: FiscalUnitConfigUpdateRequest,
    request: Request,
    unit: Unit = Depends(require_unit_access),
    owner: User = Depends(require_owner),
    db: Session = Depends(get_db),
) -> FiscalUnitConfigResponse:
    ip_address = request.client.host if request.client else None
    return fiscal_service.update_config(
        db,
        unit_id=unit.id,
        payload=payload,
        actor_id=owner.id,
        ip_address=ip_address,
    )


@router.post(
    "/config/certificate",
    response_model=FiscalUnitConfigResponse,
    summary="Faz upload criptografado do certificado digital A1 (.pfx/.p12) e senha (somente OWNER)",
)
async def upload_fiscal_certificate(
    unit_id: uuid.UUID,
    request: Request,
    certificate_file: UploadFile = File(...),
    certificate_password: str = Form(""),
    unit: Unit = Depends(require_unit_access),
    owner: User = Depends(require_owner),
    db: Session = Depends(get_db),
) -> FiscalUnitConfigResponse:
    pfx_bytes = await certificate_file.read(MAX_CERTIFICATE_SIZE_BYTES + 1)
    ip_address = request.client.host if request.client else None
    return fiscal_service.upload_certificate(
        db,
        unit_id=unit.id,
        pfx_bytes=pfx_bytes,
        password=certificate_password,
        filename=certificate_file.filename,
        actor_id=owner.id,
        ip_address=ip_address,
    )


@router.post(
    "/config/environment",
    response_model=FiscalUnitConfigResponse,
    summary="Alterna o ambiente fiscal entre HOMOLOGATION e PRODUCTION (somente OWNER com confirmação explícita)",
)
def update_fiscal_environment(
    unit_id: uuid.UUID,
    payload: FiscalEnvironmentUpdateRequest,
    request: Request,
    unit: Unit = Depends(require_unit_access),
    owner: User = Depends(require_owner),
    db: Session = Depends(get_db),
) -> FiscalUnitConfigResponse:
    ip_address = request.client.host if request.client else None
    return fiscal_service.update_environment(
        db,
        unit_id=unit.id,
        payload=payload,
        actor_id=owner.id,
        ip_address=ip_address,
    )


# ------------------------------------------------------------------------------
# Operações Fiscais (Tripla proteção + require_module_enabled("fiscal"))
# ------------------------------------------------------------------------------


@router.get(
    "/documents",
    response_model=PaginatedFiscalDocumentsResponse,
    summary="Lista notas fiscais da unidade (requer módulo fiscal ligado)",
)
def list_fiscal_documents(
    unit_id: uuid.UUID,
    status_filter: FiscalDocumentStatus | None = Query(None, alias="status"),
    doc_type: FiscalDocumentType | None = Query(None),
    work_order_id: uuid.UUID | None = Query(None),
    q: str | None = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    unit: Unit = Depends(require_module_enabled("fiscal")),
    _current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PaginatedFiscalDocumentsResponse:
    items, total = fiscal_service.list_documents(
        db,
        unit_id=unit.id,
        status_filter=status_filter,
        doc_type=doc_type,
        work_order_id=work_order_id,
        q=q,
        page=page,
        page_size=page_size,
    )
    return PaginatedFiscalDocumentsResponse(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
    )


@router.get(
    "/documents/{id}",
    response_model=FiscalDocumentDetailResponse,
    summary="Obtém detalhe da nota fiscal com snapshot dos itens e histórico de tentativas",
)
def get_fiscal_document(
    unit_id: uuid.UUID,
    id: uuid.UUID,
    unit: Unit = Depends(require_module_enabled("fiscal")),
    _current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> FiscalDocumentDetailResponse:
    return fiscal_service.get_document(db, unit_id=unit.id, document_id=id)


@router.post(
    "/work-orders/{work_order_id}/emit",
    response_model=FiscalDocumentDetailResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Emite manualmente uma nota fiscal (NFS-e, NFC-e ou NF-e) a partir de uma OS de forma idempotente",
)
def emit_fiscal_document(
    unit_id: uuid.UUID,
    work_order_id: uuid.UUID,
    payload: FiscalEmitRequest,
    request: Request,
    response: Response,
    x_idempotency_key: str | None = Header(
        default=None, alias="X-Idempotency-Key", max_length=120
    ),
    unit: Unit = Depends(require_module_enabled("fiscal")),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> FiscalDocumentDetailResponse:
    ip_address = request.client.host if request.client else None
    doc, created = fiscal_service.emit_for_work_order(
        db,
        unit_id=unit.id,
        work_order_id=work_order_id,
        payload=payload,
        actor_id=current_user.id,
        idempotency_key=x_idempotency_key,
        ip_address=ip_address,
    )
    response.status_code = (
        status.HTTP_201_CREATED if created else status.HTTP_200_OK
    )
    return doc


@router.post(
    "/documents/{id}/retry",
    response_model=FiscalDocumentDetailResponse,
    summary="Reenvia uma nota fiscal rejeitada ou com erro (REJECTED ou ERROR)",
)
def retry_fiscal_document(
    unit_id: uuid.UUID,
    id: uuid.UUID,
    request: Request,
    payload: FiscalEmitRequest | None = Body(default=None),
    unit: Unit = Depends(require_module_enabled("fiscal")),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> FiscalDocumentDetailResponse:
    ip_address = request.client.host if request.client else None
    return fiscal_service.retry_document(
        db,
        unit_id=unit.id,
        document_id=id,
        payload=payload,
        actor_id=current_user.id,
        ip_address=ip_address,
    )


@router.post(
    "/documents/{id}/refresh-status",
    response_model=FiscalDocumentDetailResponse,
    summary="Consulta status atualizado no provedor fiscal (polling para notas em PROCESSING)",
)
def refresh_fiscal_document_status(
    unit_id: uuid.UUID,
    id: uuid.UUID,
    request: Request,
    unit: Unit = Depends(require_module_enabled("fiscal")),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> FiscalDocumentDetailResponse:
    ip_address = request.client.host if request.client else None
    return fiscal_service.refresh_status(
        db,
        unit_id=unit.id,
        document_id=id,
        actor_id=current_user.id,
        ip_address=ip_address,
    )


@router.post(
    "/documents/{id}/cancel",
    response_model=FiscalDocumentDetailResponse,
    summary="Cancela nota fiscal autorizada com motivo obrigatório (estrito a OWNER)",
)
def cancel_fiscal_document(
    unit_id: uuid.UUID,
    id: uuid.UUID,
    payload: FiscalCancelRequest,
    request: Request,
    unit: Unit = Depends(require_module_enabled("fiscal")),
    owner: User = Depends(require_owner),
    db: Session = Depends(get_db),
) -> FiscalDocumentDetailResponse:
    ip_address = request.client.host if request.client else None
    return fiscal_service.cancel_document(
        db,
        unit_id=unit.id,
        document_id=id,
        payload=payload,
        actor_id=owner.id,
        ip_address=ip_address,
    )


@router.get(
    "/documents/{id}/xml",
    summary="Faz download do arquivo XML da nota fiscal autorizada/cancelada",
)
def download_fiscal_document_xml(
    unit_id: uuid.UUID,
    id: uuid.UUID,
    unit: Unit = Depends(require_module_enabled("fiscal")),
    _current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    content, filename = fiscal_service.download_file(
        db, unit_id=unit.id, document_id=id, kind="xml"
    )
    return Response(
        content=content,
        media_type="application/xml",
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
            "X-Content-Type-Options": "nosniff",
        },
    )


@router.get(
    "/documents/{id}/pdf",
    summary="Faz download do PDF/DANFE da nota fiscal",
)
def download_fiscal_document_pdf(
    unit_id: uuid.UUID,
    id: uuid.UUID,
    unit: Unit = Depends(require_module_enabled("fiscal")),
    _current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    content, filename = fiscal_service.download_file(
        db, unit_id=unit.id, document_id=id, kind="pdf"
    )
    return Response(
        content=content,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
            "X-Content-Type-Options": "nosniff",
        },
    )
