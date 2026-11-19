import os
from pathlib import Path
import uuid

from fastapi import status

from app.config import get_settings
from app.core.exceptions import AppException

_ALLOWED_EXTENSIONS = {"xml", "pdf"}


def _get_storage_root() -> Path:
    return Path(get_settings().storage_dir).resolve()


def _get_fiscal_base_dir() -> Path:
    return (_get_storage_root() / "fiscal").resolve()


def _ensure_dir(path: Path) -> None:
    path.mkdir(parents=True, exist_ok=True)
    try:
        os.chmod(path, 0o755)
    except OSError:
        pass


def save_fiscal_file(
    *,
    unit_id: uuid.UUID,
    document_id: uuid.UUID,
    ext: str,
    content: bytes,
) -> str:
    """Salva XML ou PDF fiscal com prevenção contra path traversal e permissão 0644 para backup."""
    clean_ext = ext.strip().lower()
    if clean_ext not in _ALLOWED_EXTENSIONS:
        raise ValueError(f"Extensão fiscal inválida: {ext}")
    if not content:
        raise ValueError("Conteúdo de arquivo fiscal vazio.")

    storage_root = _get_storage_root()
    fiscal_base = _get_fiscal_base_dir()
    if not fiscal_base.is_relative_to(storage_root):
        raise ValueError("Diretório base fiscal inválido.")

    unit_dir = (fiscal_base / str(unit_id)).resolve()
    if not unit_dir.is_relative_to(fiscal_base):
        raise ValueError("Caminho de unidade fiscal inválido.")

    _ensure_dir(storage_root)
    _ensure_dir(fiscal_base)
    _ensure_dir(unit_dir)

    filename = f"{document_id}.{clean_ext}"
    target_path = (unit_dir / filename).resolve()
    if not target_path.is_relative_to(unit_dir):
        raise ValueError("Caminho de arquivo fiscal inválido.")

    tmp_path = (unit_dir / f".{document_id}.{uuid.uuid4().hex}.{clean_ext}.tmp").resolve()
    if not tmp_path.is_relative_to(unit_dir):
        raise ValueError("Caminho temporário inválido.")

    tmp_path.write_bytes(content)
    try:
        os.chmod(tmp_path, 0o644)
    except OSError:
        pass
    os.replace(tmp_path, target_path)
    try:
        os.chmod(target_path, 0o644)
    except OSError:
        pass

    return f"fiscal/{unit_id}/{filename}"


def read_fiscal_file(relative_path: str | None) -> bytes:
    """Lê XML ou PDF fiscal garantindo que o caminho permanece dentro de STORAGE_DIR/fiscal/."""
    if not relative_path:
        raise AppException(
            status_code=status.HTTP_404_NOT_FOUND,
            code="FISCAL_FILE_NOT_AVAILABLE",
            message="Arquivo fiscal ainda não disponível para esta nota.",
        )

    normalized = relative_path.replace("\\", "/").strip()
    rel = Path(normalized)
    if rel.is_absolute() or ".." in rel.parts or not normalized.startswith("fiscal/"):
        raise AppException(
            status_code=status.HTTP_404_NOT_FOUND,
            code="FISCAL_FILE_NOT_AVAILABLE",
            message="Arquivo fiscal inválido ou indisponível.",
        )

    storage_root = _get_storage_root()
    fiscal_base = _get_fiscal_base_dir()
    full_path = (storage_root / rel).resolve()
    if not full_path.is_relative_to(fiscal_base) or not full_path.is_file():
        raise AppException(
            status_code=status.HTTP_404_NOT_FOUND,
            code="FISCAL_FILE_NOT_AVAILABLE",
            message="Arquivo fiscal ainda não disponível para download.",
        )

    return full_path.read_bytes()
