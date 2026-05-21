"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import AppLayout from "@/components/layout/AppLayout";
import { buscarAnalise, gerarRelatorio, downloadRelatorio } from "@/lib/api";
import { formatBRL, formatDate, nivelRiscoBg, statusCor } from "@/lib/utils";
import type { AnaliseResultado } from "@/types";
import {
  Download, Loader2, AlertCircle, ChevronLeft, TrendingUp,
  Building, Calendar, User, FileText, CheckCircle2
} from "lucide-react";

export default function RelatorioPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [resultado, setResultado] = useState<AnaliseResultado | null>(null);
  const [loading, setLoading] = useState(true);
  const [gerando, setGerando] = useState(false);
  const [erro, setErro] = useState("");
  const [baixado, setBaixado] = useState(false);

  useEffect(() => {
    buscarAnalise(id)
      .then(setResultado)
      .catch((e) => setErro(e.message))
      .finally(() => setLoading(false));
  }, [id]);

  async function handleGerarDownload() {
    setGerando(true);
    setErro("");
    try {
      // Gera o PDF no backend
      await gerarRelatorio(id);
      // Faz o download como Blob
      const blob = await downloadRelatorio(id);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `relatorio_${resultado?.nome_cliente?.replace(/\s+/g, "_") ?? id}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
      setBaixado(true);
    } catch (e: unknown) {
      setErro(e instanceof Error ? e.message : "Erro ao gerar relatório");
    } finally {
      setGerando(false);
    }
  }

  if (loading) return (
    <AppLayout>
      <div className="flex items-center justify-center h-full">
        <Loader2 size={32} className="animate-spin text-slate-400" />
      </div>
    </AppLayout>
  );

  if (erro && !resultado) return (
    <AppLayout>
      <div className="p-8 flex flex-col items-center justify-center h-full gap-3">
        <AlertCircle size={40} className="text-red-400" />
        <p className="text-slate-700 font-semibold">{erro}</p>
        <button onClick={() => router.back()} className="text-[#1a2e4a] text-sm underline">Voltar</button>
      </div>
    </AppLayout>
  );

  if (!resultado) return null;
  const r = resultado;

  return (
    <AppLayout>
      <div className="p-8 max-w-5xl mx-auto">
        {/* Topbar */}
        <div className="flex items-center justify-between mb-6">
          <button
            onClick={() => router.back()}
            className="flex items-center gap-2 text-slate-500 hover:text-slate-800 text-sm transition-colors"
          >
            <ChevronLeft size={16} /> Voltar
          </button>
          <button
            onClick={handleGerarDownload}
            disabled={gerando}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-sm transition-all shadow-sm ${
              baixado
                ? "bg-emerald-600 text-white"
                : "bg-[#1a2e4a] hover:bg-[#243d5f] text-white"
            }`}
          >
            {gerando ? (
              <><Loader2 size={16} className="animate-spin" /> Gerando PDF...</>
            ) : baixado ? (
              <><CheckCircle2 size={16} /> PDF Baixado</>
            ) : (
              <><Download size={16} /> Baixar Relatório PDF</>
            )}
          </button>
        </div>

        {erro && (
          <div className="mb-4 bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-red-700 text-sm flex items-center gap-2">
            <AlertCircle size={16} /> {erro}
          </div>
        )}

        {/* Header card */}
        <div className="bg-[#1a2e4a] rounded-2xl p-6 mb-6 text-white">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-slate-400 text-xs font-medium uppercase tracking-wider mb-1">Relatório de Análise Bancária</p>
              <h1 className="text-2xl font-bold">{r.nome_cliente}</h1>
              <div className="flex items-center gap-4 mt-3 text-sm text-slate-300">
                <span className="flex items-center gap-1.5"><User size={13} /> CPF: {r.cpf_cliente}</span>
                <span className="flex items-center gap-1.5"><Building size={13} /> {r.banco_detectado}</span>
                <span className="flex items-center gap-1.5"><Calendar size={13} /> {r.periodo}</span>
              </div>
            </div>
            <div className="text-right">
              <p className="text-slate-400 text-xs mb-1">Score de Risco</p>
              <p className="text-4xl font-bold text-[#c4992a]">{r.score_risco}</p>
              <p className="text-slate-300 text-xs">/100</p>
            </div>
          </div>
        </div>

        {/* KPIs */}
        <div className="grid grid-cols-3 gap-4 mb-6">
          <KpiCard label="Média de Renda (3 meses)" value={formatBRL(r.media_renda_3m)} icon={TrendingUp} />
          <KpiCard label="Renda Considerada" value={formatBRL(r.renda_considerada)} icon={FileText} sub="(valor conservador)" />
          <div className={`rounded-2xl border p-5 ${nivelRiscoBg(r.nivel_risco)}`}>
            <p className="text-xs font-medium uppercase tracking-wider opacity-70 mb-1">Nível de Risco</p>
            <p className="text-2xl font-bold">{r.nivel_risco}</p>
            <p className="text-xs opacity-60 mt-0.5">{r.transacoes.length} transações analisadas</p>
          </div>
        </div>

        {/* Resumo mensal */}
        <Section title="Resumo Mensal">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200">
                  {["Mês","Total Créditos","Válidos","Parciais","Excluídos","Total Débitos","Renda Líquida"].map((h) => (
                    <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {r.resumo_mensal.map((m) => (
                  <tr key={m.mes} className="hover:bg-slate-50 transition-colors">
                    <td className="px-4 py-3 font-semibold text-slate-800">{m.mes}</td>
                    <td className="px-4 py-3 text-slate-600">{formatBRL(m.total_creditos)}</td>
                    <td className="px-4 py-3 text-emerald-700 font-medium">{formatBRL(m.creditos_validos)}</td>
                    <td className="px-4 py-3 text-amber-700">{formatBRL(m.creditos_parciais)}</td>
                    <td className="px-4 py-3 text-red-700">{formatBRL(m.creditos_excluidos)}</td>
                    <td className="px-4 py-3 text-slate-600">{formatBRL(m.total_debitos)}</td>
                    <td className="px-4 py-3 font-bold text-[#1a2e4a]">{formatBRL(m.renda_liquida)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>

        {/* Transações */}
        <Section title={`Transações de Crédito (${r.transacoes.filter(t => t.tipo === "C").length})`}>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200">
                  {["Data","Descrição","Valor","Status","Valor Considerado","Motivo"].map((h) => (
                    <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {r.transacoes.filter(t => t.tipo === "C").map((t, i) => (
                  <tr key={i} className="hover:bg-slate-50 transition-colors">
                    <td className="px-4 py-3 text-slate-600 whitespace-nowrap">{formatDate(t.data)}</td>
                    <td className="px-4 py-3 text-slate-800 max-w-[200px] truncate" title={t.descricao}>{t.descricao}</td>
                    <td className="px-4 py-3 font-medium text-slate-800">{formatBRL(t.valor)}</td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-1 rounded-full text-xs font-semibold ${statusCor(t.status)}`}>
                        {t.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-800">{formatBRL(t.valor_considerado)}</td>
                    <td className="px-4 py-3 text-slate-500 text-xs max-w-[180px] truncate" title={t.motivo_classificacao ?? ""}>{t.motivo_classificacao ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>

        {/* Observações */}
        <Section title="Observações e Conclusão Técnica">
          <div className="space-y-2 p-2">
            {r.observacoes.map((obs, i) => (
              <p key={i} className="text-slate-700 text-sm leading-relaxed">{obs}</p>
            ))}
          </div>
        </Section>
      </div>
    </AppLayout>
  );
}

function KpiCard({ label, value, icon: Icon, sub }: {
  label: string; value: string; icon: React.ElementType; sub?: string;
}) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
      <div className="flex items-center gap-2 mb-3">
        <Icon size={16} className="text-[#1a2e4a]" />
        <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">{label}</p>
      </div>
      <p className="text-2xl font-bold text-slate-900">{value}</p>
      {sub && <p className="text-slate-400 text-xs mt-0.5">{sub}</p>}
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm mb-5 overflow-hidden">
      <div className="px-6 py-4 border-b border-slate-100">
        <h2 className="font-semibold text-slate-800">{title}</h2>
      </div>
      {children}
    </div>
  );
}
