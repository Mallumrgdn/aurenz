"""
Serviço de leitura e parsing de extratos bancários brasileiros.
Suporta: Bradesco, Itaú, Caixa, Banco do Brasil, Nubank, Santander,
         Inter, Sicredi, Sicoob, BTG, C6 Bank, XP, PicPay, Mercado Pago
"""
import re
import pdfplumber
from io import BytesIO
from typing import List, Tuple, Optional
from datetime import datetime
from dateutil import parser as dateparser


# ── Detecção de banco ─────────────────────────────────────────────────

BANCOS_KEYWORDS = {
    "Bradesco": ["bradesco", "banco bradesco", "bdesco"],
    "Itaú": ["itaú", "itau", "banco itaú"],
    "Caixa Econômica": ["caixa econômica", "caixa economica", "cef"],
    "Banco do Brasil": ["banco do brasil", "b.b.", "bb "],
    "Nubank": ["nubank", "nu pagamentos"],
    "Santander": ["santander"],
    "Inter": ["banco inter", "inter "],
    "Sicredi": ["sicredi"],
    "Sicoob": ["sicoob"],
    "BTG Pactual": ["btg pactual", "btg"],
    "C6 Bank": ["c6 bank", "c6bank"],
    "XP": ["xp investimentos", "xp bank"],
    "PicPay": ["picpay"],
    "Mercado Pago": ["mercado pago"],
    "Original": ["banco original"],
    "Modal": ["banco modal"],
}


def detectar_banco(texto: str) -> str:
    txt = texto.lower()
    for banco, keywords in BANCOS_KEYWORDS.items():
        if any(k in txt for k in keywords):
            return banco
    return "Banco não identificado"


# ── Normalização de datas ─────────────────────────────────────────────

def normalizar_data(raw: str) -> Optional[str]:
    raw = raw.strip().replace("/", "-")
    formatos = ["%d-%m-%Y", "%d-%m-%y", "%Y-%m-%d", "%d %b %Y", "%d/%m/%Y", "%d/%m/%y"]
    for fmt in formatos:
        try:
            return datetime.strptime(raw, fmt).strftime("%Y-%m-%d")
        except ValueError:
            pass
    try:
        return dateparser.parse(raw, dayfirst=True).strftime("%Y-%m-%d")
    except Exception:
        return None


# ── Normalização de valores ───────────────────────────────────────────

def normalizar_valor(raw: str) -> float:
    raw = raw.strip()
    raw = re.sub(r"[R$\s]", "", raw)
    # Formato brasileiro: 1.234,56
    if re.search(r"\d{1,3}(\.\d{3})*,\d{2}$", raw):
        raw = raw.replace(".", "").replace(",", ".")
    # Formato internacional: 1,234.56
    elif re.search(r"\d{1,3}(,\d{3})*\.\d{2}$", raw):
        raw = raw.replace(",", "")
    else:
        raw = raw.replace(",", ".")
    try:
        return abs(float(raw))
    except ValueError:
        return 0.0


# ── CPF/CNPJ ─────────────────────────────────────────────────────────

def extrair_cpf_cnpj(texto: str) -> Optional[str]:
    cpf = re.search(r"\d{3}[\.\-]?\d{3}[\.\-]?\d{3}[\.\-]?\d{2}", texto)
    if cpf:
        return re.sub(r"[^\d]", "", cpf.group())
    cnpj = re.search(r"\d{2}[\.\-]?\d{3}[\.\-]?\d{3}[\.\-/]?\d{4}[\.\-]?\d{2}", texto)
    if cnpj:
        return re.sub(r"[^\d]", "", cnpj.group())
    return None


# ── Parsers por banco ─────────────────────────────────────────────────

def parse_generico(linhas: List[str]) -> List[dict]:
    """Parser universal — funciona para a maioria dos bancos."""
    transacoes = []

    # Padrão: DD/MM/YYYY ... valor C ou D
    pattern_linha = re.compile(
        r"(?P<data>\d{2}[\/\-]\d{2}[\/\-]\d{2,4})"
        r"(?P<desc>.{5,60}?)"
        r"(?P<valor>[\d\.]+,\d{2})"
        r"\s*(?P<tipo>[CD]?)$",
        re.IGNORECASE
    )

    for linha in linhas:
        linha = linha.strip()
        if not linha or len(linha) < 10:
            continue

        m = pattern_linha.search(linha)
        if m:
            tipo_raw = m.group("tipo").upper()
            # Inferir tipo por palavras-chave se não explícito
            if not tipo_raw:
                desc_lower = linha.lower()
                if any(w in desc_lower for w in ["pix recebido", "ted recebida", "doc recebido",
                                                   "crédito", "credito", "depósito", "deposito",
                                                   "transferência recebida", "salário", "salario"]):
                    tipo_raw = "C"
                else:
                    tipo_raw = "D"

            data_norm = normalizar_data(m.group("data"))
            if not data_norm:
                continue

            transacoes.append({
                "data": data_norm,
                "descricao": m.group("desc").strip(),
                "favorecido": None,
                "cpf_cnpj": extrair_cpf_cnpj(linha),
                "valor": normalizar_valor(m.group("valor")),
                "tipo": tipo_raw,
            })

    return transacoes


