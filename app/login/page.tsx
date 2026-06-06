"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { login, register } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

// ── Types ──────────────────────────────────────────────────────────────────────
type Mode = "login" | "register";

interface FormState {
  nome: string;
  email: string;
  senha: string;
  confirmar: string;
  creci: string;
}

// ── Validation helpers (front-end only — server MUST re-validate) ──────────────
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function sanitize(value: string): string {
  // Strip leading/trailing whitespace; remove control characters
  return value.replace(/[\x00-\x1F\x7F]/g, "").trimStart();
}

function validateForm(mode: Mode, form: FormState): string | null {
  if (mode === "register") {
    const nome = form.nome.trim();
    if (!nome || nome.length < 2)   return "Informe seu nome completo.";
    if (nome.length > 100)          return "Nome muito longo.";
  }

  if (!EMAIL_RE.test(form.email))   return "Informe um e-mail válido.";
  if (form.email.length > 254)      return "E-mail muito longo.";

  if (form.senha.length < 8)        return "Senha deve ter ao menos 8 caracteres.";
  if (form.senha.length > 128)      return "Senha muito longa.";

  // Basic complexity: at least one letter and one number
  if (mode === "register") {
    if (!/[a-zA-Z]/.test(form.senha)) return "Senha deve conter ao menos uma letra.";
    if (!/[0-9]/.test(form.senha))    return "Senha deve conter ao menos um número.";
    if (form.senha !== form.confirmar) return "As senhas não coincidem.";

    if (form.creci.length > 20) return "CRECI inválido.";
  }

  return null;
}

// ── Field component ────────────────────────────────────────────────────────────
interface FieldProps {
  label: string;
  type: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  required?: boolean;
  maxLength?: number;
  autoComplete?: string;
}

function Field({ label, type, value, onChange, placeholder, required, maxLength, autoComplete }: FieldProps) {
  return (
    <div>
      <label style={{
        display: "block", color: "rgba(196,153,42,0.65)", fontSize: 11,
        fontWeight: 600, marginBottom: 7, letterSpacing: "0.1em", textTransform: "uppercase",
      }}>
        {label}
      </label>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(sanitize(e.target.value))}
        placeholder={placeholder}
        required={required}
        maxLength={maxLength}
        autoComplete={autoComplete}
        spellCheck={false}
        style={{
          width: "100%",
          background: "rgba(255,255,255,0.05)",
          border: "1px solid rgba(255,255,255,0.1)",
          borderRadius: 10, padding: "12px 15px",
          color: "#fff", fontSize: 14, outline: "none",
          transition: "border-color 0.2s, box-shadow 0.2s",
        }}
        onFocus={(e) => {
          e.target.style.borderColor = "rgba(196,153,42,0.6)";
          e.target.style.boxShadow = "0 0 0 3px rgba(196,153,42,0.08)";
        }}
        onBlur={(e) => {
          e.target.style.borderColor = "rgba(255,255,255,0.1)";
          e.target.style.boxShadow = "none";
        }}
      />
    </div>
  );
}

