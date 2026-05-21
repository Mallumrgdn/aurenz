# 🏛 Império Análise Bancária de Crédito

Sistema web full-stack para análise automatizada de extratos bancários e geração de relatórios de crédito profissionais.

Desenvolvido para corretores da **Império Consultoria Habitacional** — CRECI 9384 J.

## ✅ Funcionalidades

- Upload de extratos bancários em PDF
- Leitura automática de transações (pdfplumber)
- Classificação inteligente: Válido / Parcial / Excluído
- Cálculo de renda média e score de risco (0-100)
- Geração de relatório PDF A4 profissional
- Histórico completo de análises
- Autenticação JWT segura

## 🏦 Bancos suportados

Bradesco, Itaú, Caixa Econômica, Banco do Brasil, Nubank, Santander, Inter, Sicredi, BTG, C6 Bank e mais.

## 🛠 Stack

| Camada | Tecnologia | Deploy |
|--------|-----------|--------|
| Frontend | Next.js 14 + TypeScript + Tailwind | Vercel |
| Backend | Python 3.11 + FastAPI | Railway |
| Banco | PostgreSQL | Supabase |
| Storage | Supabase Storage | Supabase |
| Auth | JWT + bcrypt | — |

## 🚀 Como rodar localmente

### Backend
```bash
cd backend
cp .env.example .env
pip install -r requirements.txt
uvicorn main:app --reload
```

### Frontend
```bash
cp .env.local.example .env.local
npm install
npm run dev
```

## 📄 Licença

Uso exclusivo interno — Império Consultoria Habitacional.
