"""
Motor de Análise de Crédito — Império Consultoria Habitacional
Lógica pura Python, sem IA externa.

Funcionalidades:
- Classificação de transações (válido / parcial / excluído)
- Cálculo de renda mensal e média 3 meses
- Identificação de comprometimento de renda
- Score de risco de crédito (0-100)
"""

import os, json, re
from datetime import datetime, date
from collections import defaultdict
from typing import List, Dict, Tuple
from groq import Groq

# ── Groq (mantido para compatibilidade com analisar_com_gemini) ───────
client = Groq(api_key=os.getenv("GROQ_API_KEY", ""))


# ══════════════════════════════════════════════════════════════════════
# CONSTANTES DE CLASSIFICAÇÃO
# ══════════════════════════════════════════════════════════════════════

# Palavras que indicam renda VÁLIDA
KEYWORDS_VALIDO = [
    "salário", "salario", "vencimento", "remuneração", "remuneracao",
    "pagamento", "freelance", "honorários", "honorarios", "pro labore",
    "prolabore", "comissão", "comissao", "aluguel recebido",
    "pix recebido", "ted recebida", "doc recebido",
    "transferência recebida", "transferencia recebida",
    "depósito", "deposito", "férias", "ferias", "13 salário", "13 salario",
    "rescisão", "rescisao", "indenização", "indenizacao",
    "rendimento", "dividendo", "lucro", "benefício", "beneficio",
    "aposentadoria", "pensão", "pensao", "bolsa", "auxílio", "auxilio",
]

# Palavras que indicam crédito EXCLUÍDO (não conta como renda)
KEYWORDS_EXCLUIDO = [
    "estorno", "devolução", "devolucao", "reembolso", "cashback",
    "empréstimo", "emprestimo", "financiamento recebido",
    "resgate", "saque", "crédito rotativo", "limite",
    "antecipação", "antecipacao", "portabilidade",
    "transferência entre contas", "transferencia entre contas",
    "ted própria", "ted propria", "pix próprio", "pix proprio",
    "tarifa", "anuidade", "juros recebidos",
]

# Palavras de comprometimento (débitos fixos / dívidas)
KEYWORDS_DIVIDA = [
    "parcela", "prestação", "prestacao", "financiamento",
    "cartão", "cartao", "fatura", "empréstimo", "emprestimo",
    "crediário", "crediario", "consignado", "débito automático",
    "debito automatico", "cheque especial",
]


# ══════════════════════════════════════════════════════════════════════
# CLASSIFICAÇÃO DE TRANSAÇÃO
# ══════════════════════════════════════════════════════════════════════

def _sobrenome(nome: str) -> str:
    """Extrai o último sobrenome do nome."""
    partes = nome.strip().split()
    return partes[-1].lower() if partes else ""


def classificar_transacao(
    transacao: dict,
    nome_cliente: str,
    cpf_cliente: str,
) -> dict:
    """
    Classifica uma transação como:
    - 'valido'   → conta 100% como renda
    - 'parcial'  → conta 50% (mesmo sobrenome, possível transferência entre familiares)
    - 'excluido' → não conta (estorno, devolução, empréstimo, etc.)
    """
    desc = (transacao.get("descricao") or "").lower()
    tipo = (transacao.get("tipo") or "").upper()  # C = crédito, D = débito
    valor = float(transacao.get("valor") or 0)
    cpf_trans = (transacao.get("cpf_cnpj") or "").replace(".", "").replace("-", "")
    cpf_cli = re.sub(r"[^\d]", "", cpf_cliente or "")
    sobrenome = _sobrenome(nome_cliente)

    # Só classifica créditos
    if tipo != "C":
        return {**transacao, "status": "debito", "valor_considerado": 0.0}

    # 1. Mesmo CPF do cliente → excluído (transferência para si mesmo)
    if cpf_cli and cpf_trans and cpf_trans == cpf_cli:
        return {**transacao, "status": "excluido", "valor_considerado": 0.0}

    # 2. Palavras de exclusão
    if any(k in desc for k in KEYWORDS_EXCLUIDO):
        return {**transacao, "status": "excluido", "valor_considerado": 0.0}

    # 3. Mesmo sobrenome na descrição → parcial (50%)
    if sobrenome and len(sobrenome) > 3 and sobrenome in desc:
        return {**transacao, "status": "parcial", "valor_considerado": round(valor * 0.5, 2)}

    # 4. Palavras de renda válida
    if any(k in desc for k in KEYWORDS_VALIDO):
        return {**transacao, "status": "valido", "valor_considerado": valor}

    # 5. Default: crédito sem classificação clara → válido
    return {**transacao, "status": "valido", "valor_considerado": valor}


