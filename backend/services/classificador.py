import os, json, re
from groq import Groq

client = Groq(api_key=os.getenv("GROQ_API_KEY", ""))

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

def classificar_transacoes(transacoes: list, nome_cliente: str, cpf_cliente: str) -> dict:
    return {}
