import re
from datetime import date

from pydantic import BaseModel, EmailStr, Field, field_validator


class EmployeeCreate(BaseModel):
    nome_completo: str = Field(min_length=2, max_length=100)
    cpf: str = Field(min_length=11, max_length=14)
    data_admissao: date
    email: EmailStr
    telefone: str = Field(min_length=8, max_length=20)
    senha: str = Field(min_length=8, max_length=128)

    @field_validator("cpf")
    @classmethod
    def normalize_cpf(cls, value: str) -> str:
        return _normalize_cpf(value)

    @field_validator("nome_completo")
    @classmethod
    def validate_full_name(cls, value: str) -> str:
        normalized = " ".join(value.split())
        if not re.fullmatch(r"[^\W\d_]+(?:[ '\u2019.-][^\W\d_]+)*", normalized, re.UNICODE):
            raise ValueError("Informe um nome válido.")
        return normalized

    @field_validator("telefone", mode="before")
    @classmethod
    def normalize_phone(cls, value: str) -> str:
        return _normalize_phone(value)

    @field_validator("data_admissao")
    @classmethod
    def validate_admission_date(cls, value: date) -> date:
        if value > date.today():
            raise ValueError("Data de admissão não pode ser futura.")
        return value

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: EmailStr) -> str:
        return str(value).strip().lower()


class EmployeeUpdate(BaseModel):
    nome_completo: str | None = Field(None, min_length=2, max_length=100)
    cpf: str | None = Field(None, min_length=11, max_length=14)
    data_admissao: date | None = None
    email: EmailStr | None = None
    telefone: str | None = Field(None, min_length=8, max_length=20)
    status_ativo: bool | None = None

    @field_validator("cpf")
    @classmethod
    def normalize_cpf(cls, value: str | None) -> str | None:
        if value is None:
            return None
        return _normalize_cpf(value)

    @field_validator("nome_completo")
    @classmethod
    def validate_full_name(cls, value: str | None) -> str | None:
        if value is None:
            return None
        normalized = " ".join(value.split())
        if not re.fullmatch(r"[^\W\d_]+(?:[ '\u2019.-][^\W\d_]+)*", normalized, re.UNICODE):
            raise ValueError("Informe um nome válido.")
        return normalized

    @field_validator("telefone", mode="before")
    @classmethod
    def normalize_phone(cls, value: str | None) -> str | None:
        if value is None:
            return None
        return _normalize_phone(value)

    @field_validator("data_admissao")
    @classmethod
    def validate_admission_date(cls, value: date | None) -> date | None:
        if value is not None and value > date.today():
            raise ValueError("Data de admissão não pode ser futura.")
        return value

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: EmailStr | None) -> str | None:
        return str(value).strip().lower() if value is not None else None


def _normalize_cpf(value: str) -> str:
    if not isinstance(value, str) or not re.fullmatch(r"(?:\d{11}|\d{3}\.\d{3}\.\d{3}-\d{2})", value):
        raise ValueError("CPF deve conter 11 dígitos.")
    digits = re.sub(r"\D", "", value)
    if len(digits) != 11 or len(set(digits)) == 1:
        raise ValueError("Informe um CPF válido.")

    first_digit = _calculate_cpf_digit(digits[:9], 10)
    second_digit = _calculate_cpf_digit(f"{digits[:9]}{first_digit}", 11)
    if digits[-2:] != f"{first_digit}{second_digit}":
        raise ValueError("Informe um CPF válido.")
    return digits


def _calculate_cpf_digit(digits: str, initial_weight: int) -> int:
    remainder = (
        sum(int(digit) * (initial_weight - index) for index, digit in enumerate(digits)) * 10
    ) % 11
    return 0 if remainder == 10 else remainder


def _normalize_phone(value: str) -> str:
    if not isinstance(value, str) or not re.fullmatch(r"\+?[\d\s().-]+", value):
        raise ValueError("Telefone deve conter apenas números e formatação válida.")
    digits = re.sub(r"\D", "", value)
    if len(digits) in (12, 13) and digits.startswith("55"):
        digits = digits[2:]
    if len(digits) not in (10, 11) or not _has_valid_brazilian_phone_prefix(digits):
        raise ValueError("Telefone deve conter DDD e 10 ou 11 dígitos.")
    return digits


def _has_valid_brazilian_phone_prefix(digits: str) -> bool:
    area_code = int(digits[:2])
    valid_area_code = (
        11 <= area_code <= 19
        or 21 <= area_code <= 24
        or area_code in (27, 28, 37, 38, 77, 79)
        or 31 <= area_code <= 35
        or 41 <= area_code <= 49
        or 51 <= area_code <= 55
        or 61 <= area_code <= 69
        or 71 <= area_code <= 75
        or 81 <= area_code <= 89
        or 91 <= area_code <= 99
    )
    local_number = digits[2:]
    valid_local_number = (
        len(digits) == 10 and local_number[0] in "2345"
    ) or (len(digits) == 11 and local_number[0] == "9")
    return valid_area_code and valid_local_number
