from fastapi import APIRouter, Depends, File, UploadFile, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import get_current_user
from app.models import Usuario
from app.modules.auth.schemas import (
    AuthResponse,
    AuthUserResponse,
    CompanyOwnerRegistration,
    LoginDesafioResponse,
    LoginReenvioRequest,
    LoginRequest,
    LoginVerificacaoRequest,
    ProfilePhotoResponse,
    ProfileUpdateRequest,
    ResetSenhaConfirmacao,
    ResetSenhaDesafioResponse,
    ResetSenhaSolicitacao,
)
from app.modules.auth.service import AuthService
from app.modules.auth.uploads import save_profile_image

router = APIRouter(prefix="/auth", tags=["Autenticação"])


@router.post(
    "/register",
    response_model=AuthResponse,
    status_code=status.HTTP_201_CREATED,
)
def register_company_owner(
    registration: CompanyOwnerRegistration,
    db: Session = Depends(get_db),
) -> dict:
    return AuthService(db).register_company_owner(registration)


@router.post("/login", response_model=LoginDesafioResponse)
def login(credentials: LoginRequest, db: Session = Depends(get_db)) -> dict:
    return AuthService(db).login(credentials)


@router.post("/login/verificar", response_model=AuthResponse)
def verificar_codigo_login(
    data: LoginVerificacaoRequest, db: Session = Depends(get_db)
) -> dict:
    return AuthService(db).verificar_codigo(data)


@router.post("/login/reenviar", response_model=LoginDesafioResponse)
def reenviar_codigo_login(
    data: LoginReenvioRequest, db: Session = Depends(get_db)
) -> dict:
    return AuthService(db).reenviar_codigo(data)


@router.post("/senha/esqueci", response_model=ResetSenhaDesafioResponse)
def solicitar_reset_senha(
    data: ResetSenhaSolicitacao, db: Session = Depends(get_db)
) -> dict:
    return AuthService(db).solicitar_reset_senha(data)


@router.post("/senha/redefinir")
def confirmar_reset_senha(
    data: ResetSenhaConfirmacao, db: Session = Depends(get_db)
) -> dict:
    return AuthService(db).confirmar_reset_senha(data)


@router.get("/me", response_model=AuthUserResponse)
def get_authenticated_user(user: Usuario = Depends(get_current_user)) -> Usuario:
    return user


@router.patch("/me", response_model=AuthUserResponse)
def update_own_profile(
    data: ProfileUpdateRequest,
    db: Session = Depends(get_db),
    user: Usuario = Depends(get_current_user),
) -> Usuario:
    return AuthService(db).update_profile(user, data)


@router.post(
    "/me/foto",
    response_model=ProfilePhotoResponse,
    status_code=status.HTTP_201_CREATED,
)
def upload_profile_photo(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    user: Usuario = Depends(get_current_user),
) -> dict:
    caminho = save_profile_image(file)
    user.foto_perfil = caminho
    db.add(user)
    db.commit()
    return {"foto_perfil": caminho}
