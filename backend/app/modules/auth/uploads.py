from fastapi import UploadFile

from app.core.uploads import UPLOADS_DIR, save_image

PROFILE_IMAGE_DIR = UPLOADS_DIR / "profiles"


def save_profile_image(file: UploadFile) -> str:
    return save_image(file, "profiles")