# ══════════════════════════════════════════════════════════════════════
# RESUMO MENSAL
# ══════════════════════════════════════════════════════════════════════

def calcular_resumo_mensal(transacoes_classificadas: list) -> Dict[str, dict]:
    """Agrupa transações por mês e calcula totais."""
    resumo: Dict[str, dict] = defaultdict(lambda: {
        "creditos_validos": 0.0,
        "creditos_parciais": 0.0,
        "creditos_excluidos": 0.0,
        "total_debitos": 0.0,
        "total_dividas": 0.0,
        "renda_liquida": 0.0,
    })

    for t in transacoes_classificadas:
        data_str = t.get("data") or ""
        try:
            mes = data_str[:7]  # "YYYY-MM"
        except Exception:
            continue

        status = t.get("status", "")
        valor = float(t.get("valor") or 0)
        valor_cons = float(t.get("valor_considerado") or 0)
        desc = (t.get("descricao") or "").lower()

        if status == "valido":
            resumo[mes]["creditos_validos"] += valor_cons
        elif status == "parcial":
            resumo[mes]["creditos_parciais"] += valor_cons
        elif status == "excluido":
            resumo[mes]["creditos_excluidos"] += valor
        elif status == "debito":
            resumo[mes]["total_debitos"] += valor
            if any(k in desc for k in KEYWORDS_DIVIDA):
                resumo[mes]["total_dividas"] += valor

    # Calcula renda líquida por mês
    for mes in resumo:
        r = resumo[mes]
        r["renda_liquida"] = round(
            r["creditos_validos"] + r["creditos_parciais"], 2
        )
        # Arredonda tudo
        for k in r:
            r[k] = round(r[k], 2)

    return dict(sorted(resumo.items()))


# ══════════════════════════════════════════════════════════════════════
# RENDA MÉDIA 3 MESES
# ══════════════════════════════════════════════════════════════════════

def calcular_media_renda(resumo_mensal: dict) -> Tuple[float, float]:
    """
    Retorna (media_renda_3m, renda_considerada).
    Usa os 3 meses mais recentes com dados.
    """
    meses = sorted(resumo_mensal.keys(), reverse=True)
    ultimos_3 = meses[:3]

    if not ultimos_3:
        return 0.0, 0.0

    rendas = [resumo_mensal[m]["renda_liquida"] for m in ultimos_3]
    media = round(sum(rendas) / len(rendas), 2)

    # Renda considerada = menor dos 3 meses (critério conservador de crédito)
    renda_considerada = round(min(rendas), 2)

    return media, renda_considerada


# ══════════════════════════════════════════════════════════════════════
# SCORE DE RISCO (0 a 100 — quanto maior, mais arriscado)
# ══════════════════════════════════════════════════════════════════════

