from pydantic import BaseModel, EmailStr
from typing import Optional, List
from datetime import datetime
from enum import Enum


class StatusCredito(str, Enum):
    VALIDO = "Válido"
    PARCIAL = "Parcial"
    EXCLUIDO = "Excluído"


class NivelRisco(str, Enum):
    BAIXO = "Baixo"
    MEDIO = "Médio"
    ALTO = "Alto"


# ── Auth ──────────────────────────────────────────────────────────────
class LoginRequest(BaseModel):
    email: EmailStr
    senha: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user_id: str
    nome: str
    email: str


class UserCreate(BaseModel):
    nome: str
    email: EmailStr
    senha: str
    creci: Optional[str] = None


# ── Transações ────────────────────────────────────────────────────────
class Transacao(BaseModel):
    data: str
    descricao: str
    favorecido: Optional[str] = None
    cpf_cnpj: Optional[str] = None
    valor: float
    tipo: str  # "C" crédito | "D" débito
    status: StatusCredito = StatusCredito.VALIDO
    valor_considerado: float = 0.0
    motivo_classificacao: Optional[str] = None


class ResumoMensal(BaseModel):
    mes: str  # "2024-01", "2024-02" etc.
    total_creditos: float
    total_debitos: float
    creditos_validos: float
    creditos_parciais: float
    creditos_excluidos: float
    renda_liquida: float


# ── Análise ───────────────────────────────────────────────────────────
class AnaliseRequest(BaseModel):
    analise_id: str
    nome_cliente: str
    cpf_cliente: str
    banco_detectado: Optional[str] = None


class AnaliseResultado(BaseModel):
    analise_id: str
    nome_cliente: str
    cpf_cliente: str
    banco_detectado: str
    periodo: str
    transacoes: List[Transacao]
    resumo_mensal: List[ResumoMensal]
    media_renda_3m: float
    renda_considerada: float
    nivel_risco: NivelRisco
    score_risco: int  # 0-100
    observacoes: List[str]
    created_at: datetime


# ── Relatório ─────────────────────────────────────────────────────────
class RelatorioMetadata(BaseModel):
    relatorio_id: str
    analise_id: str
    url_download: str
    created_at: datetime
