import type {
  AnaliseListItem,
  AnaliseResultado,
  AuthState,
  RelatorioResponse,
  UploadResponse,
  User,
} from "@/types";

const BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

// ── Token helpers ─────────────────────────────────────────────────────
export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("imperio_token");
}

export function setAuth(token: string, user: User) {
  localStorage.setItem("imperio_token", token);
  localStorage.setItem("imperio_user", JSON.stringify(user));
  // Salva também como cookie para o middleware de proteção de rotas
  document.cookie = `imperio_token=${token}; path=/; max-age=${60 * 60 * 8}; SameSite=Lax`;
}

export function clearAuth() {
  localStorage.removeItem("imperio_token");
  localStorage.removeItem("imperio_user");
  document.cookie = "imperio_token=; path=/; max-age=0";
}

export function getUser(): User | null {
  if (typeof window === "undefined") return null;
  const raw = localStorage.getItem("imperio_user");
  return raw ? JSON.parse(raw) : null;
}

// ── Fetch wrapper ─────────────────────────────────────────────────────
async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
  authenticated = true
): Promise<T> {
  const headers: Record<string, string> = {
    ...(options.body instanceof FormData
      ? {}
      : { "Content-Type": "application/json" }),
    ...(options.headers as Record<string, string>),
  };

  if (authenticated) {
    const token = getToken();
    if (!token) throw new Error("Não autenticado");
    headers["Authorization"] = `Bearer ${token}`;
  }

  const res = await fetch(`${BASE}${path}`, { ...options, headers });

  if (!res.ok) {
    let msg = `Erro ${res.status}`;
    try {
      const err = await res.json();
      msg = err.detail || err.message || msg;
    } catch {}
    throw new Error(msg);
  }

  const ct = res.headers.get("Content-Type") || "";
  if (ct.includes("application/pdf")) return res.blob() as unknown as T;
  return res.json();
}

// ── Auth ──────────────────────────────────────────────────────────────
export async function login(email: string, senha: string): Promise<AuthState> {
  const data = await apiFetch<{
    access_token: string;
    user_id: string;
    nome: string;
    email: string;
  }>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, senha }),
  }, false);

  const user: User = { id: data.user_id, nome: data.nome, email: data.email };
  setAuth(data.access_token, user);
  return { token: data.access_token, user };
}

export async function register(
  nome: string,
  email: string,
  senha: string,
  creci?: string
): Promise<AuthState> {
  const data = await apiFetch<{
    access_token: string;
    user_id: string;
    nome: string;
    email: string;
  }>("/api/auth/register", {
    method: "POST",
    body: JSON.stringify({ nome, email, senha, creci }),
  }, false);

  const user: User = { id: data.user_id, nome: data.nome, email: data.email, creci };
  setAuth(data.access_token, user);
  return { token: data.access_token, user };
}

// ── Upload ────────────────────────────────────────────────────────────
export async function uploadExtrato(file: File): Promise<UploadResponse> {
  const form = new FormData();
  form.append("file", file);
  return apiFetch<UploadResponse>("/api/upload/extrato", {
    method: "POST",
    body: form,
  });
}

// ── Análise ───────────────────────────────────────────────────────────
export async function executarAnalise(
  analise_id: string,
  nome_cliente: string,
  cpf_cliente: string
): Promise<AnaliseResultado> {
  return apiFetch<AnaliseResultado>(`/api/analise/${analise_id}`, {
    method: "POST",
    body: JSON.stringify({ analise_id, nome_cliente, cpf_cliente }),
  });
}

export async function buscarAnalise(analise_id: string): Promise<AnaliseResultado> {
  return apiFetch<AnaliseResultado>(`/api/analise/${analise_id}`);
}

export async function listarAnalises(): Promise<AnaliseListItem[]> {
  return apiFetch<AnaliseListItem[]>("/api/analise/");
}

export async function deletarAnalise(analise_id: string): Promise<void> {
  await apiFetch<void>(`/api/analise/${analise_id}`, { method: "DELETE" });
}

// ── Relatório ─────────────────────────────────────────────────────────
export async function gerarRelatorio(analise_id: string): Promise<RelatorioResponse> {
  return apiFetch<RelatorioResponse>(`/api/relatorio/${analise_id}/gerar`, {
    method: "POST",
  });
}

export async function downloadRelatorio(analise_id: string): Promise<Blob> {
  return apiFetch<Blob>(`/api/relatorio/${analise_id}/download`);
}
