"""Salvamento de imagens com validação por assinatura real do arquivo."""

from pathlib import Path
from uuid import uuid4

from fastapi import HTTPException, UploadFile, status

from app.core.config import BASE_DIR

UPLOADS_DIR = BASE_DIR / "uploads"
ITEMS_IMAGE_DIR = UPLOADS_DIR / "items"

ALLOWED_IMAGE_EXTENSIONS = {".png", ".jpg", ".jpeg", ".webp", ".gif"}
MAX_IMAGE_BYTES = 5 * 1024 * 1024
CHUNK_SIZE = 1024 * 1024

_ASSINATURAS_IMAGEM = (
    b"\x89PNG\r\n\x1a\n",
    b"\xff\xd8\xff",
    b"GIF87a",
    b"GIF89a",
    b"RIFF",
)


def _eh_imagem_valida(inicio: bytes, extension: str, content_type: str | None) -> bool:
    if extension == ".webp":
        if not inicio.startswith(b"RIFF") or b"WEBP" not in inicio[:32]:
            return False
    elif not inicio.startswith(_ASSINATURAS_IMAGEM):
        return False
    if content_type and not content_type.startswith("image/"):
        return False
    return True


def save_image(file: UploadFile, subpasta: str) -> str:
    extension = Path(file.filename or "").suffix.lower()
    if extension not in ALLOWED_IMAGE_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Formato de imagem não suportado. Use PNG, JPG, WEBP ou GIF.",
        )

    total = 0
    inicio = b""
    partes: list[bytes] = []
    while True:
        bloco = file.file.read(CHUNK_SIZE)
        if not bloco:
            break
        total += len(bloco)
        if total > MAX_IMAGE_BYTES:
            raise HTTPException(
                status_code=status.HTTP_413_CONTENT_TOO_LARGE,
                detail="A imagem deve ter no máximo 5 MB.",
            )
        if len(inicio) < 32:
            inicio = (inicio + bloco)[:32]
        partes.append(bloco)
    content = b"".join(partes)
    if not content:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="O arquivo de imagem está vazio.",
        )
    if not _eh_imagem_valida(inicio, extension, file.content_type):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="O arquivo enviado não é uma imagem válida.",
        )

    destino = UPLOADS_DIR / subpasta
    destino.mkdir(parents=True, exist_ok=True)
    filename = f"{uuid4().hex}{extension}"
    (destino / filename).write_bytes(content)
    return f"/uploads/{subpasta}/{filename}"
