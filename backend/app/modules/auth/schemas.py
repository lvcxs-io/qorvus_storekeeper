import re

from pydantic import BaseModel, EmailStr, Field, field_validator, model_validator


def _digits_only(value: str) -> str:
    return re.sub(r"\D", "", value)


def _check_digit(digits: str, start_weight: int) -> int:
    total = 0
    weight = start_weight
    for digit in digits:
        total += int(digit) * weight
        weight = weight - 1 if weight > 2 else 9
    remainder = total % 11
    return 0 if remainder < 2 else 11 - remainder


def _validate_cpf_digits(digits: str) -> str:
    if len(digits) != 11 or len(set(digits)) == 1:
        raise ValueError("CPF deve conter 11 dígitos.")
    first = _check_digit(digits[:9], 10)
    second = _check_digit(f"{digits[:9]}{first}", 11)
    if digits[-2:] != f"{first}{second}":
        raise ValueError("Informe um CPF válido.")
    return digits


def _validate_cnpj_digits(digits: str) -> str:
    if len(digits) != 14 or len(set(digits)) == 1:
        raise ValueError("CNPJ deve conter 14 dígitos.")
    first = _check_digit(digits[:12], 5)
    second = _check_digit(f"{digits[:12]}{first}", 6)
    if digits[-2:] != f"{first}{second}":
        raise ValueError("Informe um CNPJ válido.")
    return digits


class CompanyOwnerRegistration(BaseModel):
    nome_empresa: str = Field(min_length=2, max_length=150)
    cnpj: str = Field(min_length=14, max_length=18)
    nome_completo: str = Field(min_length=2, max_length=100)
    cpf: str = Field(min_length=11, max_length=14)
    email: EmailStr = Field(max_length=70)
    telefone: str = Field(min_length=8, max_length=20)
    senha: str = Field(min_length=8, max_length=128)

    @field_validator("cnpj")
    @classmethod
    def normalize_cnpj(cls, value: str) -> str:
        return _validate_cnpj_digits(_digits_only(value))

    @field_validator("cpf")
    @classmethod
    def normalize_cpf(cls, value: str) -> str:
        return _validate_cpf_digits(_digits_only(value))

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: EmailStr) -> str:
        return str(value).strip().lower()


class LoginRequest(BaseModel):
    email: EmailStr = Field(max_length=70)
    senha: str = Field(min_length=1, max_length=128)
    manter_conectado: bool = False

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: EmailStr) -> str:
        return str(value).strip().lower()


class LoginDesafioResponse(BaseModel):
    etapa: str = "codigo"
    pre_auth_token: str
    expira_em_minutos: int
    debug_codigo: str | None = None


class LoginVerificacaoRequest(BaseModel):
    pre_auth_token: str = Field(min_length=1)
    codigo: str = Field(min_length=6, max_length=6, pattern=r"^\d{6}$")


class LoginReenvioRequest(BaseModel):
    pre_auth_token: str = Field(min_length=1)


class ResetSenhaSolicitacao(BaseModel):
    email: EmailStr = Field(max_length=70)

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: EmailStr) -> str:
        return str(value).strip().lower()


class ResetSenhaConfirmacao(BaseModel):
    email: EmailStr = Field(max_length=70)
    codigo: str = Field(min_length=6, max_length=6, pattern=r"^\d{6}$")
    nova_senha: str = Field(min_length=8, max_length=128)

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: EmailStr) -> str:
        return str(value).strip().lower()


class ResetSenhaDesafioResponse(BaseModel):
    etapa: str = "reset_codigo"
    expira_em_minutos: int
    debug_codigo: str | None = None


class AuthUserResponse(BaseModel):
    id: int
    nome_completo: str
    email: EmailStr
    empresa_id: int
    perfil: str
    foto_perfil: str | None = None

    model_config = {"from_attributes": True}


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: AuthUserResponse


class ProfileUpdateRequest(BaseModel):
    nome_completo: str | None = Field(default=None, min_length=2, max_length=100)
    senha_atual: str | None = Field(default=None, max_length=128)
    nova_senha: str | None = Field(default=None, min_length=8, max_length=128)
    foto_perfil: str | None = Field(default=None, max_length=255)

    @field_validator("nome_completo")
    @classmethod
    def normalize_name(cls, value: str | None) -> str | None:
        if value is None:
            return None
        normalized = " ".join(value.split())
        if len(normalized) < 2:
            raise ValueError("Informe seu nome completo.")
        return normalized

    @model_validator(mode="after")
    def validate_password_change(self) -> "ProfileUpdateRequest":
        if self.nova_senha is not None and not self.senha_atual:
            raise ValueError("Informe a senha atual para alterar a senha.")
        return self


class ProfilePhotoResponse(BaseModel):
    foto_perfil: str