def calcular_score_risco(
    resumo_mensal: dict,
    media_renda: float,
    renda_considerada: float,
    transacoes: list,
) -> Tuple[int, str, list]:
    """
    Retorna (score_risco, nivel_risco, observacoes).

    Score base 0. Penalidades somam pontos (pior = mais alto).
    - 0-25   → Baixo
    - 26-50  → Médio
    - 51-75  → Alto
    - 76-100 → Muito Alto
    """
    score = 0
    obs = []
    meses = sorted(resumo_mensal.keys(), reverse=True)
    ultimos_3 = meses[:3]

    # ── 1. Comprometimento de renda ────────────────────────────────
    if media_renda > 0:
        total_dividas_mes = []
        for m in ultimos_3:
            total_dividas_mes.append(resumo_mensal[m].get("total_dividas", 0))

        media_dividas = sum(total_dividas_mes) / len(total_dividas_mes) if total_dividas_mes else 0
        comprometimento = (media_dividas / media_renda) * 100 if media_renda > 0 else 0

        if comprometimento > 70:
            score += 35
            obs.append(f"Comprometimento de renda muito alto: {comprometimento:.1f}% da renda em dívidas")
        elif comprometimento > 50:
            score += 25
            obs.append(f"Comprometimento de renda alto: {comprometimento:.1f}% da renda em dívidas")
        elif comprometimento > 30:
            score += 15
            obs.append(f"Comprometimento de renda moderado: {comprometimento:.1f}% da renda em dívidas")
        else:
            obs.append(f"Comprometimento de renda saudável: {comprometimento:.1f}%")

    # ── 2. Variação de renda entre meses ──────────────────────────
    if len(ultimos_3) >= 2:
        rendas = [resumo_mensal[m]["renda_liquida"] for m in ultimos_3]
        variacao = (max(rendas) - min(rendas)) / max(rendas) * 100 if max(rendas) > 0 else 0
        if variacao > 50:
            score += 20
            obs.append(f"Renda muito irregular entre meses (variação de {variacao:.1f}%)")
        elif variacao > 30:
            score += 10
            obs.append(f"Renda com alguma variação ({variacao:.1f}%)")

    # ── 3. Meses com renda abaixo de 50% da média ─────────────────
    if media_renda > 0 and len(ultimos_3) >= 3:
        meses_fraco = sum(1 for m in ultimos_3 if resumo_mensal[m]["renda_liquida"] < media_renda * 0.5)
        if meses_fraco >= 2:
            score += 20
            obs.append(f"{meses_fraco} dos últimos 3 meses com renda muito abaixo da média")

    # ── 4. Proporção de créditos excluídos ────────────────────────
    total_cred = sum(
        resumo_mensal[m]["creditos_validos"] +
        resumo_mensal[m]["creditos_parciais"] +
        resumo_mensal[m]["creditos_excluidos"]
        for m in ultimos_3
    )
    total_excl = sum(resumo_mensal[m]["creditos_excluidos"] for m in ultimos_3)
    if total_cred > 0:
        pct_excl = (total_excl / total_cred) * 100
        if pct_excl > 40:
            score += 15
            obs.append(f"Alto volume de créditos excluídos ({pct_excl:.1f}% dos créditos são estornos/devoluções)")

    # ── 5. Renda baixa absoluta ────────────────────────────────────
    if renda_considerada < 1500:
        score += 10
        obs.append("Renda considerada abaixo de R$ 1.500,00")
    elif renda_considerada < 3000:
        score += 5

    # ── 6. Menos de 3 meses de histórico ──────────────────────────
    if len(meses) < 3:
        score += 10
        obs.append(f"Histórico curto: apenas {len(meses)} mês(es) de extrato disponível")

    score = min(score, 100)

    if score <= 25:
        nivel = "Baixo"
    elif score <= 50:
        nivel = "Médio"
    elif score <= 75:
        nivel = "Alto"
    else:
        nivel = "Muito Alto"

    return score, nivel, obs


# ══════════════════════════════════════════════════════════════════════
# FUNÇÃO PRINCIPAL — classificar_transacoes
# ══════════════════════════════════════════════════════════════════════