// ── Main page ──────────────────────────────────────────────────────────────────
export default function LoginPage() {
  const router   = useRouter();
  const { setAuth } = useAuth();

  const [mode,      setMode]      = useState<Mode>("login");
  const [loading,   setLoading]   = useState(false);
  const [error,     setError]     = useState("");
  const [showSenha, setShowSenha] = useState(false);
  const [mounted,   setMounted]   = useState(false);
  const [attempts,  setAttempts]  = useState(0); // simple client-side throttle
  const [form, setForm] = useState<FormState>({
    nome: "", email: "", senha: "", confirmar: "", creci: "",
  });

  useEffect(() => {
    const id = setTimeout(() => setMounted(true), 80);
    return () => clearTimeout(id);
  }, []);

  // Reset error + showSenha when switching modes
  useEffect(() => {
    setError("");
    setShowSenha(false);
    setForm({ nome: "", email: "", senha: "", confirmar: "", creci: "" });
  }, [mode]);

  const update = useCallback((key: keyof FormState, value: string) => {
    setForm((f) => ({ ...f, [key]: sanitize(value) }));
    setError("");
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    // Simple client-side rate-limit feedback (real throttle lives on the server)
    if (attempts >= 5) {
      setError("Muitas tentativas. Aguarde um momento.");
      return;
    }

    const validationError = validateForm(mode, form);
    if (validationError) {
      setError(validationError);
      return;
    }

    setLoading(true);
    setError("");

    try {
      if (mode === "login") {
        const { token, user } = await login(form.email.trim().toLowerCase(), form.senha);
        if (token && user) {
          setAttempts(0);
          setAuth(token, user);
          router.replace("/dashboard");
        } else {
          setAttempts((a) => a + 1);
          setError("Credenciais inválidas.");
        }
      } else {
        const { token, user } = await register(
          form.nome.trim(),
          form.email.trim().toLowerCase(),
          form.senha,
          form.creci.trim(),
        );
        if (token && user) {
          setAuth(token, user);
          router.replace("/dashboard");
        } else {
          setError("Não foi possível criar a conta. Tente novamente.");
        }
      }
    } catch (err: unknown) {
      setAttempts((a) => a + 1);
      // Never expose internal error details to the UI
      const msg = err instanceof Error ? err.message : "";
      const safe =
        msg.includes("já cadastrado") || msg.includes("inválid") || msg.includes("não encontrado")
          ? msg
          : "Erro ao conectar com o servidor. Tente novamente.";
      setError(safe);
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <style>{`
        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
        body { background: #05080D; overflow-y: auto; }
        button { cursor: pointer; }
        input::placeholder { color: rgba(255,255,255,0.2) !important; }
        input { caret-color: #C4992A; }
        @keyframes fadeUp {
          from { opacity: 0; transform: translateY(16px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        @keyframes spin { to { transform: rotate(360deg); } }
        .tab-btn { transition: all 0.2s ease; }
        .tab-btn:hover { filter: brightness(1.12); }
        .submit-btn { transition: all 0.2s ease; }
        .submit-btn:hover:not(:disabled) {
          filter: brightness(1.1);
          transform: translateY(-2px);
          box-shadow: 0 10px 36px rgba(196,153,42,0.5) !important;
        }
        @media (max-width: 860px) {
          .left-text  { display: none !important; }
          .right-panel { width: 100% !important; }
        }
      `}</style>

      <div style={{
        minHeight: "100vh", width: "100vw",
        display: "flex", position: "relative", overflow: "hidden",
        fontFamily: "'Inter', -apple-system, sans-serif",
      }}>

        {/* ── Foto de fundo estática ── */}
        <div aria-hidden="true" style={{
          position: "fixed", inset: 0, zIndex: 0,
          backgroundImage: "url('/logo Aurenz.png')",
          backgroundSize: "cover",
          backgroundPosition: "center center",
          backgroundRepeat: "no-repeat",
        }} />

        {/* Véu escuro */}
        <div aria-hidden="true" style={{
          position: "fixed", inset: 0, zIndex: 1,
          background: "rgba(4,6,11,0.52)",
        }} />

        {/* ── Esquerda: branding ── */}
        <div
          className="left-text"
          style={{
            flex: 1, minWidth: 0,
            position: "relative", zIndex: 2,
            display: "flex", flexDirection: "column",
            justifyContent: "flex-end",
            padding: "0 80px 64px 64px",
            opacity: mounted ? 1 : 0,
            animation: mounted ? "fadeUp 0.9s ease 0.1s forwards" : "none",
          }}
        >
          <h1 style={{
            fontSize: 64, fontWeight: 900,
            letterSpacing: "-0.06em", lineHeight: 1,
            margin: "0 0 10px",
            color: "#D4A832",
            textShadow: "0 2px 24px rgba(196,153,42,0.5)",
          }}>
            Auren&apos;z
          </h1>

          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 14 }}>
            <div aria-hidden="true" style={{ height: 1, width: 30, background: "linear-gradient(90deg, transparent, rgba(196,153,42,0.7))" }} />
            <span style={{
              color: "rgba(220,175,65,0.9)", fontSize: 11, fontWeight: 700,
              letterSpacing: "0.24em", textTransform: "uppercase",
              textShadow: "0 1px 8px rgba(0,0,0,0.9)",
            }}>
              Analytics Platform
            </span>
            <div aria-hidden="true" style={{ height: 1, width: 30, background: "linear-gradient(90deg, rgba(196,153,42,0.7), transparent)" }} />
          </div>

          <p style={{
            color: "rgba(255,255,255,0.88)", fontSize: 14, lineHeight: 1.8,
            maxWidth: 300, textShadow: "0 1px 12px rgba(0,0,0,0.95)",
          }}>
            Análise de crédito inteligente e relatórios bancários profissionais em segundos.
          </p>

          <p style={{ marginTop: 40, color: "rgba(255,255,255,0.18)", fontSize: 11 }}>
            © 2026 Auren&apos;z. Todos os direitos reservados.
          </p>
        </div>

        {/* ── Direita: formulário ── */}
        <div
          className="right-panel"
          style={{
            width: 500, flexShrink: 0,
            position: "relative", zIndex: 2,
            display: "flex", alignItems: "center", justifyContent: "center",
            padding: "48px 44px",
            opacity: mounted ? 1 : 0,
            animation: mounted ? "fadeUp 0.9s ease 0.2s forwards" : "none",
          }}
        >
          <div style={{
            width: "100%", maxWidth: 390,
            background: "rgba(4,6,12,0.62)",
            backdropFilter: "blur(32px) saturate(1.5)",
            WebkitBackdropFilter: "blur(32px) saturate(1.5)",
            borderRadius: 20,
            border: "1px solid rgba(196,153,42,0.12)",
            padding: "40px 36px",
            boxShadow: "0 24px 80px rgba(0,0,0,0.5)",
          }}>

            <div style={{ marginBottom: 32 }}>
              <h2 style={{
                color: "#fff", fontSize: 26, fontWeight: 800,
                letterSpacing: "-0.035em", margin: "0 0 8px",
              }}>
                {mode === "login" ? "Bem-vindo de volta" : "Criar nova conta"}
              </h2>
              <p style={{ color: "rgba(255,255,255,0.35)", fontSize: 13, lineHeight: 1.65 }}>
                {mode === "login" ? "Acesse sua dashboard para continuar" : "Preencha os dados para começar"}
              </p>
            </div>

            {/* Tabs */}
            <div role="tablist" style={{
              display: "flex",
              background: "rgba(255,255,255,0.04)",
              border: "1px solid rgba(255,255,255,0.08)",
              borderRadius: 12, padding: 4, marginBottom: 28,
            }}>
              {(["login", "register"] as const).map((m) => (
                <button
                  key={m}
                  role="tab"
                  aria-selected={mode === m}
                  className="tab-btn"
                  type="button"
                  onClick={() => setMode(m)}
                  style={{
                    flex: 1, padding: "10px 0", border: "none", borderRadius: 9,
                    fontSize: 13, fontWeight: 600,
                    background: mode === m ? "linear-gradient(135deg,#A87820,#D4A832)" : "transparent",
                    color: mode === m ? "#fff" : "rgba(255,255,255,0.32)",
                    boxShadow: mode === m ? "0 2px 16px rgba(196,153,42,0.38)" : "none",
                  }}
                >
                  {m === "login" ? "Entrar" : "Cadastrar"}
                </button>
              ))}
            </div>

            {/* Formulário */}
            <form onSubmit={handleSubmit} noValidate style={{ display: "flex", flexDirection: "column", gap: 18 }}>
              {mode === "register" && (
                <>
                  <Field
                    label="Nome completo" type="text"
                    value={form.nome} onChange={(v) => update("nome", v)}
                    placeholder="Seu nome completo"
                    required maxLength={100} autoComplete="name"
                  />
                  <Field
                    label="CRECI (opcional)" type="text"
                    value={form.creci} onChange={(v) => update("creci", v)}
                    placeholder="Ex: 9384 J"
                    maxLength={20} autoComplete="off"
                  />
                </>
              )}

              <Field
                label="E-mail" type="email"
                value={form.email} onChange={(v) => update("email", v)}
                placeholder="voce@aurenz.com.br"
                required maxLength={254}
                autoComplete={mode === "login" ? "username" : "email"}
              />

              <div style={{ position: "relative" }}>
                <Field
                  label="Senha"
                  type={showSenha ? "text" : "password"}
                  value={form.senha} onChange={(v) => update("senha", v)}
                  placeholder={mode === "register" ? "Mínimo 8 caracteres" : "Sua senha"}
                  required maxLength={128}
                  autoComplete={mode === "login" ? "current-password" : "new-password"}
                />
                <button
                  type="button"
                  aria-label={showSenha ? "Ocultar senha" : "Mostrar senha"}
                  onClick={() => setShowSenha((s) => !s)}
                  style={{
                    position: "absolute", right: 14, bottom: 12,
                    background: "none", border: "none",
                    color: "rgba(255,255,255,0.28)", padding: 0,
                  }}
                >
                  {showSenha
                    ? <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94" /><path d="M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19" /><line x1="1" y1="1" x2="23" y2="23" /></svg>
                    : <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" /></svg>}
                </button>
              </div>

              {mode === "register" && (
                <Field
                  label="Confirmar senha" type="password"
                  value={form.confirmar} onChange={(v) => update("confirmar", v)}
                  placeholder="Repita a senha"
                  required maxLength={128} autoComplete="new-password"
                />
              )}

              {error && (
                <div
                  role="alert"
                  aria-live="assertive"
                  style={{
                    background: "rgba(220,38,38,0.08)", border: "1px solid rgba(220,38,38,0.2)",
                    borderRadius: 10, padding: "11px 14px", color: "#fca5a5", fontSize: 13,
                    display: "flex", gap: 9, alignItems: "flex-start",
                  }}
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" style={{ flexShrink: 0, marginTop: 1 }}>
                    <circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" />
                  </svg>
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading || attempts >= 5}
                className="submit-btn"
                style={{
                  marginTop: 6,
                  background: loading
                    ? "rgba(196,153,42,0.3)"
                    : "linear-gradient(135deg,#96700E 0%,#C4992A 40%,#E8C040 70%,#C4992A 100%)",
                  border: "none", borderRadius: 12, padding: "14px 0",
                  color: loading ? "rgba(255,255,255,0.4)" : "#1a1000",
                  fontSize: 14, fontWeight: 800,
                  display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
                  letterSpacing: "-0.01em",
                  boxShadow: loading ? "none" : "0 4px 24px rgba(196,153,42,0.42)",
                  cursor: loading || attempts >= 5 ? "not-allowed" : "pointer",
                  opacity: attempts >= 5 ? 0.5 : 1,
                }}
              >
                {loading
                  ? <><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true" style={{ animation: "spin 0.8s linear infinite" }}><path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83" /></svg>Aguarde...</>
                  : mode === "login" ? "Entrar na dashboard →" : "Criar conta →"}
              </button>
            </form>

            <div style={{ marginTop: 28, textAlign: "center", color: "rgba(255,255,255,0.12)", fontSize: 11 }}>
              © 2026 Auren&apos;z. Todos os direitos reservados.
            </div>
          </div>
        </div>
      </div>
    </>
  );
}