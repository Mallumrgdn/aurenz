"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import AppLayout from "@/components/layout/AppLayout";
import { useAuth } from "@/lib/auth-context";
import { listarAnalises } from "@/lib/api";
import { formatBRL, formatDate } from "@/lib/utils";
import type { AnaliseListItem } from "@/types";

function RiscoBadge({ nivel }: { nivel: string }) {
  const map: Record<string, { bg: string; color: string; dot: string }> = {
    "Baixo":  { bg: "#F0FDF4", color: "#16A34A", dot: "#22C55E" },
    "Médio":  { bg: "#FFFBEB", color: "#D97706", dot: "#F59E0B" },
    "Alto":   { bg: "#FFF1F2", color: "#DC2626", dot: "#EF4444" },
  };
  const s = map[nivel] ?? map["Médio"];
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 5, background: s.bg, color: s.color, fontSize: 11, fontWeight: 600, padding: "3px 8px", borderRadius: 20 }}>
      <span style={{ width: 5, height: 5, borderRadius: "50%", background: s.dot, display: "inline-block" }} />
      {nivel}
    </span>
  );
}

export default function DashboardPage() {
  const { user } = useAuth();
  const router = useRouter();
  const [analises, setAnalises] = useState<AnaliseListItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    listarAnalises().then(setAnalises).catch(() => {}).finally(() => setLoading(false));
  }, []);

  const concluidas = analises.filter((a) => a.status === "concluida");
  const baixo = concluidas.filter((a) => a.nivel_risco === "Baixo").length;
  const medio = concluidas.filter((a) => a.nivel_risco === "Médio").length;
  const alto  = concluidas.filter((a) => a.nivel_risco === "Alto").length;
  const totalRenda = concluidas.reduce((s, a) => s + (a.media_renda_3m || 0), 0);

  const now = new Date();
  const hora = now.getHours();
  const saudacao = hora < 12 ? "Bom dia" : hora < 18 ? "Boa tarde" : "Boa noite";

  return (
    <AppLayout>
      <div style={{ padding: "28px 32px", maxWidth: 1200 }}>

        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 28 }}>
          <div>
            <div style={{ fontSize: 11, color: "#94A3B8", fontWeight: 500, letterSpacing: "0.05em", textTransform: "uppercase", marginBottom: 4 }}>
              {now.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" })}
            </div>
            <h1 style={{ fontSize: 22, fontWeight: 700, color: "#0F172A", letterSpacing: "-0.02em", margin: 0 }}>
              {saudacao}, {user?.nome?.split(" ")[0]}
            </h1>
            <p style={{ color: "#64748B", fontSize: 13, margin: "4px 0 0" }}>Painel de controle — Análise Bancária de Crédito</p>
          </div>
          <Link href="/nova-analise" style={{ textDecoration: "none" }}>
            <button style={{ display: "flex", alignItems: "center", gap: 8, background: "#0B1628", color: "#fff", border: "none", borderRadius: 8, padding: "10px 18px", fontSize: 13, fontWeight: 600, cursor: "pointer", boxShadow: "0 2px 8px rgba(11,22,40,0.25)", letterSpacing: "-0.01em" }}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
              Nova Análise
            </button>
          </Link>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 16, marginBottom: 28 }}>
          {[
            { label: "Total de Análises", value: analises.length, icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="9" y1="13" x2="15" y2="13"/><line x1="9" y1="17" x2="15" y2="17"/></svg>, accent: "#3B82F6", bg: "#EFF6FF" },
            { label: "Volume Analisado", value: formatBRL(totalRenda), icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>, accent: "#C4992A", bg: "#FFFBEB" },
            { label: "Risco Baixo / Médio", value: `${baixo} / ${medio}`, icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>, accent: "#10B981", bg: "#F0FDF4" },
            { label: "Risco Alto", value: alto, icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>, accent: "#EF4444", bg: "#FFF1F2" },
          ].map((card) => (
            <div key={card.label} style={{ background: "#fff", borderRadius: 12, border: "1px solid #E8EDF5", padding: "20px", boxShadow: "0 1px 3px rgba(0,0,0,0.04)" }}>
              <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 14 }}>
                <div style={{ background: card.bg, borderRadius: 8, padding: 8, color: card.accent }}>{card.icon}</div>
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#CBD5E1" strokeWidth="2"><polyline points="7 17 17 7"/><polyline points="7 7 17 7 17 17"/></svg>
              </div>
              <div style={{ fontSize: 22, fontWeight: 700, color: "#0F172A", letterSpacing: "-0.02em", lineHeight: 1 }}>{card.value}</div>
              <div style={{ fontSize: 11, color: "#94A3B8", marginTop: 4, fontWeight: 500 }}>{card.label}</div>
            </div>
          ))}
        </div>

        <div style={{ background: "#fff", borderRadius: 12, border: "1px solid #E8EDF5", boxShadow: "0 1px 3px rgba(0,0,0,0.04)", overflow: "hidden" }}>
          <div style={{ padding: "18px 24px", borderBottom: "1px solid #F1F5F9", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <div>
              <h2 style={{ fontSize: 14, fontWeight: 700, color: "#0F172A", margin: 0 }}>Análises Recentes</h2>
              <p style={{ fontSize: 12, color: "#94A3B8", margin: "2px 0 0" }}>{analises.length} {analises.length === 1 ? "registro" : "registros"}</p>
            </div>
            <Link href="/historico" style={{ textDecoration: "none", display: "flex", alignItems: "center", gap: 4, color: "#C4992A", fontSize: 12, fontWeight: 600 }}>
              Ver todas
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="9 18 15 12 9 6"/></svg>
            </Link>
          </div>

          {loading ? (
            <div style={{ display: "flex", alignItems: "center", justifyContent: "center", padding: "60px 0", gap: 10, color: "#94A3B8", fontSize: 13 }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ animation: "spin 0.8s linear infinite" }}><path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83"/></svg>
              Carregando...
            </div>
          ) : analises.length === 0 ? (
            <div style={{ textAlign: "center", padding: "64px 24px" }}>
              <div style={{ width: 48, height: 48, background: "#F1F5F9", borderRadius: 12, display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 16px", color: "#CBD5E1" }}>
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="12" y1="11" x2="12" y2="17"/><line x1="9" y1="14" x2="15" y2="14"/></svg>
              </div>
              <p style={{ color: "#1E293B", fontWeight: 600, fontSize: 14, margin: "0 0 6px" }}>Nenhuma análise ainda</p>
              <p style={{ color: "#94A3B8", fontSize: 13, margin: "0 0 20px" }}>Comece enviando o extrato bancário de um cliente.</p>
              <Link href="/nova-analise" style={{ textDecoration: "none" }}>
                <button style={{ background: "#0B1628", color: "#fff", border: "none", borderRadius: 8, padding: "9px 18px", fontSize: 13, fontWeight: 600, cursor: "pointer" }}>+ Nova análise</button>
              </Link>
            </div>
          ) : (
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
              <thead>
                <tr style={{ background: "#F8FAFC" }}>
                  {["Cliente", "Banco", "Renda Média", "Risco", "Score", "Data", ""].map((h) => (
                    <th key={h} style={{ padding: "10px 16px", textAlign: "left", fontSize: 11, fontWeight: 600, color: "#64748B", letterSpacing: "0.04em", textTransform: "uppercase", borderBottom: "1px solid #F1F5F9" }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {analises.slice(0, 8).map((a) => (
                  <tr key={a.id}
                    onClick={() => a.status === "concluida" && router.push(`/relatorio/${a.id}`)}
                    style={{ borderBottom: "1px solid #F8FAFC", cursor: a.status === "concluida" ? "pointer" : "default" }}
                    onMouseEnter={(e) => { if (a.status === "concluida") (e.currentTarget as HTMLElement).style.background = "#FAFBFD"; }}
                    onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; }}>
                    <td style={{ padding: "12px 16px" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        <div style={{ width: 32, height: 32, borderRadius: 8, background: "#0B1628", display: "flex", alignItems: "center", justifyContent: "center", color: "#C4992A", fontSize: 12, fontWeight: 700, flexShrink: 0 }}>
                          {a.nome_cliente?.[0]?.toUpperCase() ?? "?"}
                        </div>
                        <div>
                          <div style={{ fontWeight: 600, color: "#0F172A" }}>{a.nome_cliente || "—"}</div>
                          <div style={{ fontSize: 11, color: "#94A3B8" }}>{a.cpf_cliente || "—"}</div>
                        </div>
                      </div>
                    </td>
                    <td style={{ padding: "12px 16px", color: "#475569" }}>{a.banco_detectado || "—"}</td>
                    <td style={{ padding: "12px 16px", fontWeight: 600, color: "#0F172A" }}>{formatBRL(a.media_renda_3m)}</td>
                    <td style={{ padding: "12px 16px" }}>{a.nivel_risco ? <RiscoBadge nivel={a.nivel_risco} /> : <span style={{ color: "#CBD5E1" }}>—</span>}</td>
                    <td style={{ padding: "12px 16px" }}>
                      {a.score_risco != null ? (
                        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                          <div style={{ width: 40, height: 4, background: "#F1F5F9", borderRadius: 2, overflow: "hidden" }}>
                            <div style={{ width: `${a.score_risco}%`, height: "100%", background: a.score_risco >= 75 ? "#22C55E" : a.score_risco >= 50 ? "#F59E0B" : "#EF4444", borderRadius: 2 }} />
                          </div>
                          <span style={{ fontSize: 12, fontWeight: 600, color: "#475569" }}>{a.score_risco}</span>
                        </div>
                      ) : <span style={{ color: "#CBD5E1" }}>—</span>}
                    </td>
                    <td style={{ padding: "12px 16px", color: "#64748B", fontSize: 12 }}>{formatDate(a.created_at)}</td>
                    <td style={{ padding: "12px 16px" }}>
                      {a.status === "concluida" && <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#CBD5E1" strokeWidth="2"><polyline points="9 18 15 12 9 6"/></svg>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </AppLayout>
  );
}
