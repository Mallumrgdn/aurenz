from fastapi import APIRouter, HTTPException, Depends
from datetime import timedelta
from models.schemas import LoginRequest, TokenResponse, UserCreate
from models.database import get_supabase
from services.auth_service import (
    hash_senha, verificar_senha, criar_token, usuario_atual
)
from config import get_settings
import uuid

router = APIRouter(prefix="/auth", tags=["Autenticação"])


@router.post("/login", response_model=TokenResponse)
async def login(body: LoginRequest):
    db = get_supabase()
    res = db.table("usuarios").select("*").eq("email", body.email).execute()

    if not res.data:
        raise HTTPException(status_code=401, detail="E-mail ou senha incorretos")

    user = res.data[0]

    if not verificar_senha(body.senha, user["senha_hash"]):
        raise HTTPException(status_code=401, detail="E-mail ou senha incorretos")

    if not user.get("ativo", True):
        raise HTTPException(status_code=403, detail="Conta desativada. Contate o administrador.")

    s = get_settings()
    token = criar_token(
        {"sub": user["id"], "email": user["email"]},
        timedelta(minutes=s.jwt_expire_minutes),
    )

    # Atualizar último acesso
    db.table("usuarios").update({"ultimo_acesso": "now()"}).eq("id", user["id"]).execute()

    return TokenResponse(
        access_token=token,
        user_id=user["id"],
        nome=user["nome"],
        email=user["email"],
    )


@router.post("/register", response_model=TokenResponse)
async def register(body: UserCreate):
    db = get_supabase()

    # Checar e-mail duplicado
    existing = db.table("usuarios").select("id").eq("email", body.email).execute()
    if existing.data:
        raise HTTPException(status_code=409, detail="E-mail já cadastrado")

    user_id = str(uuid.uuid4())
    new_user = {
        "id": user_id,
        "nome": body.nome,
        "email": body.email,
        "senha_hash": hash_senha(body.senha),
        "creci": body.creci,
        "ativo": True,
    }
    db.table("usuarios").insert(new_user).execute()

    s = get_settings()
    token = criar_token(
        {"sub": user_id, "email": body.email},
        timedelta(minutes=s.jwt_expire_minutes),
    )
    return TokenResponse(
        access_token=token,
        user_id=user_id,
        nome=body.nome,
        email=body.email,
    )


@router.get("/me")
async def me(user=Depends(usuario_atual)):
    return {
        "id": user["id"],
        "nome": user["nome"],
        "email": user["email"],
        "creci": user.get("creci"),
    }


@router.post("/logout")
async def logout(user=Depends(usuario_atual)):
    # JWT é stateless; basta o cliente descartar o token.
    # Para invalidação real, adicione o token a uma blacklist no Redis/Supabase.
    return {"message": "Logout realizado com sucesso"}
