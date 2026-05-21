"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { login, register } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

export default function LoginPage() {
  const router = useRouter();
  const { setAuth } = useAuth();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [showSenha, setShowSenha] = useState(false);
  const [form, setForm] = useState({ nome: "", email: "", senha: "", confirmar: "", creci: "" });

  function update(key: string, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
    setError("");
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      if (mode === "login") {
        const { token, user } = await login(form.email, form.senha);
        if (token && user) { setAuth(token, user); router.replace("/dashboard"); }
      } else {
        if (form.senha !== form.confirmar) { setError("As senhas não coincidem."); setLoading(false); return; }
        if (form.senha.length < 8) { setError("Senha deve ter ao menos 8 caracteres."); setLoading(false); return; }
        const { token, user } = await register(form.nome, form.email, form.senha, form.creci);
        if (token && user) { setAuth(token, user); router.replace("/dashboard"); }
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Erro ao conectar com o servidor.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={{ minHeight: "100vh", display: "flex", background: "#0B1220", fontFamily: "'Inter', -apple-system, sans-serif" }}>
      <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "48px 56px", background: "linear-gradient(160deg, #0d1b2e 0%, #0B1220 60%, #0a1628 100%)", borderRight: "1px solid rgba(255,255,255,0.06)", minWidth: 0 }} className="login-left-panel">
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{ width: 36, height: 36, borderRadius: 8, background: "#C4992A", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <svg width="18" height="18" viewBox="0 0 18 18" fill="none"><path d="M9 2L15 6V12L9 16L3 12V6L9 2Z" fill="white" fillOpacity="0.9"/></svg>
          </div>
          <div>
            <div style={{ color: "#fff", fontWeight: 600, fontSize: 14 }}>Império Consultoria</div>
            <div style={{ color: "rgba(255,255,255,0.35)", fontSize: 11 }}>CRECI 9384 J</div>
          </div>
        </div>
        <div>
          <div style={{ display: "inline-flex", alignItems: "center", gap: 6, background: "rgba(196,153,42,0.12)", border: "1px solid rgba(196,153,42,0.25)", borderRadius: 20, padding: "4px 12px", marginBottom: 28 }}>
            <div style={{ width: 6, height: 6, borderRadius: "50%", background: "#C4992A" }} />
            <span style={{ color: "#C4992A", fontSize: 12, fontWeight: 500 }}>Sistema de Análise Bancária</span>
          </div>
          <h1 style={{ color: "#fff", fontSize: 36, fontWeight: 700, lineHeight: 1.15, letterSpacing: "-0.03em", margin: "0 0 16px" }}>
            Análise de<br /><span style={{ color: "#C4992A" }}>Crédito</span> Inteligente
          </h1>
          <p style={{ color: "rgba(255,255,255,0.45)", fontSize: 14, lineHeight: 1.7, margin: 0, maxWidth: 320 }}>
            Leitura automatizada de extratos bancários e geração de relatórios profissionais.
          </p>
          <div style={{ marginTop: 36, display: "flex", flexDirection: "column", gap: 12 }}>
            {[["Todos os bancos brasileiros","Bradesco, Itaú, CEF, BB, Nubank e mais"],["Classificação automática","Válido, Parcial ou Excluído por CPF/sobrenome"],["Relatório PDF profissional","Pronto para entregar ao banco"]].map(([t, d]) => (
              <div key={t} style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
                <div style={{ width: 20, height: 20, borderRadius: "50%", background: "rgba(196,153,42,0.15)", border: "1px solid rgba(196,153,42,0.3)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, marginTop: 1 }}>
                  <svg width="10" height="8" viewBox="0 0 10 8" fill="none"><path d="M1 4L3.5 6.5L9 1" stroke="#C4992A" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
                </div>
                <div>
                  <div style={{ color: "rgba(255,255,255,0.8)", fontSize: 13, fontWeight: 500 }}>{t}</div>
                  <div style={{ color: "rgba(255,255,255,0.35)", fontSize: 12, marginTop: 1 }}>{d}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
        <div style={{ color: "rgba(255,255,255,0.2)", fontSize: 11 }}>© 2026 Império Consultoria Habitacional.</div>
      </div>

      <div style={{ width: 480, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", padding: "48px 40px", background: "#0f1825" }} className="login-right-panel">
        <div style={{ width: "100%", maxWidth: 380 }}>
          <div style={{ marginBottom: 32 }}>
            <h2 style={{ color: "#fff", fontSize: 22, fontWeight: 700, letterSpacing: "-0.02em", margin: "0 0 6px" }}>
              {mode === "login" ? "Acesse sua conta" : "Crie sua conta"}
            </h2>
            <p style={{ color: "rgba(255,255,255,0.4)", fontSize: 13, margin: 0 }}>
              {mode === "login" ? "Entre com suas credenciais para continuar" : "Preencha os dados para se cadastrar"}
            </p>
          </div>
          <div style={{ display: "flex", background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.07)", borderRadius: 10, padding: 4, marginBottom: 28 }}>
            {(["login", "register"] as const).map((m) => (
              <button key={m} type="button" onClick={() => { setMode(m); setError(""); }}
                style={{ flex: 1, padding: "9px 0", border: "none", borderRadius: 7, cursor: "pointer", fontSize: 13, fontWeight: 500, background: mode === m ? "#C4992A" : "transparent", color: mode === m ? "#fff" : "rgba(255,255,255,0.4)" }}>
                {m === "login" ? "Entrar" : "Cadastrar"}
              </button>
            ))}
          </div>
          <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            {mode === "register" && (
              <>
                <Field label="Nome completo" type="text" value={form.nome} onChange={(v) => update("nome", v)} placeholder="Seu nome completo" required />
                <Field label="CRECI (opcional)" type="text" value={form.creci} onChange={(v) => update("creci", v)} placeholder="Ex: 9384 J" />
              </>
            )}
            <Field label="E-mail" type="email" value={form.email} onChange={(v) => update("email", v)} placeholder="corretor@email.com" required />
            <div style={{ position: "relative" }}>
              <Field label="Senha" type={showSenha ? "text" : "password"} value={form.senha} onChange={(v) => update("senha", v)} placeholder={mode === "register" ? "Mínimo 8 caracteres" : "Sua senha"} required />
              <button type="button" onClick={() => setShowSenha(!showSenha)} style={{ position: "absolute", right: 14, bottom: 11, background: "none", border: "none", cursor: "pointer", color: "rgba(255,255,255,0.3)", padding: 0 }}>
                {showSenha
                  ? <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
                  : <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>}
              </button>
            </div>
            {mode === "register" && (
              <Field label="Confirmar senha" type="password" value={form.confirmar} onChange={(v) => update("confirmar", v)} placeholder="Repita a senha" required />
            )}
            {error && (
              <div style={{ background: "rgba(220,38,38,0.08)", border: "1px solid rgba(220,38,38,0.25)", borderRadius: 8, padding: "10px 14px", color: "#fca5a5", fontSize: 13, display: "flex", gap: 8 }}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ flexShrink: 0, marginTop: 1 }}><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
                {error}
              </div>
            )}
            <button type="submit" disabled={loading} style={{ marginTop: 4, background: loading ? "rgba(196,153,42,0.5)" : "#C4992A", border: "none", borderRadius: 10, padding: "13px 0", color: "#fff", fontSize: 14, fontWeight: 600, cursor: loading ? "not-allowed" : "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}>
              {loading
                ? <><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" style={{ animation: "spin 0.8s linear infinite" }}><path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83"/></svg>Aguarde...</>
                : mode === "login" ? "Entrar no sistema →" : "Criar conta →"}
            </button>
          </form>
          <div style={{ marginTop: 28, paddingTop: 24, borderTop: "1px solid rgba(255,255,255,0.06)", display: "flex", alignItems: "center", gap: 8 }}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="2"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0110 0v4"/></svg>
            <span style={{ color: "rgba(255,255,255,0.2)", fontSize: 11 }}>Acesso protegido por JWT • Dados criptografados</span>
          </div>
        </div>
      </div>
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}@media(max-width:768px){.login-left-panel{display:none!important}.login-right-panel{width:100%!important}}`}</style>
    </div>
  );
}

function Field({ label, type, value, onChange, placeholder, required }: { label: string; type: string; value: string; onChange: (v: string) => void; placeholder?: string; required?: boolean }) {
  return (
    <div>
      <label style={{ display: "block", color: "rgba(255,255,255,0.5)", fontSize: 12, fontWeight: 500, marginBottom: 6, letterSpacing: "0.02em" }}>{label.toUpperCase()}</label>
      <input type={type} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} required={required}
        style={{ width: "100%", boxSizing: "border-box", background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.09)", borderRadius: 8, padding: "11px 14px", color: "#fff", fontSize: 14, outline: "none" }}
        onFocus={(e) => e.target.style.borderColor = "rgba(196,153,42,0.6)"}
        onBlur={(e) => e.target.style.borderColor = "rgba(255,255,255,0.09)"} />
    </div>
  );
}
