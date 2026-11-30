from fastapi import UploadFile

from app.core.uploads import ITEMS_IMAGE_DIR, MAX_IMAGE_BYTES, UPLOADS_DIR, save_image

__all__ = ["ITEMS_IMAGE_DIR", "MAX_IMAGE_BYTES", "UPLOADS_DIR", "save_item_image"]


def save_item_image(file: UploadFile) -> str:
    return save_image(file, "items")
