from datetime import datetime, timezone

from sqlalchemy import Boolean, Column, DateTime, ForeignKey, Integer, String
from sqlalchemy.orm import relationship

from app.core.database import Base


class CodigoLogin(Base):
    __tablename__ = "codigo_login"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    usuario_id = Column(Integer, ForeignKey("usuario.id"), nullable=False, index=True)
    codigo_hash = Column(String(255), nullable=False)
    expira_em = Column(DateTime, nullable=False)
    tentativas = Column(Integer, nullable=False, default=0)
    usado = Column(Boolean, nullable=False, default=False)
    finalidade = Column(String(20), nullable=False, default="login")
    criado_em = Column(DateTime, nullable=False, default=lambda: datetime.now(timezone.utc))

    usuario = relationship("Usuario")
