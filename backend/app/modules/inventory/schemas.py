from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, Field


class MovementCreate(BaseModel):
    item_id: int
    tipo: Literal["ENTRADA", "SAIDA"]
    quantidade: int = Field(gt=0)


class MovementResponse(BaseModel):
    id: int
    item_id: int
    usuario_id: int
    tipo: Literal["ENTRADA", "SAIDA"]
    quantidade: int
    data_hora: datetime

    model_config = {"from_attributes": True}


class MovementListResponse(BaseModel):
    id: int
    item_id: int
    item_nome: str | None
    usuario_id: int
    usuario_nome: str | None
    tipo: Literal["ENTRADA", "SAIDA"]
    quantidade: int
    data_hora: datetime


class TeamActivityNotification(BaseModel):
    id: int
    item: str
    usuario: str | None
    tipo: Literal["ENTRADA", "SAIDA"]
    quantidade: int
    data_hora: datetime


class ImageUploadResponse(BaseModel):
    imagem_item: str


class LowStockItem(BaseModel):
    id: int
    nome: str
    quantidade: int
    limite_minimo: int


class RecentMovement(BaseModel):
    id: int
    item: str
    usuario: str | None
    tipo: Literal["ENTRADA", "SAIDA"]
    quantidade: int
    data_hora: datetime


class DailyMovementTotals(BaseModel):
    data: str
    entradas: int
    saidas: int


class DashboardSummaryResponse(BaseModel):
    total_itens: int
    periodo_dias: int
    entradas_periodo: int
    saidas_periodo: int
    entradas_7_dias: int
    saidas_7_dias: int
    itens_estoque_baixo: int
    estoque_baixo: list[LowStockItem]
    movimentacoes_recentes: list[RecentMovement]
    serie_movimentacoes: list[DailyMovementTotals]


class CategoryMovementTotal(BaseModel):
    categoria: str
    entradas: int
    saidas: int


class ReportSummaryResponse(BaseModel):
    data_inicio: date
    data_fim: date
    periodo_dias: int
    entradas: int
    saidas: int
    saldo: int
    movimentacoes_total: int
    itens_movimentados: int
    movimentacoes_por_categoria: list[CategoryMovementTotal]
    valor_estoque_custo: float
    valor_estoque_venda: float
    itens_estoque_baixo: int
    estoque_baixo: list[LowStockItem]
