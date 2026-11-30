"""Templates HTML dos e-mails do Qorvus (2FA + reset de senha)."""

PRETO = "#111111"
CINZA = "#686868"
FUNDO = "#f4f1ec"
BORDA = "#e5e0d8"


def _base_html(titulo: str, nome: str, codigo: str, validade_min: int, aviso: str) -> str:
    return f"""\
<!DOCTYPE html>
<html lang="pt-BR">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:{FUNDO};font-family:Arial,Helvetica,sans-serif;">
  <div style="max-width:520px;margin:0 auto;padding:32px 16px;">
    <div style="background:{PRETO};border-radius:16px 16px 0 0;padding:28px 32px;text-align:center;">
      <div style="color:#fff;font-size:24px;font-weight:bold;letter-spacing:6px;">QORVUS</div>
      <div style="color:#c9c2b8;font-size:13px;margin-top:4px;">{titulo}</div>
    </div>
    <div style="background:#ffffff;border:1px solid {BORDA};border-top:0;border-radius:0 0 16px 16px;padding:32px;">
      <p style="margin:0 0 8px;color:{PRETO};font-size:16px;">Ol&aacute; {nome},</p>
      <p style="margin:0 0 20px;color:{CINZA};font-size:14px;line-height:1.5;">Use o c&oacute;digo abaixo para continuar. Ele expira em {validade_min} minutos.</p>
      <div style="text-align:center;margin:8px 0 20px;">
        <span style="display:inline-block;background:{FUNDO};border:2px dashed {PRETO};border-radius:12px;
                     padding:14px 28px;font-size:32px;font-weight:bold;letter-spacing:8px;color:{PRETO};">{codigo}</span>
      </div>
      <p style="margin:0;color:{CINZA};font-size:12px;line-height:1.5;">{aviso}</p>
    </div>
    <p style="text-align:center;color:{CINZA};font-size:11px;margin:16px 0 0;">
      Qorvus &middot; Seu estoque, sob controle.
    </p>
  </div>
</body>
</html>"""


def codigo_login_html(nome: str, codigo: str, validade_min: int) -> str:
    return _base_html(
        "Verifica&ccedil;&atilde;o em duas etapas",
        nome,
        codigo,
        validade_min,
        "Se voc&ecirc; n&atilde;o tentou entrar, ignore esta mensagem e considere trocar sua senha.",
    )


def codigo_reset_html(nome: str, codigo: str, validade_min: int) -> str:
    return _base_html(
        "Redefinir senha",
        nome,
        codigo,
        validade_min,
        "Se voc&ecirc; n&atilde;o pediu a troca de senha, ignore esta mensagem.",
    )
