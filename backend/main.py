from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
from config import get_settings
from routers import auth, upload, analise, relatorio


@asynccontextmanager
async def lifespan(app: FastAPI):
    print("🏛 Império Análise Bancária — API iniciada")
    yield
    print("API encerrada")


app = FastAPI(
    title="Império Consultoria Habitacional — API",
    description="Sistema de Análise Bancária de Crédito",
    version="1.0.0",
    lifespan=lifespan,
)

s = get_settings()

app.add_middleware(
    CORSMiddleware,
    allow_origins=s.allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router,      prefix="/api")
app.include_router(upload.router,    prefix="/api")
app.include_router(analise.router,   prefix="/api")
app.include_router(relatorio.router, prefix="/api")


@app.get("/")
def root():
    return {"status": "online", "app": s.app_name, "version": "1.0.0"}


@app.get("/health")
def health():
    return {"status": "healthy"}
