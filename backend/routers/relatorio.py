from fastapi import APIRouter, HTTPException, Depends
from fastapi.responses import StreamingResponse, JSONResponse
from models.database import get_supabase
from models.schemas import AnaliseResultado
from services.auth_service import usuario_atual
from services.relatorio_builder import gerar_pdf_relatorio
from io import BytesIO
import json
import uuid
from datetime import datetime

router = APIRouter(prefix="/relatorio", tags=["Relatório"])
BUCKET_RELATORIOS = "relatorios"
LOGO_KEY = "assets/logo_imperio.jpg"


def _carregar_logo(db) -> bytes | None:
    try:
        return db.storage.from_("assets").download(LOGO_KEY)
    except Exception:
        return None


@router.post("/{analise_id}/gerar")
async def gerar_relatorio(analise_id: str, user=Depends(usuario_atual)):
    db = get_supabase()

    # Buscar análise concluída
    res = db.table("analises").select("*").eq("id", analise_id).eq("user_id", user["id"]).execute()
    if not res.data:
        raise HTTPException(status_code=404, detail="Análise não encontrada")

    analise = res.data[0]
    if not analise.get("resultado_json"):
        raise HTTPException(status_code=400, detail="Execute a análise antes de gerar o relatório")

    resultado = AnaliseResultado(**json.loads(analise["resultado_json"]))
    logo_bytes = _carregar_logo(db)

    # Gerar PDF
    try:
        pdf_bytes = gerar_pdf_relatorio(resultado, logo_bytes)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Erro ao gerar PDF: {str(e)}")

    # Salvar no Supabase Storage
    relatorio_id = str(uuid.uuid4())
    file_key = f"{user['id']}/{relatorio_id}.pdf"

    try:
        db.storage.from_(BUCKET_RELATORIOS).upload(
            path=file_key,
            file=pdf_bytes,
            file_options={"content-type": "application/pdf"},
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Erro ao salvar relatório: {str(e)}")

    # URL pública com expiração de 24h
    url_res = db.storage.from_(BUCKET_RELATORIOS).create_signed_url(file_key, 86400)
    url_download = url_res.get("signedURL") or url_res.get("signed_url", "")

    # Registrar relatório
    db.table("relatorios").insert({
        "id": relatorio_id,
        "analise_id": analise_id,
        "user_id": user["id"],
        "file_key": file_key,
        "url_download": url_download,
        "created_at": datetime.utcnow().isoformat(),
    }).execute()

    # Atualizar analise com id do relatório
    db.table("analises").update({"relatorio_id": relatorio_id}).eq("id", analise_id).execute()

    return {
        "relatorio_id": relatorio_id,
        "url_download": url_download,
        "message": "Relatório gerado com sucesso",
    }


@router.get("/{analise_id}/download")
async def download_relatorio(analise_id: str, user=Depends(usuario_atual)):
    """Streaming do PDF diretamente (sem redirecionar para S3)."""
    db = get_supabase()

    res = db.table("analises").select("*, relatorios(file_key)").eq("id", analise_id).eq("user_id", user["id"]).execute()
    if not res.data:
        raise HTTPException(status_code=404, detail="Análise não encontrada")

    analise = res.data[0]
    relatorio_info = analise.get("relatorios")

    if not relatorio_info:
        raise HTTPException(status_code=404, detail="Relatório não gerado ainda")

    file_key = relatorio_info["file_key"] if isinstance(relatorio_info, dict) else relatorio_info[0]["file_key"]

    try:
        pdf_bytes = db.storage.from_(BUCKET_RELATORIOS).download(file_key)
    except Exception:
        raise HTTPException(status_code=404, detail="Arquivo do relatório não encontrado")

    nome_cliente = analise.get("nome_cliente", "cliente").replace(" ", "_")
    filename = f"relatorio_{nome_cliente}_{analise_id[:8]}.pdf"

    return StreamingResponse(
        BytesIO(pdf_bytes),
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
