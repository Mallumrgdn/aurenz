export type NivelRisco = "Baixo" | "Médio" | "Alto";
export type StatusCredito = "Válido" | "Parcial" | "Excluído";

export interface User {
  id: string;
  nome: string;
  email: string;
  creci?: string;
}

export interface AuthState {
  token: string | null;
  user: User | null;
}

export interface Transacao {
  data: string;
  descricao: string;
  favorecido?: string;
  cpf_cnpj?: string;
  valor: number;
  tipo: "C" | "D";
  status: StatusCredito;
  valor_considerado: number;
  motivo_classificacao?: string;
}

export interface ResumoMensal {
  mes: string;
  total_creditos: number;
  total_debitos: number;
  creditos_validos: number;
  creditos_parciais: number;
  creditos_excluidos: number;
  renda_liquida: number;
}

export interface AnaliseResultado {
  analise_id: string;
  nome_cliente: string;
  cpf_cliente: string;
  banco_detectado: string;
  periodo: string;
  transacoes: Transacao[];
  resumo_mensal: ResumoMensal[];
  media_renda_3m: number;
  renda_considerada: number;
  nivel_risco: NivelRisco;
  score_risco: number;
  observacoes: string[];
  created_at: string;
}

export interface AnaliseListItem {
  id: string;
  nome_cliente: string;
  cpf_cliente: string;
  banco_detectado: string;
  media_renda_3m: number;
  nivel_risco: NivelRisco;
  score_risco: number;
  status: string;
  created_at: string;
  periodo: string;
}

export interface UploadResponse {
  analise_id: string;
  banco_detectado: string;
  total_transacoes: number;
  message: string;
}

export interface RelatorioResponse {
  relatorio_id: string;
  url_download: string;
  message: string;
}
