export interface AuthUser {
  id: number;
  nome_completo: string;
  email: string;
  empresa_id: number;
  perfil: 'ADMINISTRADOR' | 'FUNCIONARIO';
  foto_perfil: string | null;
}

export interface ProfileUpdatePayload {
  nome_completo?: string;
  senha_atual?: string;
  nova_senha?: string;
  foto_perfil?: string | null;
}

export interface AuthResponse {
  access_token: string;
  token_type: 'bearer';
  user: AuthUser;
}

export interface LoginDesafio {
  etapa: 'codigo';
  pre_auth_token: string;
  expira_em_minutos: number;
  debug_codigo?: string | null;
}

export interface ResetSenhaDesafio {
  etapa: 'reset_codigo';
  expira_em_minutos: number;
  debug_codigo?: string | null;
}

export interface CompanyRegistration {
  nome_empresa: string;
  cnpj: string;
  nome_completo: string;
  cpf: string;
  email: string;
  telefone: string;
  senha: string;
}

export interface DashboardSummary {
  total_itens: number;
  periodo_dias: number;
  entradas_periodo: number;
  saidas_periodo: number;
  entradas_7_dias: number;
  saidas_7_dias: number;
  itens_estoque_baixo: number;
  estoque_baixo: {
    id: number;
    nome: string;
    quantidade: number;
    limite_minimo: number;
  }[];
  movimentacoes_recentes: {
    id: number;
    item: string;
    usuario: string | null;
    tipo: 'ENTRADA' | 'SAIDA';
    quantidade: number;
    data_hora: string;
  }[];
  serie_movimentacoes: {
    data: string;
    entradas: number;
    saidas: number;
  }[];
}

export interface Company {
  id: number;
  nome_empresa: string;
  cnpj: string;
  foto_perfil: string | null;
}

export interface Category {
  id: number;
  nome: string;
  descricao: string | null;
  status_ativo: boolean | null;
}

export interface Brand {
  id: number;
  nome: string;
  descricao: string | null;
  status_ativo: boolean | null;
}

export interface CatalogItem {
  id: number;
  nome: string;
  quantidade: number;
  categoria_id: number;
  categoria_nome: string | null;
  marca_id: number | null;
  preco_venda: number;
  preco_custo: number;
  limite_minimo: number;
  descricao: string | null;
  imagem_item: string | null;
  status_removido: boolean;
}

export interface PageResponse<T> {
  items: T[];
  total: number;
  page: number;
  size: number;
  total_pages: number;
}

export interface CatalogFilters {
  busca?: string;
  categoriaId?: number | null;
  precoMin?: number | null;
  precoMax?: number | null;
  estoqueBaixo?: boolean;
  page?: number;
  size?: number;
}

export interface ItemCreatePayload {
  nome: string;
  quantidade: number;
  categoria_id: number;
  marca_id: number | null;
  preco_venda: number;
  preco_custo: number;
  limite_minimo: number;
  descricao: string | null;
  imagem_item: string | null;
}

export interface ItemUpdatePayload {
  nome: string;
  categoria_id: number;
  marca_id: number | null;
  preco_venda: number;
  preco_custo: number;
  limite_minimo: number;
  descricao: string | null;
  imagem_item: string | null;
}

export interface MovementPayload {
  item_id: number;
  tipo: 'ENTRADA' | 'SAIDA';
  quantidade: number;
}

export interface MovementResponse {
  id: number;
  item_id: number;
  usuario_id: number;
  tipo: 'ENTRADA' | 'SAIDA';
  quantidade: number;
  data_hora: string;
}

export interface Movement {
  id: number;
  item_id: number;
  item_nome: string | null;
  usuario_id: number;
  usuario_nome: string | null;
  tipo: 'ENTRADA' | 'SAIDA';
  quantidade: number;
  data_hora: string;
}

export interface TeamActivity {
  id: number;
  item: string;
  usuario: string | null;
  tipo: 'ENTRADA' | 'SAIDA';
  quantidade: number;
  data_hora: string;
}

export interface Employee {
  id: number;
  nome_completo: string;
  cpf: string;
  cargo: 'ADMINISTRADOR' | 'FUNCIONARIO';
  data_admissao: string;
  empresa_id: number;
  email: string;
  telefone: string;
  perfil: 'ADMINISTRADOR' | 'FUNCIONARIO';
  status_ativo: boolean;
  foto_perfil: string | null;
}

export interface EmployeeCreatePayload {
  nome_completo: string;
  cpf: string;
  data_admissao: string;
  email: string;
  telefone: string;
  senha: string;
}

export interface EmployeeUpdatePayload {
  nome_completo: string;
  cpf: string;
  data_admissao: string;
  email: string;
  telefone: string;
}

export interface CategoryMovementTotal {
  categoria: string;
  entradas: number;
  saidas: number;
}

export interface ReportSummary {
  data_inicio: string;
  data_fim: string;
  periodo_dias: number;
  entradas: number;
  saidas: number;
  saldo: number;
  movimentacoes_total: number;
  itens_movimentados: number;
  movimentacoes_por_categoria: CategoryMovementTotal[];
  valor_estoque_custo: number;
  valor_estoque_venda: number;
  itens_estoque_baixo: number;
  estoque_baixo: {
    id: number;
    nome: string;
    quantidade: number;
    limite_minimo: number;
  }[];
}
