from fastapi import APIRouter, Depends, File, UploadFile, status
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.dependencies import get_current_user, require_company_admin
from app.models import Empresa, Usuario
from app.schemas.schemas import EmpresaFotoResponse, EmpresaResponse, EmpresaUpdate
from app.modules.companies.uploads import save_company_image

router = APIRouter(prefix="/empresas", tags=["Empresas"])


@router.get("/minha", response_model=EmpresaResponse)
def get_my_company(
    db: Session = Depends(get_db),
    user: Usuario = Depends(get_current_user),
) -> Empresa:
    return db.query(Empresa).filter(Empresa.id == user.empresa_id).one()


@router.patch("/minha", response_model=EmpresaResponse)
def update_my_company(
    data: EmpresaUpdate,
    db: Session = Depends(get_db),
    user: Usuario = Depends(require_company_admin),
) -> Empresa:
    company = db.query(Empresa).filter(Empresa.id == user.empresa_id).one()
    if data.foto_perfil is not None:
        company.foto_perfil = data.foto_perfil
    db.add(company)
    db.commit()
    db.refresh(company)
    return company


@router.post(
    "/minha/foto",
    response_model=EmpresaFotoResponse,
    status_code=status.HTTP_201_CREATED,
)
def upload_company_photo(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    user: Usuario = Depends(require_company_admin),
) -> dict:
    caminho = save_company_image(file)
    company = db.query(Empresa).filter(Empresa.id == user.empresa_id).one()
    company.foto_perfil = caminho
    db.add(company)
    db.commit()
    return {"foto_perfil": caminho}