def parse_nubank(linhas: List[str]) -> List[dict]:
    """Parser específico para Nubank (extrato CSV exportado como PDF)."""
    transacoes = []
    pattern = re.compile(
        r"(\d{2}/\d{2}/\d{4})\s+"
        r"(.+?)\s+"
        r"([\d\.]+,\d{2})"
        r"\s*(entrada|saída)?",
        re.IGNORECASE
    )
    for linha in linhas:
        m = pattern.search(linha.strip())
        if m:
            tipo = "C" if (m.group(4) or "").lower() == "entrada" else "D"
            # Nubank também marca entradas com valor positivo sem sinal
            desc = m.group(2).strip()
            if any(w in desc.lower() for w in ["transferência recebida", "pix recebido",
                                                 "estorno", "cashback"]):
                tipo = "C"

            data_norm = normalizar_data(m.group(1))
            if data_norm:
                transacoes.append({
                    "data": data_norm,
                    "descricao": desc,
                    "favorecido": desc,
                    "cpf_cnpj": extrair_cpf_cnpj(linha),
                    "valor": normalizar_valor(m.group(3)),
                    "tipo": tipo,
                })
    return transacoes


def parse_itau(linhas: List[str]) -> List[dict]:
    """Parser Itaú — extrato com saldo."""
    transacoes = []
    # Itaú: data | descrição | débito | crédito | saldo
    pattern = re.compile(
        r"(\d{2}/\d{2})\s+(.{5,50}?)\s+"
        r"([\d\.]+,\d{2})?\s+"
        r"([\d\.]+,\d{2})?\s+"
        r"([\d\.]+,\d{2})?$"
    )
    ano_atual = datetime.now().year
    for linha in linhas:
        m = pattern.match(linha.strip())
        if m:
            data_raw = f"{m.group(1)}/{ano_atual}"
            data_norm = normalizar_data(data_raw)
            if not data_norm:
                continue
            debito = normalizar_valor(m.group(3)) if m.group(3) else 0.0
            credito = normalizar_valor(m.group(4)) if m.group(4) else 0.0
            if credito > 0:
                transacoes.append({
                    "data": data_norm, "descricao": m.group(2).strip(),
                    "favorecido": None, "cpf_cnpj": extrair_cpf_cnpj(linha),
                    "valor": credito, "tipo": "C",
                })
            elif debito > 0:
                transacoes.append({
                    "data": data_norm, "descricao": m.group(2).strip(),
                    "favorecido": None, "cpf_cnpj": extrair_cpf_cnpj(linha),
                    "valor": debito, "tipo": "D",
                })
    return transacoes


def parse_bb(linhas: List[str]) -> List[dict]:
    """Parser Banco do Brasil."""
    transacoes = []
    pattern = re.compile(
        r"(\d{2}/\d{2}/\d{4})\s+(\d+)?\s*(.{5,50}?)\s+"
        r"([+\-]?[\d\.]+,\d{2})"
    )
    for linha in linhas:
        m = pattern.search(linha.strip())
        if m:
            valor_raw = m.group(4)
            tipo = "C" if valor_raw.startswith("+") or normalizar_valor(valor_raw) > 0 else "D"
            desc = m.group(3).strip()
            if any(w in desc.lower() for w in ["crédito", "recebido", "pix cr", "depósito"]):
                tipo = "C"
            data_norm = normalizar_data(m.group(1))
            if data_norm:
                transacoes.append({
                    "data": data_norm, "descricao": desc,
                    "favorecido": None, "cpf_cnpj": extrair_cpf_cnpj(linha),
                    "valor": normalizar_valor(valor_raw), "tipo": tipo,
                })
    return transacoes


def parse_caixa(linhas: List[str]) -> List[dict]:
    """Parser Caixa Econômica Federal."""
    transacoes = []
    pattern = re.compile(
        r"(\d{2}/\d{2}/\d{4})\s+(.{5,60}?)\s+"
        r"([\d\.]+,\d{2})\s+(C|D)"
    )
    for linha in linhas:
        m = pattern.search(linha.strip())
        if m:
            data_norm = normalizar_data(m.group(1))
            if data_norm:
                transacoes.append({
                    "data": data_norm, "descricao": m.group(2).strip(),
                    "favorecido": None, "cpf_cnpj": extrair_cpf_cnpj(linha),
                    "valor": normalizar_valor(m.group(3)), "tipo": m.group(4).upper(),
                })
    return transacoes


PARSERS_POR_BANCO = {
    "Nubank": parse_nubank,
    "Itaú": parse_itau,
    "Banco do Brasil": parse_bb,
    "Caixa Econômica": parse_caixa,
}


# ── Entrada principal ─────────────────────────────────────────────────

def extrair_transacoes_pdf(pdf_bytes: bytes) -> Tuple[str, List[dict]]:
    """
    Abre o PDF, detecta o banco e extrai todas as transações.
    Retorna (banco_detectado, lista_de_transacoes_raw)
    """
    texto_total = ""
    todas_linhas: List[str] = []

    with pdfplumber.open(BytesIO(pdf_bytes)) as pdf:
        for page in pdf.pages:
            texto = page.extract_text(x_tolerance=3, y_tolerance=3) or ""
            texto_total += texto + "\n"
            todas_linhas.extend(texto.split("\n"))

    banco = detectar_banco(texto_total)

    # Escolhe o parser específico ou usa o genérico
    parser_fn = PARSERS_POR_BANCO.get(banco, parse_generico)
    transacoes = parser_fn(todas_linhas)

    # Fallback: se parser específico não encontrou nada, tenta genérico
    if not transacoes and banco in PARSERS_POR_BANCO:
        transacoes = parse_generico(todas_linhas)

    return banco, transacoes