def classificar_transacoes(
    transacoes: list,
    nome_cliente: str,
    cpf_cliente: str,
) -> dict:
    """
    Recebe lista de transações brutas do pdf_reader e retorna
    resultado completo da análise de crédito.
    """
    if not transacoes:
        return {
            "banco": "Não identificado",
            "periodo_inicio": None,
            "periodo_fim": None,
            "transacoes": [],
            "resumo_mensal": {},
            "media_renda_3m": 0.0,
            "renda_considerada": 0.0,
            "score_risco": 100,
            "nivel_risco": "Muito Alto",
            "observacoes": ["Nenhuma transação encontrada no extrato."],
        }

    # 1. Classificar cada transação
    classificadas = [
        classificar_transacao(t, nome_cliente, cpf_cliente)
        for t in transacoes
    ]

    # 2. Período do extrato
    datas = [t["data"] for t in classificadas if t.get("data")]
    periodo_inicio = min(datas) if datas else None
    periodo_fim = max(datas) if datas else None

    # 3. Resumo mensal
    resumo_mensal = calcular_resumo_mensal(classificadas)

    # 4. Renda média
    media_renda_3m, renda_considerada = calcular_media_renda(resumo_mensal)

    # 5. Score de risco
    score_risco, nivel_risco, observacoes = calcular_score_risco(
        resumo_mensal, media_renda_3m, renda_considerada, classificadas
    )

    return {
        "banco": "Identificado via extrato",
        "periodo_inicio": periodo_inicio,
        "periodo_fim": periodo_fim,
        "transacoes": classificadas,
        "resumo_mensal": resumo_mensal,
        "media_renda_3m": media_renda_3m,
        "renda_considerada": renda_considerada,
        "score_risco": score_risco,
        "nivel_risco": nivel_risco,
        "observacoes": observacoes,
    }


# ══════════════════════════════════════════════════════════════════════
# MANTIDO — analisar_com_gemini (via Groq)
# ══════════════════════════════════════════════════════════════════════

def analisar_com_gemini(texto_extrato: str, nome_cliente: str, cpf_cliente: str) -> dict:
    prompt = f"""Você é um especialista em análise de crédito bancário brasileiro.
Analise o extrato bancário abaixo e retorne SOMENTE um JSON válido, sem markdown, sem explicação.

CLIENTE: {nome_cliente}
CPF: {cpf_cliente}

REGRAS:
- "valido": créditos de renda legítima (salário, PIX de terceiros, TED, freelance, aluguel)
- "parcial": créditos com mesmo sobrenome do titular — considerar 50% do valor
- "excluido": mesmo CPF, estorno, devolução, empréstimo, cashback

EXTRATO:
{texto_extrato[:6000]}

Retorne EXATAMENTE este JSON:
{{
  "banco": "nome do banco",
  "periodo_inicio": "YYYY-MM-DD",
  "periodo_fim": "YYYY-MM-DD",
  "transacoes": [
    {{"data":"YYYY-MM-DD","descricao":"texto","valor":0.00,"tipo":"credito","status":"valido","valor_considerado":0.00}}
  ],
  "resumo_mensal": {{
    "2026-02": {{"creditos_validos":0.00,"creditos_parciais":0.00,"creditos_excluidos":0.00,"total_debitos":0.00,"renda_liquida":0.00}}
  }},
  "media_renda_3m": 0.00,
  "renda_considerada": 0.00,
  "score_risco": 0,
  "nivel_risco": "Baixo",
  "observacoes": ["observação"]
}}"""

    try:
        response = client.chat.completions.create(
            model="llama-3.3-70b-versatile",
            messages=[{"role": "user", "content": prompt}],
            temperature=0.1,
            max_tokens=4000,
        )
        raw = response.choices[0].message.content.strip()
        raw = re.sub(r"^```json\s*", "", raw)
        raw = re.sub(r"^```\s*", "", raw)
        raw = re.sub(r"```$", "", raw).strip()
        return json.loads(raw)
    except Exception as e:
        return {"erro": str(e)}
