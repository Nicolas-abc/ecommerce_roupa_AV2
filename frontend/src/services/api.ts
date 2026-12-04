const configuredApiUrl = import.meta.env.VITE_API_URL?.trim();
const API_URL = (configuredApiUrl || (import.meta.env.DEV ? 'http://localhost:3333/api' : ''))
  .replace(/\/+$/, '');

if (!API_URL) {
  throw new Error('Configure VITE_API_URL com o endereço da API antes do build de produção.');
}

const TOKEN_KEY = 'atelier_admin_token';

export interface VarianteProduto {
  id: string;
  sku: string;
  cor: string;
  tamanho: string;
  quantidadeEstoque: number;
  imagemUrl?: string | null;
  produtoId: number;
}

export interface Produto {
  id: number;
  nome: string;
  descricao?: string | null;
  precoBase: number | string;
  categoria: string;
  composicaoTextil?: string | null;
  imagemUrl?: string | null;
  ativo: boolean;
  criadoEm: string;
  variantes: VarianteProduto[];
}

export interface ItemPedido {
  id: number;
  pedidoId: number;
  varianteSku: string;
  nomeProduto: string;
  cor: string;
  tamanho: string;
  quantidade: number;
  precoUnitario: number | string;
}

export interface SolicitacaoTroca {
  id: number;
  pedidoId: number;
  motivo: string;
  acaoDesejada: string;
  codigoPostagem: string;
  criadoEm: string;
}

export interface Pedido {
  id: number;
  clienteNome: string;
  clienteEmail: string;
  clienteCpf: string;
  metodoPagamento: string;
  status: string;
  valorTotal: number | string;
  entregueEm?: string | null;
  criadoEm: string;
  itens: ItemPedido[];
  solicitacoesTroca: SolicitacaoTroca[];
}

function getAdminHeaders(): Record<string, string> {
  const token = sessionStorage.getItem(TOKEN_KEY) || '';
  return {
    'Content-Type': 'application/json',
    'x-admin-token': token,
  };
}

async function handleResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || err.erro || err.message || `Erro HTTP ${res.status}`);
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

export const api = {
  // Autenticação Admin
  async loginAdmin(email: string, senha: string): Promise<{ token: string; usuario: string }> {
    const res = await fetch(`${API_URL}/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, senha }),
    });
    const data = await handleResponse<{ token: string; usuario: string }>(res);
    sessionStorage.setItem(TOKEN_KEY, data.token);
    return data;
  },

  logoutAdmin() {
    const token = sessionStorage.getItem(TOKEN_KEY) || '';
    sessionStorage.removeItem(TOKEN_KEY);
    void fetch(`${API_URL}/admin/logout`, {
      method: 'POST',
      headers: { 'x-admin-token': token },
    }).catch(() => undefined);
  },

  isAdminAutenticado(): boolean {
    return Boolean(sessionStorage.getItem(TOKEN_KEY));
  },

  // Catálogo e Variantes
  async listarProdutos(): Promise<Produto[]> {
    const res = await fetch(`${API_URL}/produtos`);
    return handleResponse<Produto[]>(res);
  },

  async criarProduto(dados: {
    nome: string;
    descricao?: string;
    precoBase: number;
    categoria: string;
    composicaoTextil?: string;
    variantes: Array<{
      sku: string;
      cor: string;
      tamanho: string;
      quantidadeEstoque: number;
      imagemUrl?: string;
    }>;
  }, imagem?: File) {
    const formData = new FormData();
    formData.append('nome', dados.nome);
    formData.append('precoBase', String(dados.precoBase));
    formData.append('categoria', dados.categoria);
    formData.append('variantes', JSON.stringify(dados.variantes));
    if (dados.descricao) formData.append('descricao', dados.descricao);
    if (dados.composicaoTextil) formData.append('composicaoTextil', dados.composicaoTextil);
    if (imagem) formData.append('imagem', imagem);

    const res = await fetch(`${API_URL}/produtos`, {
      method: 'POST',
      headers: { 'x-admin-token': sessionStorage.getItem(TOKEN_KEY) || '' },
      body: formData,
    });
    return handleResponse(res);
  },

  async adicionarVariante(
    produtoId: number,
    dados: {
      sku: string;
      cor: string;
      tamanho: string;
      quantidadeEstoque: number;
      imagemUrl?: string;
    }
  ): Promise<VarianteProduto> {
    const res = await fetch(`${API_URL}/produtos/${produtoId}/variantes`, {
      method: 'POST',
      headers: getAdminHeaders(),
      body: JSON.stringify(dados),
    });
    return handleResponse<VarianteProduto>(res);
  },

  async atualizarEstoque(sku: string, quantidadeEstoque: number): Promise<VarianteProduto> {
    const res = await fetch(`${API_URL}/produtos/variantes/${encodeURIComponent(sku)}/estoque`, {
      method: 'PATCH',
      headers: getAdminHeaders(),
      body: JSON.stringify({ quantidadeEstoque }),
    });
    return handleResponse<VarianteProduto>(res);
  },

  async removerProduto(id: number): Promise<void> {
    const res = await fetch(`${API_URL}/produtos/${id}`, {
      method: 'DELETE',
      headers: getAdminHeaders(),
    });
    return handleResponse<void>(res);
  },

// Pedidos e Trocas (CDC 7 dias)
  async listarPedidos(): Promise<Pedido[]> {
    const res = await fetch(`${API_URL}/pedidos`, {
      headers: getAdminHeaders(),
    });
    return handleResponse<Pedido[]>(res);
  },

  async criarPedido(dados: {
    clienteNome: string;
    clienteEmail: string;
    clienteCpf: string;
    metodoPagamento: string;
    itens: Array<{ varianteSku: string; quantidade: number }>;
  }): Promise<Pedido> {
    const res = await fetch(`${API_URL}/pedidos`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(dados),
    });
    return handleResponse<Pedido>(res);
  },

  async marcarEntregue(pedidoId: number): Promise<Pedido> {
    const res = await fetch(`${API_URL}/pedidos/${pedidoId}/entregar`, {
      method: 'PATCH',
      headers: getAdminHeaders(),
    });
    return handleResponse<Pedido>(res);
  },

  async solicitarTroca(dados: {
    pedidoId: number;
    motivo: string;
    acaoDesejada: string;
  }): Promise<SolicitacaoTroca> {
    const res = await fetch(`${API_URL}/trocas`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(dados),
    });
    return handleResponse<SolicitacaoTroca>(res);
  },
};