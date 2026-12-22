import uuid

from fastapi import APIRouter, Depends, File, Form, Request, UploadFile, status
from sqlalchemy.orm import Session

from app.core.auth.dependencies import (
    get_current_user,
    require_owner,
    require_unit_access,
)
from app.core.exceptions import AppException
from app.core.units.models import Unit
from app.core.users.models import User
from app.database import get_db
from app.modules.ai_assistant.schemas import (
    AiExecuteRequest,
    AiExecuteResponse,
    AiInterpretResponse,
    AiPurchaseForecastResponse,
)
from app.modules.ai_assistant.service import ai_assistant_service

_MAX_AUDIO_BYTES = 12 * 1024 * 1024  # 12 MB
_MAX_IMAGE_BYTES = 10 * 1024 * 1024  # 10 MB
_ALLOWED_IMAGE_MIMES = {
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/heic",
    "image/heif",
}
_EXT_TO_IMAGE_MIME = {
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp",
    ".heic": "image/heic",
    ".heif": "image/heif",
}


def _resolve_image_mime(upload: UploadFile) -> str | None:
    raw_ct = (upload.content_type or "").split(";")[0].strip().lower()
    if raw_ct == "image/jpg":
        return "image/jpeg"
    if raw_ct in _ALLOWED_IMAGE_MIMES:
        return raw_ct
    filename = (upload.filename or "").strip().lower()
    for ext, mime in _EXT_TO_IMAGE_MIME.items():
        if filename.endswith(ext):
            return mime
    return None


router = APIRouter(
    prefix="/api/v1/units/{unit_id}/ai",
    tags=["AI Assistant"],
)


@router.post(
    "/interpret",
    response_model=AiInterpretResponse,
    status_code=status.HTTP_200_OK,
    summary="Interpreta texto, áudio e/ou imagem em PT-BR com contexto de tela e propõe ações ou auto-preenchimento",
)
async def interpret_ai_input(
    unit_id: uuid.UUID,
    text: str | None = Form(default=None),
    history_json: str | None = Form(default=None),
    screen_context_json: str | None = Form(default=None),
    audio: UploadFile | None = File(default=None),
    image: UploadFile | None = File(default=None),
    unit: Unit = Depends(require_unit_access),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AiInterpretResponse:
    audio_bytes: bytes | None = None
    audio_mime: str | None = None

    if audio is not None:
        raw = await audio.read(_MAX_AUDIO_BYTES + 1)
        if len(raw) > _MAX_AUDIO_BYTES:
            raise AppException(
                status_code=status.HTTP_400_BAD_REQUEST,
                code="AUDIO_TOO_LARGE",
                message="O arquivo de áudio excede o limite máximo de 12 MB.",
            )
        if raw:
            audio_bytes = raw
            audio_mime = audio.content_type or "audio/webm"

    image_bytes: bytes | None = None
    image_mime: str | None = None

    if image is not None:
        raw_img = await image.read(_MAX_IMAGE_BYTES + 1)
        if len(raw_img) > _MAX_IMAGE_BYTES:
            raise AppException(
                status_code=status.HTTP_400_BAD_REQUEST,
                code="IMAGE_TOO_LARGE",
                message="A imagem excede o limite máximo de 10 MB.",
            )
        if raw_img:
            resolved_mime = _resolve_image_mime(image)
            if resolved_mime is None:
                raise AppException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    code="INVALID_IMAGE_TYPE",
                    message="Formato de imagem não suportado. Utilize JPEG, PNG, WebP ou HEIC.",
                )
            image_bytes = raw_img
            image_mime = resolved_mime

    return ai_assistant_service.interpret_input(
        db=db,
        unit=unit,
        current_user=current_user,
        text=text,
        audio_bytes=audio_bytes,
        audio_mime=audio_mime,
        image_bytes=image_bytes,
        image_mime=image_mime,
        history_json=history_json,
        screen_context_json=screen_context_json,
    )


@router.post(
    "/execute",
    response_model=AiExecuteResponse,
    status_code=status.HTTP_200_OK,
    summary="Executa as ações aprovadas pelo usuário em uma única transação no banco",
)
def execute_ai_actions(
    unit_id: uuid.UUID,
    payload: AiExecuteRequest,
    request: Request,
    unit: Unit = Depends(require_unit_access),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AiExecuteResponse:
    return ai_assistant_service.execute_actions(
        db=db,
        unit=unit,
        current_user=current_user,
        actions=payload.actions,
        ip_address=request.client.host if request.client else None,
    )


@router.post(
    "/purchase-forecast",
    response_model=AiPurchaseForecastResponse,
    status_code=status.HTTP_200_OK,
    summary="Estima próxima lista de compras usando estoque, saídas recentes, OS e agendamentos via IA",
)
def estimate_ai_purchase_forecast(
    unit_id: uuid.UUID,
    unit: Unit = Depends(require_unit_access),
    current_user: User = Depends(require_owner),
    db: Session = Depends(get_db),
) -> AiPurchaseForecastResponse:
    return ai_assistant_service.estimate_purchase_forecast(
        db=db,
        unit=unit,
        current_user=current_user,
    )
