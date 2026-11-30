from fastapi import UploadFile

from app.core.uploads import UPLOADS_DIR, save_image

COMPANY_IMAGE_DIR = UPLOADS_DIR / "companies"


def save_company_image(file: UploadFile) -> str:
    return save_image(file, "companies")
