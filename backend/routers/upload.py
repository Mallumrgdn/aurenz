import os, uuid
from fastapi import APIRouter, UploadFile, File, Form, Depends, HTTPException
from typing import List
from services.auth_service import usuario_atual
from services.pdf_reader import extrair_transacoes_pdf
from services.classificador import analisar_com_gemini
from models.database import get_supabase as get_db
import json

router = APIRouter()

@router.post("/upload/extrato")
async def upload_extrato(
    files: List[UploadFile] = File(...),
    nome_cliente: str = Form(...),
    cpf_cliente: str = Form(...),
    usuario=Depends(usuario_atual),
    db=Depends(get_db),
):
    textos_completos = []
    file_keys = []

    for file in files:
        if not file.filename.endswith(".pdf"):
            raise HTTPException(400, f"{file.filename} não é um PDF.")

        conteudo = await file.read()
        file_key = f"{usuario['id']}/{uuid.uuid4()}/{file.filename}"

        try:
            db.storage.from_("extratos").upload(file_key, conteudo, {"content-type": "application/pdf"})
            file_keys.append(file_key)
        except Exception as e:
            raise HTTPException(500, f"Erro ao salvar {file.filename}: {e}")

        banco, transacoes = extrair_transacoes_pdf(conteudo)
        banco_det, trans = extrair_transacoes_pdf(conteudo)
        texto_ext = "\n".join([f"{t["data"]} {t["descricao"]} {t["valor"]}" for t in trans])
        textos_completos.append(f"=== EXTRATO: {file.filename} ===\n{texto_ext}")

    texto_unificado = "\n\n".join(textos_completos)
    resultado = analisar_com_gemini(texto_unificado, nome_cliente, cpf_cliente)

    if "erro" in resultado:
        raise HTTPException(500, f"Erro na análise IA: {resultado['erro']}")

    analise_data = {
        "user_id": usuario["id"],
        "file_key": ",".join(file_keys),
        "nome_cliente": nome_cliente,
        "cpf_cliente": cpf_cliente,
        "banco_detectado": resultado.get("banco", "Múltiplos bancos"),
        "periodo": f"{resultado.get('periodo_inicio','')} a {resultado.get('periodo_fim','')}",
        "total_transacoes": len(resultado.get("transacoes", [])),
        "resultado_json": json.dumps(resultado, ensure_ascii=False),
        "media_renda_3m": float(resultado.get("media_renda_3m", 0)),
        "renda_considerada": float(resultado.get("renda_considerada", 0)),
        "score_risco": int(resultado.get("score_risco", 0)),
        "nivel_risco": resultado.get("nivel_risco", "Médio"),
        "status": "concluida",
    }

    res = db.table("analises").insert(analise_data).execute()
    analise_id = res.data[0]["id"]

    return {"analise_id": analise_id, "resultado": resultado}
