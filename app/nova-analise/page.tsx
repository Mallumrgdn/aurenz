"use client";

import { useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import AppLayout from "@/components/layout/AppLayout";
import { getToken } from "@/lib/api";

const BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

type Step = "upload" | "dados" | "analisando" | "erro";

export default function NovaAnalisePage() {
  const router = useRouter();
  const [step, setStep] = useState<Step>("upload");
  const [dragging, setDragging] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  const [erro, setErro] = useState("");
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({ nome_cliente: "", cpf_cliente: "" });

  function addFiles(newFiles: FileList | File[]) {
    const pdfs = Array.from(newFiles).filter(f => f.name.endsWith(".pdf"));
    if (pdfs.length === 0) { setErro("Apenas arquivos PDF são aceitos."); return; }
    setFiles(prev => {
      const names = new Set(prev.map(f => f.name));
      return [...prev, ...pdfs.filter(f => !names.has(f.name))];
    });
    setErro("");
  }

  function removeFile(name: string) {
    setFiles(prev => prev.filter(f => f.name !== name));
  }

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault(); setDragging(false);
    addFiles(e.dataTransfer.files);
  }, []);

  async function handleAnalisar(e: React.FormEvent) {
    e.preventDefault();
    if (files.length === 0) { setErro("Adicione pelo menos um extrato PDF."); return; }
    const cpf = form.cpf_cliente.replace(/\D/g, "");
    if (cpf.length !== 11) { setErro("CPF inválido."); return; }

    setStep("analisando"); setErro("");
    try {
      const fd = new FormData();
      files.forEach(f => fd.append("files", f));
      fd.append("nome_cliente", form.nome_cliente);
      fd.append("cpf_cliente", cpf);

      const res = await fetch(`${BASE}/api/upload/extrato`, {
        method: "POST",
        headers: { Authorization: `Bearer ${getToken()}` },
        body: fd,
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail || "Erro no servidor");
      }

      const data = await res.json();
      router.push(`/relatorio/${data.analise_id}`);
    } catch (e: unknown) {
      setErro(e instanceof Error ? e.message : "Erro ao processar");
      setStep("erro");
    }
  }

  function formatCpf(val: string) {
    const d = val.replace(/\D/g, "").slice(0, 11);
    return d.replace(/(\d{3})(\d{3})(\d{3})(\d{0,2})/, (_, a, b, c, x) =>
      x ? `${a}.${b}.${c}-${x}` : c ? `${a}.${b}.${c}` : b ? `${a}.${b}` : a
    );
  }

  return (
    <AppLayout>
      <div style={{ padding: "32px", maxWidth: 680, margin: "0 auto" }}>
        <div style={{ marginBottom: 28 }}>
          <h1 style={{ fontSize: 22, fontWeight: 700, color: "#0F172A", margin: 0 }}>Nova Análise</h1>
          <p style={{ color: "#64748B", fontSize: 13, margin: "4px 0 0" }}>
            Envie um ou mais extratos bancários em PDF para análise completa com IA.
          </p>
        </div>

        {(step === "upload" || step === "dados") && (
          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>

            {/* Drop zone */}
            <div
              onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
              onDragLeave={() => setDragging(false)}
              onDrop={onDrop}
              onClick={() => document.getElementById("file-input")?.click()}
              style={{
                border: `2px dashed ${dragging ? "#C4992A" : "#CBD5E1"}`,
                borderRadius: 16, padding: "40px 24px", textAlign: "center",
                cursor: "pointer", background: dragging ? "rgba(196,153,42,0.04)" : "#FAFBFC",
                transition: "all 0.15s",
              }}
            >
              <input id="file-input" type="file" accept="application/pdf" multiple className="hidden"
                style={{ display: "none" }}
                onChange={(e) => { if (e.target.files) addFiles(e.target.files); }} />
              <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#94A3B8" strokeWidth="1.5" style={{ margin: "0 auto 12px" }}>
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                <polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>
              </svg>
              <p style={{ color: "#334155", fontWeight: 600, fontSize: 15, margin: 0 }}>
                Arraste os extratos aqui
              </p>
              <p style={{ color: "#94A3B8", fontSize: 13, margin: "4px 0 0" }}>
                ou clique para selecionar • múltiplos PDFs aceitos
              </p>
            </div>

            {/* Lista de arquivos */}
            {files.length > 0 && (
              <div style={{ background: "#fff", border: "1px solid #E2E8F0", borderRadius: 12, overflow: "hidden" }}>
                <div style={{ padding: "12px 16px", borderBottom: "1px solid #F1F5F9", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ fontSize: 13, fontWeight: 600, color: "#0F172A" }}>
                    {files.length} arquivo{files.length > 1 ? "s" : ""} selecionado{files.length > 1 ? "s" : ""}
                  </span>
                  <button onClick={() => setFiles([])} style={{ fontSize: 12, color: "#EF4444", background: "none", border: "none", cursor: "pointer" }}>
                    Remover todos
                  </button>
                </div>
                {files.map(f => (
                  <div key={f.name} style={{ display: "flex", alignItems: "center", padding: "10px 16px", borderBottom: "1px solid #F8FAFC", gap: 10 }}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#C4992A" strokeWidth="2">
                      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                      <polyline points="14 2 14 8 20 8"/>
                    </svg>
                    <span style={{ fontSize: 13, color: "#334155", flex: 1 }}>{f.name}</span>
                    <span style={{ fontSize: 11, color: "#94A3B8" }}>{(f.size / 1024 / 1024).toFixed(1)} MB</span>
                    <button onClick={() => removeFile(f.name)} style={{ background: "none", border: "none", cursor: "pointer", color: "#CBD5E1", padding: 0 }}>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                      </svg>
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Formulário de dados */}
            {files.length > 0 && (
              <div style={{ background: "#fff", border: "1px solid #E2E8F0", borderRadius: 12, padding: 24 }}>
                <h2 style={{ fontSize: 14, fontWeight: 700, color: "#0F172A", margin: "0 0 16px" }}>Dados do cliente</h2>
                <form onSubmit={handleAnalisar} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                  <div>
                    <label style={{ display: "block", fontSize: 12, fontWeight: 600, color: "#475569", marginBottom: 6 }}>
                      NOME COMPLETO
                    </label>
                    <input type="text" required value={form.nome_cliente}
                      onChange={(e) => setForm(f => ({ ...f, nome_cliente: e.target.value }))}
                      placeholder="Ex: Maria Julia Oliveira Feitoza"
                      style={{ width: "100%", boxSizing: "border-box", border: "1px solid #E2E8F0", borderRadius: 8, padding: "10px 14px", fontSize: 14, outline: "none" }}
                      onFocus={e => e.target.style.borderColor = "#C4992A"}
                      onBlur={e => e.target.style.borderColor = "#E2E8F0"}
                    />
                    <p style={{ fontSize: 11, color: "#94A3B8", margin: "4px 0 0" }}>
                      ⚠ Informe exatamente como consta no extrato.
                    </p>
                  </div>
                  <div>
                    <label style={{ display: "block", fontSize: 12, fontWeight: 600, color: "#475569", marginBottom: 6 }}>
                      CPF
                    </label>
                    <input type="text" required value={form.cpf_cliente}
                      onChange={(e) => setForm(f => ({ ...f, cpf_cliente: formatCpf(e.target.value) }))}
                      placeholder="000.000.000-00"
                      style={{ width: "100%", boxSizing: "border-box", border: "1px solid #E2E8F0", borderRadius: 8, padding: "10px 14px", fontSize: 14, outline: "none" }}
                      onFocus={e => e.target.style.borderColor = "#C4992A"}
                      onBlur={e => e.target.style.borderColor = "#E2E8F0"}
                    />
                  </div>

                  {erro && (
                    <div style={{ background: "rgba(220,38,38,0.06)", border: "1px solid rgba(220,38,38,0.2)", borderRadius: 8, padding: "10px 14px", color: "#DC2626", fontSize: 13 }}>
                      {erro}
                    </div>
                  )}

                  <button type="submit" style={{ background: "#0B1628", color: "#fff", border: "none", borderRadius: 10, padding: "13px 0", fontSize: 14, fontWeight: 600, cursor: "pointer" }}>
                    Analisar {files.length > 1 ? `${files.length} extratos` : "extrato"} com IA →
                  </button>
                </form>
              </div>
            )}
          </div>
        )}

        {step === "analisando" && (
          <div style={{ background: "#fff", border: "1px solid #E2E8F0", borderRadius: 16, padding: "64px 24px", textAlign: "center" }}>
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#0B1628" strokeWidth="2"
              style={{ animation: "spin 0.8s linear infinite", margin: "0 auto 16px" }}>
              <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83"/>
            </svg>
            <p style={{ fontSize: 17, fontWeight: 700, color: "#0F172A", margin: "0 0 6px" }}>
              Analisando {files.length} extrato{files.length > 1 ? "s" : ""} com IA...
            </p>
            <p style={{ color: "#64748B", fontSize: 13 }}>O Gemini está classificando todas as transações</p>
            <div style={{ marginTop: 24, display: "inline-flex", flexDirection: "column", gap: 8, textAlign: "left" }}>
              {["Lendo PDFs e extraindo texto","Enviando para análise com IA","Classificando créditos válidos","Calculando renda e score de risco"].map((t, i) => (
                <div key={i} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, color: "#64748B" }}>
                  <div style={{ width: 6, height: 6, borderRadius: "50%", background: "#C4992A", animation: "pulse 1s infinite", animationDelay: `${i * 0.3}s` }} />
                  {t}
                </div>
              ))}
            </div>
          </div>
        )}

        {step === "erro" && (
          <div style={{ background: "#fff", border: "1px solid #FECACA", borderRadius: 16, padding: "48px 24px", textAlign: "center" }}>
            <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#EF4444" strokeWidth="2" style={{ margin: "0 auto 12px" }}>
              <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
            </svg>
            <p style={{ fontWeight: 700, color: "#0F172A", margin: "0 0 6px" }}>Erro no processamento</p>
            <p style={{ color: "#EF4444", fontSize: 13, margin: "0 0 20px" }}>{erro}</p>
            <button onClick={() => { setStep("upload"); setErro(""); }}
              style={{ background: "#0B1628", color: "#fff", border: "none", borderRadius: 8, padding: "10px 24px", fontSize: 13, fontWeight: 600, cursor: "pointer" }}>
              Tentar novamente
            </button>
          </div>
        )}
      </div>
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}@keyframes pulse{0%,100%{opacity:1}50%{opacity:0.4}}`}</style>
    </AppLayout>
  );
}
