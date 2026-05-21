-- ============================================================
-- IMPÉRIO CONSULTORIA HABITACIONAL
-- Schema do banco de dados — Supabase PostgreSQL
-- Execute este arquivo inteiro no SQL Editor do Supabase
-- ============================================================

-- ── Extensões ─────────────────────────────────────────────────────────
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ── Tabela: users ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.users (
    id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    nome        TEXT NOT NULL,
    email       TEXT UNIQUE NOT NULL,
    senha_hash  TEXT NOT NULL,
    creci       TEXT,
    ativo       BOOLEAN DEFAULT TRUE,
    ultimo_acesso TIMESTAMPTZ,
    created_at  TIMESTAMPTZ DEFAULT NOW()
);

-- ── Tabela: analises ──────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.analises (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id             UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    file_key            TEXT NOT NULL,
    nome_cliente        TEXT,
    cpf_cliente         TEXT,
    banco_detectado     TEXT,
    total_transacoes    INTEGER DEFAULT 0,
    periodo             TEXT,
    resultado_json      TEXT,          -- AnaliseResultado serializado
    media_renda_3m      NUMERIC(12,2) DEFAULT 0,
    renda_considerada   NUMERIC(12,2) DEFAULT 0,
    nivel_risco         TEXT,
    score_risco         INTEGER,
    relatorio_id        UUID,
    status              TEXT DEFAULT 'aguardando_dados',
    created_at          TIMESTAMPTZ DEFAULT NOW(),
    updated_at          TIMESTAMPTZ DEFAULT NOW()
);

-- ── Tabela: relatorios ────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.relatorios (
    id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    analise_id  UUID NOT NULL REFERENCES public.analises(id) ON DELETE CASCADE,
    user_id     UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    file_key    TEXT NOT NULL,
    url_download TEXT,
    created_at  TIMESTAMPTZ DEFAULT NOW()
);

-- ── Índices ───────────────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_analises_user_id   ON public.analises(user_id);
CREATE INDEX IF NOT EXISTS idx_analises_created   ON public.analises(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_relatorios_analise ON public.relatorios(analise_id);

-- ── RLS (Row Level Security) ──────────────────────────────────────────
-- Desabilitar RLS pois o backend usa service_role key (acesso total)
ALTER TABLE public.users     DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.analises  DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.relatorios DISABLE ROW LEVEL SECURITY;

-- ── Storage Buckets ───────────────────────────────────────────────────
-- Execute manualmente no painel Supabase > Storage:
-- 1. Criar bucket "extratos"   (privado)
-- 2. Criar bucket "relatorios" (privado)
-- 3. Criar bucket "assets"     (público) → subir logo_imperio.jpg

SELECT 'Schema criado com sucesso! ✓' AS status;
