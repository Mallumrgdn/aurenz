"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import AppLayout from "@/components/layout/AppLayout";
import { listarAnalises, deletarAnalise } from "@/lib/api";
import { formatBRL, formatDate, nivelRiscoBg } from "@/lib/utils";
import type { AnaliseListItem } from "@/types";
import { Loader2, Search, Trash2, Eye, AlertCircle } from "lucide-react";

export default function HistoricoPage() {
  const router = useRouter();
  const [analises, setAnalises] = useState<AnaliseListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busca, setBusca] = useState("");
  const [deletando, setDeletando] = useState<string | null>(null);

  useEffect(() => {
    listarAnalises().then(setAnalises).finally(() => setLoading(false));
  }, []);

  const filtradas = analises.filter(
    (a) =>
      a.nome_cliente?.toLowerCase().includes(busca.toLowerCase()) ||
      a.banco_detectado?.toLowerCase().includes(busca.toLowerCase()) ||
      a.cpf_cliente?.includes(busca)
  );

  async function handleDelete(id: string, e: React.MouseEvent) {
    e.stopPropagation();
    if (!confirm("Excluir esta análise permanentemente?")) return;
    setDeletando(id);
    try {
      await deletarAnalise(id);
      setAnalises((prev) => prev.filter((a) => a.id !== id));
    } catch {}
    setDeletando(null);
  }

  return (
    <AppLayout>
      <div className="p-8 max-w-5xl mx-auto">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Histórico</h1>
            <p className="text-slate-500 text-sm mt-1">{analises.length} análises realizadas</p>
          </div>
        </div>

        <div className="relative mb-5">
          <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text" placeholder="Buscar por nome, banco ou CPF..."
            value={busca} onChange={(e) => setBusca(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#1a2e4a]/20 bg-white"
          />
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          {loading ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 size={24} className="animate-spin text-slate-400" />
            </div>
          ) : filtradas.length === 0 ? (
            <div className="text-center py-16">
              <AlertCircle size={32} className="mx-auto text-slate-300 mb-3" />
              <p className="text-slate-500">Nenhuma análise encontrada</p>
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200">
                  {["Cliente","CPF","Banco","Período","Renda Média","Risco","Score","Data","Ações"].map((h) => (
                    <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtradas.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-4 py-3 font-medium text-slate-800">{a.nome_cliente || "—"}</td>
                    <td className="px-4 py-3 text-slate-500 font-mono text-xs">{a.cpf_cliente || "—"}</td>
                    <td className="px-4 py-3 text-slate-600">{a.banco_detectado}</td>
                    <td className="px-4 py-3 text-slate-500 text-xs">{a.periodo || "—"}</td>
                    <td className="px-4 py-3 font-semibold text-slate-800">{formatBRL(a.media_renda_3m)}</td>
                    <td className="px-4 py-3">
                      {a.nivel_risco ? (
                        <span className={`px-2 py-1 rounded-full text-xs font-semibold border ${nivelRiscoBg(a.nivel_risco)}`}>
                          {a.nivel_risco}
                        </span>
                      ) : <span className="text-slate-400 text-xs">—</span>}
                    </td>
                    <td className="px-4 py-3 font-bold text-[#1a2e4a]">{a.score_risco ?? "—"}</td>
                    <td className="px-4 py-3 text-slate-500 text-xs whitespace-nowrap">{formatDate(a.created_at)}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        {a.status === "concluida" && (
                          <button
                            onClick={() => router.push(`/relatorio/${a.id}`)}
                            className="p-1.5 text-[#1a2e4a] hover:bg-[#1a2e4a]/10 rounded-lg transition-colors"
                            title="Ver relatório"
                          >
                            <Eye size={14} />
                          </button>
                        )}
                        <button
                          onClick={(e) => handleDelete(a.id, e)}
                          disabled={deletando === a.id}
                          className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-50"
                          title="Excluir"
                        >
                          {deletando === a.id ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </AppLayout>
  );
}
