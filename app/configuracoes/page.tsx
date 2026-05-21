"use client";

import { useState } from "react";
import AppLayout from "@/components/layout/AppLayout";
import { useAuth } from "@/lib/auth-context";
import { Save, Eye, EyeOff } from "lucide-react";

export default function ConfiguracoesPage() {
  const { user } = useAuth();
  const [showSenha, setShowSenha] = useState(false);
  const [saved, setSaved] = useState(false);

  const [form, setForm] = useState({
    nome: user?.nome ?? "",
    email: user?.email ?? "",
    creci: user?.creci ?? "",
    senha_atual: "",
    nova_senha: "",
  });

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  }

  return (
    <AppLayout>
      <div className="p-8 max-w-xl mx-auto">
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-slate-900">Configurações</h1>
          <p className="text-slate-500 text-sm mt-1">Gerencie seu perfil e preferências</p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 bg-slate-50">
            <h2 className="font-semibold text-slate-700 text-sm">Dados do corretor</h2>
          </div>
          <form onSubmit={handleSave} className="p-6 space-y-4">
            <Field
              label="Nome completo"
              value={form.nome}
              onChange={(v) => setForm((f) => ({ ...f, nome: v }))}
            />
            <Field
              label="E-mail"
              type="email"
              value={form.email}
              onChange={(v) => setForm((f) => ({ ...f, email: v }))}
            />
            <Field
              label="CRECI"
              value={form.creci}
              onChange={(v) => setForm((f) => ({ ...f, creci: v }))}
              placeholder="Ex: 9384 J"
            />

            <div className="pt-2 border-t border-slate-100">
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-3">
                Alterar senha
              </p>
              <div className="space-y-3">
                <Field
                  label="Senha atual"
                  type="password"
                  value={form.senha_atual}
                  onChange={(v) => setForm((f) => ({ ...f, senha_atual: v }))}
                />
                <div className="relative">
                  <Field
                    label="Nova senha"
                    type={showSenha ? "text" : "password"}
                    value={form.nova_senha}
                    onChange={(v) => setForm((f) => ({ ...f, nova_senha: v }))}
                  />
                  <button
                    type="button"
                    onClick={() => setShowSenha(!showSenha)}
                    className="absolute right-3 bottom-2.5 text-slate-400 hover:text-slate-600"
                  >
                    {showSenha ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>
            </div>

            <button
              type="submit"
              className={`w-full flex items-center justify-center gap-2 py-2.5 rounded-xl font-semibold text-sm transition-all ${
                saved
                  ? "bg-emerald-600 text-white"
                  : "bg-[#1a2e4a] hover:bg-[#243d5f] text-white"
              }`}
            >
              <Save size={15} />
              {saved ? "Salvo com sucesso!" : "Salvar alterações"}
            </button>
          </form>
        </div>

        <div className="mt-4 bg-amber-50 border border-amber-200 rounded-2xl p-4">
          <p className="text-amber-800 text-xs font-medium">
            ⚠ Este sistema é de uso exclusivo de corretores autorizados da Império Consultoria
            Habitacional (CRECI 9384 J).
          </p>
        </div>
      </div>
    </AppLayout>
  );
}

function Field({
  label,
  type = "text",
  value,
  onChange,
  placeholder,
}: {
  label: string;
  type?: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <div>
      <label className="block text-sm font-medium text-slate-700 mb-1.5">{label}</label>
      <input
        type={type}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#1a2e4a]/20 focus:border-[#1a2e4a]/50"
      />
    </div>
  );
}
