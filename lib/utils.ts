export function formatBRL(value: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(value);
}

export function formatCPF(cpf: string): string {
  const digits = cpf.replace(/\D/g, "");
  return digits.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
}

export function formatDate(iso: string): string {
  if (!iso) return "—";
  // YYYY-MM-DD → DD/MM/YYYY
  if (iso.length === 10 && iso.includes("-")) {
    const [y, m, d] = iso.split("-");
    return `${d}/${m}/${y}`;
  }
  return new Date(iso).toLocaleDateString("pt-BR");
}

export function nivelRiscoCor(nivel: string): string {
  if (nivel === "Baixo") return "text-emerald-600";
  if (nivel === "Médio") return "text-amber-600";
  return "text-red-700";
}

export function nivelRiscoBg(nivel: string): string {
  if (nivel === "Baixo") return "bg-emerald-50 border-emerald-200 text-emerald-800";
  if (nivel === "Médio") return "bg-amber-50 border-amber-200 text-amber-800";
  return "bg-red-50 border-red-200 text-red-800";
}

export function statusCor(status: string): string {
  if (status === "Válido")  return "text-emerald-700 bg-emerald-50";
  if (status === "Parcial") return "text-amber-700 bg-amber-50";
  return "text-red-700 bg-red-50";
}
