from datetime import date, datetime, timedelta, timezone
import secrets

import jwt
from fastapi import HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.email import enviar_codigo_login, enviar_codigo_reset_senha
from app.core.security import (
    create_access_token,
    create_pre_auth_token,
    decode_pre_auth_token,
    hash_password,
    verify_password,
)
from app.models import CodigoLogin, Empresa, Usuario
from app.modules.auth.schemas import (
    CompanyOwnerRegistration,
    LoginRequest,
    LoginReenvioRequest,
    LoginVerificacaoRequest,
    ProfileUpdateRequest,
    ResetSenhaConfirmacao,
    ResetSenhaSolicitacao,
)


class AuthService:
    def __init__(self, db: Session) -> None:
        self._db = db

    def register_company_owner(self, registration: CompanyOwnerRegistration) -> dict:
        company = Empresa(
            nome_empresa=registration.nome_empresa.strip(),
            cnpj=registration.cnpj,
        )
        user = Usuario(
            nome_completo=registration.nome_completo.strip(),
            cpf=registration.cpf,
            cargo="ADMINISTRADOR",
            data_admissao=date.today(),
            email=str(registration.email),
            telefone=registration.telefone.strip(),
            senha_hash=hash_password(registration.senha),
            perfil="ADMINISTRADOR",
            status_ativo=True,
        )

        try:
            with self._db.begin():
                self._db.add(company)
                self._db.flush()
                user.empresa_id = company.id
                self._db.add(user)
                self._db.flush()
        except IntegrityError:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Não foi possível concluir o cadastro. Verifique os dados e tente novamente.",
            ) from None

        self._db.refresh(user)
        return self._auth_response(user, remember_me=False)

    def login(self, credentials: LoginRequest) -> dict:
        user = (
            self._db.query(Usuario)
            .filter(
                Usuario.email == str(credentials.email),
                Usuario.status_ativo.is_(True),
            )
            .first()
        )
        if user is None or not verify_password(credentials.senha, user.senha_hash):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="E-mail ou senha inválidos.",
                headers={"WWW-Authenticate": "Bearer"},
            )
        return self._iniciar_desafio(user, remember_me=credentials.manter_conectado)

    def verificar_codigo(self, data: LoginVerificacaoRequest) -> dict:
        user_id, remember_me = self._decodificar_pre_auth(data.pre_auth_token)
        user = self._buscar_usuario_ativo(user_id)
        codigo = self._buscar_codigo_valido(user.id, "login")
        if codigo is None:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Código expirado. Solicite um novo código.",
            )
        if codigo.tentativas >= settings.LOGIN_CODE_MAX_TENTATIVAS:
            codigo.usado = True
            self._db.add(codigo)
            self._db.commit()
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Muitas tentativas. Solicite um novo código.",
            )
        if not verify_password(data.codigo, codigo.codigo_hash):
            codigo.tentativas = (codigo.tentativas or 0) + 1
            self._db.add(codigo)
            self._db.commit()
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Código inválido.",
            )
        codigo.usado = True
        self._db.add(codigo)
        self._db.commit()
        return self._auth_response(user, remember_me=remember_me)

    def reenviar_codigo(self, data: LoginReenvioRequest) -> dict:
        user_id, remember_me = self._decodificar_pre_auth(data.pre_auth_token)
        user = self._buscar_usuario_ativo(user_id)
        agora = datetime.now(timezone.utc)
        ultimo = (
            self._db.query(CodigoLogin)
            .filter(CodigoLogin.usuario_id == user.id)
            .order_by(CodigoLogin.id.desc())
            .first()
        )
        if ultimo is not None and ultimo.criado_em is not None:
            criado = ultimo.criado_em
            if criado.tzinfo is None:
                criado = criado.replace(tzinfo=timezone.utc)
            if (agora - criado).total_seconds() < settings.LOGIN_CODE_REENVIO_SEGUNDOS:
                raise HTTPException(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    detail="Aguarde antes de solicitar outro código.",
                )
        return self._iniciar_desafio(user, remember_me=remember_me)

    def solicitar_reset_senha(self, data: ResetSenhaSolicitacao) -> dict:
        user = (
            self._db.query(Usuario)
            .filter(
                Usuario.email == str(data.email),
                Usuario.status_ativo.is_(True),
            )
            .first()
        )
        if user is None:
            return {
                "etapa": "reset_codigo",
                "expira_em_minutos": settings.LOGIN_CODE_EXPIRE_MINUTES,
                "debug_codigo": None,
            }
        codigo = self._gerar_codigo(user, "reset")
        debug_codigo = None
        try:
            debug_codigo = enviar_codigo_reset_senha(user.email, codigo, user.nome_completo)
        except RuntimeError:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Serviço de e-mail indisponível. Tente novamente mais tarde.",
            ) from None
        return {
            "etapa": "reset_codigo",
            "expira_em_minutos": settings.LOGIN_CODE_EXPIRE_MINUTES,
            "debug_codigo": debug_codigo,
        }

    def confirmar_reset_senha(self, data: ResetSenhaConfirmacao) -> dict:
        user = (
            self._db.query(Usuario)
            .filter(
                Usuario.email == str(data.email),
                Usuario.status_ativo.is_(True),
            )
            .first()
        )
        if user is None:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Código inválido ou expirado.",
            )
        codigo = self._buscar_codigo_valido(user.id, "reset")
        if codigo is None:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Código expirado. Solicite um novo código.",
            )
        if codigo.tentativas >= settings.LOGIN_CODE_MAX_TENTATIVAS:
            codigo.usado = True
            self._db.add(codigo)
            self._db.commit()
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Muitas tentativas. Solicite um novo código.",
            )
        if not verify_password(data.codigo, codigo.codigo_hash):
            codigo.tentativas = (codigo.tentativas or 0) + 1
            self._db.add(codigo)
            self._db.commit()
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Código inválido.",
            )
        codigo.usado = True
        user.senha_hash = hash_password(data.nova_senha)
        self._db.add(codigo)
        self._db.add(user)
        self._db.commit()
        return {"mensagem": "Senha redefinida com sucesso. Faça login com a nova senha."}

    def update_profile(self, user: Usuario, data: ProfileUpdateRequest) -> Usuario:
        if data.nome_completo is not None:
            user.nome_completo = data.nome_completo
        if data.nova_senha is not None:
            if not verify_password(data.senha_atual or "", user.senha_hash):
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="Senha atual incorreta.",
                )
            user.senha_hash = hash_password(data.nova_senha)
        if data.foto_perfil is not None:
            user.foto_perfil = data.foto_perfil
        self._db.add(user)
        self._db.commit()
        self._db.refresh(user)
        return user

    def _iniciar_desafio(self, user: Usuario, remember_me: bool) -> dict:
        codigo = self._gerar_codigo(user, "login")

        debug_codigo = None
        try:
            debug_codigo = enviar_codigo_login(user.email, codigo, user.nome_completo)
        except RuntimeError:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Serviço de e-mail indisponível. Tente novamente mais tarde.",
            ) from None
        return {
            "etapa": "codigo",
            "pre_auth_token": create_pre_auth_token(user.id, remember_me=remember_me),
            "expira_em_minutos": settings.LOGIN_CODE_EXPIRE_MINUTES,
            "debug_codigo": debug_codigo,
        }

    def _gerar_codigo(self, user: Usuario, finalidade: str) -> str:
        agora = datetime.now(timezone.utc)
        self._db.query(CodigoLogin).filter(
            CodigoLogin.usuario_id == user.id,
            CodigoLogin.finalidade == finalidade,
            CodigoLogin.usado.is_(False),
        ).update({"usado": True}, synchronize_session=False)
        self._db.commit()

        codigo = f"{secrets.randbelow(1_000_000):06d}"
        expira_em = agora + timedelta(minutes=settings.LOGIN_CODE_EXPIRE_MINUTES)
        registro = CodigoLogin(
            usuario_id=user.id,
            codigo_hash=hash_password(codigo),
            expira_em=expira_em.replace(tzinfo=None),
            tentativas=0,
            usado=False,
            finalidade=finalidade,
            criado_em=agora.replace(tzinfo=None),
        )
        self._db.add(registro)
        self._db.commit()
        return codigo

    def _decodificar_pre_auth(self, token: str) -> tuple[int, bool]:
        try:
            return decode_pre_auth_token(token)
        except jwt.InvalidTokenError:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Sessão de verificação expirada. Faça login novamente.",
            ) from None

    def _buscar_usuario_ativo(self, user_id: int) -> Usuario:
        user = (
            self._db.query(Usuario)
            .filter(Usuario.id == user_id, Usuario.status_ativo.is_(True))
            .first()
        )
        if user is None:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Sessão de verificação expirada. Faça login novamente.",
            )
        return user

    def _buscar_codigo_valido(self, user_id: int, finalidade: str) -> CodigoLogin | None:
        agora = datetime.now(timezone.utc).replace(tzinfo=None)
        return (
            self._db.query(CodigoLogin)
            .filter(
                CodigoLogin.usuario_id == user_id,
                CodigoLogin.finalidade == finalidade,
                CodigoLogin.usado.is_(False),
                CodigoLogin.expira_em > agora,
            )
            .order_by(CodigoLogin.id.desc())
            .first()
        )

    @staticmethod
    def _auth_response(user: Usuario, remember_me: bool = False) -> dict:
        return {
            "access_token": create_access_token(user.id, remember_me=remember_me),
            "token_type": "bearer",
            "user": user,
        }
