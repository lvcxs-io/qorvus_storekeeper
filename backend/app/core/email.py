import json
import logging
import urllib.request

from app.core.config import settings
from app.modules.auth.email_templates import codigo_login_html, codigo_reset_html

logger = logging.getLogger(__name__)

MENSAGEM_EMAIL_AUSENTE = (
    "E-mail não configurado: defina BREVO_API_KEY e BREVO_FROM_EMAIL no .env."
)


def brevo_configurado() -> bool:
    return bool(settings.BREVO_API_KEY and settings.BREVO_FROM_EMAIL)


def enviar_codigo_login(destinatario: str, codigo: str, nome: str) -> str | None:
    """Envia o código e retorna o código em debug quando não há provedor."""
    assunto = "Seu código de acesso — Qorvus"
    texto = (
        f"Olá {nome},\n\n"
        f"Seu código de verificação é: {codigo}\n\n"
        f"Ele expira em {settings.LOGIN_CODE_EXPIRE_MINUTES} minutos. "
        "Se você não tentou entrar, ignore esta mensagem.\n"
    )
    html = codigo_login_html(nome, codigo, settings.LOGIN_CODE_EXPIRE_MINUTES)
    return _enviar_codigo_generico(destinatario, assunto, texto, html, codigo)


def enviar_codigo_reset_senha(destinatario: str, codigo: str, nome: str) -> str | None:
    """Envia o código de redefinição de senha."""
    assunto = "Redefinir senha — Qorvus"
    texto = (
        f"Olá {nome},\n\n"
        f"Seu código para redefinir a senha é: {codigo}\n\n"
        f"Ele expira em {settings.LOGIN_CODE_EXPIRE_MINUTES} minutos. "
        "Se você não pediu isso, ignore esta mensagem.\n"
    )
    html = codigo_reset_html(nome, codigo, settings.LOGIN_CODE_EXPIRE_MINUTES)
    return _enviar_codigo_generico(destinatario, assunto, texto, html, codigo)


def _enviar_codigo_generico(
    destinatario: str, assunto: str, texto: str, html: str, codigo: str
) -> str | None:
    if not brevo_configurado():
        logger.warning(MENSAGEM_EMAIL_AUSENTE)
        if settings.LOGIN_CODE_DEBUG_EXPOR:
            return codigo
        raise RuntimeError(MENSAGEM_EMAIL_AUSENTE)

    try:
        _enviar_via_brevo(destinatario, assunto, texto, html)
    except Exception as erro:
        logger.error("Falha ao enviar código de login: %s", erro)
        if settings.LOGIN_CODE_DEBUG_EXPOR:
            return codigo
        raise RuntimeError(MENSAGEM_EMAIL_AUSENTE) from erro
    return None


def _enviar_via_brevo(destinatario: str, assunto: str, texto: str, html: str) -> None:
    payload = {
        "sender": {"name": settings.BREVO_FROM_NAME, "email": settings.BREVO_FROM_EMAIL},
        "to": [{"email": destinatario}],
        "subject": assunto,
        "textContent": texto,
        "htmlContent": html,
    }
    req = urllib.request.Request(
        "https://api.brevo.com/v3/smtp/email",
        data=json.dumps(payload).encode(),
        headers={
            "api-key": settings.BREVO_API_KEY.get_secret_value(),
            "Content-Type": "application/json",
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=20) as resposta:
        if resposta.status not in (200, 201, 202):
            raise RuntimeError(f"Brevo respondeu {resposta.status}")
