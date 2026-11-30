from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.core.config import settings
from app.core.uploads import UPLOADS_DIR
from app.modules.auth.router import router as auth_router
from app.modules.companies.router import router as companies_router
from app.modules.inventory.router import router as inventory_router
from app.modules.users.router import router as users_router

app = FastAPI(
    title=settings.PROJECT_NAME,
    version="2.0.0",
    description="API multiempresa para gestão de estoque.",
    docs_url="/api/docs",
    redoc_url="/api/redoc",
    openapi_url="/api/openapi.json",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.FRONTEND_ORIGINS,
    allow_credentials=False,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
    allow_headers=["Authorization", "Content-Type"],
)

UPLOADS_DIR.mkdir(parents=True, exist_ok=True)
app.mount("/api/uploads", StaticFiles(directory=UPLOADS_DIR), name="uploads")

app.include_router(auth_router, prefix="/api")
app.include_router(companies_router, prefix="/api")
app.include_router(users_router, prefix="/api")
app.include_router(inventory_router, prefix="/api")


@app.get("/api")
def health_check() -> dict[str, str]:
    return {"mensagem": "Qorvus API online.", "status": "online"}
