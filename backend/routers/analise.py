from fastapi import APIRouter, HTTPException, Depends
from models.database import get_supabase
from models.schemas import AnaliseRequest, AnaliseResultado
from services.auth_service import usuario_atual
from services.pdf_reader import extrair_transacoes_pdf
from services.classificador import classificar_transacoes
import json

router = APIRouter(prefix="/analise", tags=["Análise"])
BUCKET = "extratos"


@router.post("/{analise_id}", response_model=AnaliseResultado)
async def executar_analise(
    analise_id: str,
    body: AnaliseRequest,
    user=Depends(usuario_atual),
):
    db = get_supabase()

    # Buscar registro da análise
    res = db.table("analises").select("*").eq("id", analise_id).eq("user_id", user["id"]).execute()
    if not res.data:
        raise HTTPException(status_code=404, detail="Análise não encontrada")

    analise_reg = res.data[0]

    # Baixar PDF do storage
    try:
        pdf_bytes = db.storage.from_(BUCKET).download(analise_reg["file_key"])
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Erro ao recuperar PDF: {str(e)}")

    # Re-extrair transações
    banco_detectado, transacoes_raw = extrair_transacoes_pdf(pdf_bytes)

    # Executar classificação
    resultado_dict = classificar_transacoes(
        transacoes=transacoes_raw,
        nome_cliente=body.nome_cliente,
        cpf_cliente=body.cpf_cliente,
    )
    resultado_dict["banco_detectado"] = banco_detectado
    resultado: AnaliseResultado = AnaliseResultado(**resultado_dict)

    # Salvar resultado no banco
    db.table("analises").update({
        "nome_cliente": body.nome_cliente,
        "cpf_cliente": body.cpf_cliente,
        "banco_detectado": banco_detectado,
        "resultado_json": resultado.model_dump_json(),
        "media_renda_3m": resultado.media_renda_3m,
        "renda_considerada": resultado.renda_considerada,
        "nivel_risco": resultado.nivel_risco.value,
        "score_risco": resultado.score_risco,
        "status": "concluida",
        "periodo": resultado.periodo,
    }).eq("id", analise_id).execute()

    return resultado


@router.get("/{analise_id}", response_model=AnaliseResultado)
async def buscar_analise(analise_id: str, user=Depends(usuario_atual)):
    db = get_supabase()
    res = db.table("analises").select("*").eq("id", analise_id).eq("user_id", user["id"]).execute()
    if not res.data:
        raise HTTPException(status_code=404, detail="Análise não encontrada")

    analise = res.data[0]
    if not analise.get("resultado_json"):
        raise HTTPException(status_code=400, detail="Análise ainda não concluída")

    return AnaliseResultado(**json.loads(analise["resultado_json"]))


@router.get("/")
async def listar_analises(user=Depends(usuario_atual)):
    db = get_supabase()
    res = (
        db.table("analises")
        .select("id, nome_cliente, cpf_cliente, banco_detectado, media_renda_3m, "
                "nivel_risco, score_risco, status, created_at, periodo")
        .eq("user_id", user["id"])
        .order("created_at", desc=True)
        .limit(50)
        .execute()
    )
    return res.data or []


@router.delete("/{analise_id}")
async def deletar_analise(analise_id: str, user=Depends(usuario_atual)):
    db = get_supabase()
    res = db.table("analises").select("*").eq("id", analise_id).eq("user_id", user["id"]).execute()
    if not res.data:
        raise HTTPException(status_code=404, detail="Análise não encontrada")

    # Deletar arquivo do storage
    file_key = res.data[0].get("file_key")
    if file_key:
        try:
            db.storage.from_("extratos").remove([file_key])
        except Exception:
            pass

    db.table("analises").delete().eq("id", analise_id).execute()
    return {"message": "Análise excluída com sucesso"}
