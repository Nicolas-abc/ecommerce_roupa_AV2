import React, { useEffect, useMemo, useRef, useState } from 'react';
import { api, type Pedido, type Produto, type VarianteProduto } from './services/api';

// ============================================================================
// 1. TIPOS E UTILITÁRIOS GERAIS
// ============================================================================
interface ItemSacola {
  produtoId: number;
  nomeProduto: string;
  precoUnitario: number;
  variante: VarianteProduto;
  quantidade: number;
  imagemCapa?: string | null;
}

const FALLBACK_IMG =
  'https://images.unsplash.com/photo-1523381210434-271e8be1f52b?auto=format&fit=crop&w=800&q=80';

function formatarMoeda(valor: number | string) {
  return Number(valor).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export function App() {
  // ==========================================================================
  // 2. CONTROLE DE ROTAS E NAVEGAÇÃO (VITRINE PÚBLICA VS. PORTAL /ADMIN)
  // ==========================================================================
  const isRotaAdmin = () =>
    window.location.pathname.startsWith('/admin') ||
    window.location.hostname.startsWith('admin.');

  const [abaAtiva, setAbaAtiva] = useState<'vitrine' | 'trocas' | 'admin'>(() =>
    isRotaAdmin() ? 'admin' : 'vitrine'
  );

  // ==========================================================================
  // 3. ESTADOS GLOBAIS DA APLICAÇÃO
  // ==========================================================================
  const [produtos, setProdutos] = useState<Produto[]>([]);
  const [pedidos, setPedidos] = useState<Pedido[]>([]);
  const [erroHistoricoVendas, setErroHistoricoVendas] = useState<string | null>(null);
  const [filtroStatusVendas, setFiltroStatusVendas] = useState<
    'TODOS' | 'PENDENTE_PAGAMENTO' | 'PAGO' | 'ENTREGUE' | 'TROCA_SOLICITADA'
  >('TODOS');
  const [buscaVenda, setBuscaVenda] = useState('');
  const [dataInicialVendas, setDataInicialVendas] = useState('');
  const [dataFinalVendas, setDataFinalVendas] = useState('');
  const [abaAdmin, setAbaAdmin] = useState<'catalogo' | 'vendas'>('catalogo');
  const [pedidoExpandidoId, setPedidoExpandidoId] = useState<number | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [notificacao, setNotificacao] = useState<{ tipo: 'ok' | 'erro'; texto: string } | null>(
    null
  );

  // Filtros e Seleção de Variantes na Vitrine
  const [categoriaFiltro, setCategoriaFiltro] = useState('Todas');
  const [busca, setBusca] = useState('');
  const [selecaoCard, setSelecaoCard] = useState<
    Record<number, { cor?: string; tamanho?: string }>
  >({});
  const [produtoModal, setProdutoModal] = useState<Produto | null>(null);

  // Sacola de Compras e Checkout
  const [sacolaAberta, setSacolaAberta] = useState(false);
  const [sacola, setSacola] = useState<ItemSacola[]>([]);
  const [checkoutAberto, setCheckoutAberto] = useState(false);
  const [clienteNome, setClienteNome] = useState('');
  const [clienteEmail, setClienteEmail] = useState('');
  const [clienteCpf, setClienteCpf] = useState('');
  const [metodoPagamento, setMetodoPagamento] = useState('PIX');
  const [processandoPedido, setProcessandoPedido] = useState(false);

  // Portal de Trocas e Devoluções (CDC Art. 49 - 7 Dias)
  const [trocaPedidoId, setTrocaPedidoId] = useState('');
  const [trocaAcao, setTrocaAcao] = useState('TROCA_TAMANHO');
  const [trocaMotivo, setTrocaMotivo] = useState('');
  const [protocoloTroca, setProtocoloTroca] = useState<string | null>(null);

  // Autenticação do Painel Lojista (/admin)
  const [adminLogado, setAdminLogado] = useState<boolean>(() => api.isAdminAutenticado());
  const [loginEmail, setLoginEmail] = useState('');
  const [loginSenha, setLoginSenha] = useState('');
  const [autenticando, setAutenticando] = useState(false);

  // Formulário Admin: Cadastrar Novo Produto
  const [novoNome, setNovoNome] = useState('');
  const [novoPreco, setNovoPreco] = useState('');
  const [novaCategoria, setNovaCategoria] = useState('Camisas & Tops');
  const [novaComposicao, setNovaComposicao] = useState('');
  const [novaDescricao, setNovaDescricao] = useState('');
  const [novaImagemArquivo, setNovaImagemArquivo] = useState<File | null>(null);
  const novaImagemPreview = useMemo(
    () => (novaImagemArquivo ? URL.createObjectURL(novaImagemArquivo) : null),
    [novaImagemArquivo]
  );
  const [salvandoProduto, setSalvandoProduto] = useState(false);
  const imagemInputRef = useRef<HTMLInputElement>(null);
  const [novasVariantes, setNovasVariantes] = useState([
    { sku: '', cor: 'Off-White', tamanho: 'M', quantidadeEstoque: 10, imagemUrl: '' },
  ]);

  // Modal Admin: Adicionar Nova Variante (SKU) a Produto Existente
  const [produtoParaVariante, setProdutoParaVariante] = useState<Produto | null>(null);
  const [varSku, setVarSku] = useState('');
  const [varCor, setVarCor] = useState('');
  const [varTamanho, setVarTamanho] = useState('M');
  const [varEstoque, setVarEstoque] = useState('8');
  const [varImagem, setVarImagem] = useState('');

  // ==========================================================================
  // 4. CARREGAMENTO DE DADOS, NOTIFICAÇÕES E HISTÓRICO DO NAVEGADOR
  // ==========================================================================
  const avisar = (tipo: 'ok' | 'erro', texto: string) => {
    setNotificacao({ tipo, texto });
    setTimeout(() => setNotificacao(null), 5000);
  };

  const carregarDados = async () => {
    try {
      setCarregando(true);
      const [listaProdutos, listaPedidos] = await Promise.all([
        api.listarProdutos(),
        api.isAdminAutenticado()
          ? api.listarPedidos()
              .then((resultado) => {
                setErroHistoricoVendas(null);
                return resultado;
              })
              .catch((error: unknown) => {
                console.error('Não foi possível carregar o histórico de vendas:', error);
                setErroHistoricoVendas(
                  error instanceof Error ? error.message : 'Erro ao carregar vendas.'
                );
                return [] as Pedido[];
              })
          : Promise.resolve([] as Pedido[]),
      ]);
      setProdutos(listaProdutos);
      setPedidos(listaPedidos);
    } catch (err: any) {
      avisar('erro', err.message || 'Erro ao conectar com o servidor.');
    } finally {
      setCarregando(false);
    }
  };

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void carregarDados();
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!novaImagemPreview) return;
    return () => URL.revokeObjectURL(novaImagemPreview);
  }, [novaImagemPreview]);

  useEffect(() => {
    const onPopState = () => {
      setAbaAtiva(isRotaAdmin() ? 'admin' : 'vitrine');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // ==========================================================================
  // 5. FILTROS DA VITRINE E KPIS EXECUTIVOS DO ADMIN
  // ==========================================================================
  const categorias = useMemo(() => {
    const unicas = Array.from(new Set(produtos.map((p) => p.categoria)));
    return ['Todas', ...unicas];
  }, [produtos]);

  const produtosFiltrados = useMemo(() => {
    return produtos.filter((p) => {
      const bateCat = categoriaFiltro === 'Todas' || p.categoria === categoriaFiltro;
      const termo = busca.toLowerCase().trim();
      const bateBusca =
        !termo ||
        p.nome.toLowerCase().includes(termo) ||
        (p.composicaoTextil || '').toLowerCase().includes(termo) ||
        p.categoria.toLowerCase().includes(termo);
      return bateCat && bateBusca;
    });
  }, [produtos, categoriaFiltro, busca]);

  const kpis = useMemo(() => {
    const faturamento = pedidos.reduce((acc, p) => acc + Number(p.valorTotal), 0);
    const totalPecas = produtos.reduce(
      (acc, p) => acc + p.variantes.reduce((s, v) => s + v.quantidadeEstoque, 0),
      0
    );
    const criticos = produtos.reduce(
      (acc, p) => acc + p.variantes.filter((v) => v.quantidadeEstoque <= 3).length,
      0
    );
    return {
      faturamento,
      totalPedidos: pedidos.length,
      totalPecas,
      criticos,
    };
  }, [pedidos, produtos]);

  const vendasFiltradas = useMemo(() => {
    const termo = buscaVenda.trim().toLocaleLowerCase('pt-BR');
    return pedidos.filter((pedido) => {
      const correspondeStatus =
        filtroStatusVendas === 'TODOS' || pedido.status === filtroStatusVendas;
      const criadaEm = new Date(pedido.criadoEm);
      const dataVenda = `${criadaEm.getFullYear()}-${String(criadaEm.getMonth() + 1).padStart(2, '0')}-${String(criadaEm.getDate()).padStart(2, '0')}`;
      const correspondeData =
        (!dataInicialVendas || dataVenda >= dataInicialVendas) &&
        (!dataFinalVendas || dataVenda <= dataFinalVendas);
      const correspondeBusca =
        !termo ||
        String(pedido.id).includes(termo) ||
        pedido.clienteNome.toLocaleLowerCase('pt-BR').includes(termo) ||
        pedido.clienteEmail.toLocaleLowerCase('pt-BR').includes(termo);
      return correspondeStatus && correspondeData && correspondeBusca;
    });
  }, [pedidos, filtroStatusVendas, buscaVenda, dataInicialVendas, dataFinalVendas]);

  // ==========================================================================
  // 6. AÇÕES DO CLIENTE (SELEÇÃO DE GRADE, SACOLA, CHECKOUT E TROCAS)
  // ==========================================================================
  const obterVarianteAtiva = (produto: Produto): VarianteProduto | undefined => {
    const sel = selecaoCard[produto.id] || {};
    const corAlvo = sel.cor || produto.variantes[0]?.cor;
    const tamAlvo =
      sel.tamanho ||
      produto.variantes.find((v) => v.cor === corAlvo && v.quantidadeEstoque > 0)?.tamanho ||
      produto.variantes.find((v) => v.cor === corAlvo)?.tamanho;

    return (
      produto.variantes.find((v) => v.cor === corAlvo && v.tamanho === tamAlvo) ||
      produto.variantes[0]
    );
  };

  const adicionarNaSacola = (produto: Produto) => {
    const variante = obterVarianteAtiva(produto);
    if (!variante || variante.quantidadeEstoque <= 0) {
      avisar('erro', 'Esta combinação de cor e tamanho está esgotada.');
      return;
    }

    setSacola((prev) => {
      const idx = prev.findIndex((i) => i.variante.sku === variante.sku);
      if (idx >= 0) {
        const atual = prev[idx];
        if (atual.quantidade + 1 > variante.quantidadeEstoque) {
          avisar('erro', `Limite máximo de estoque atingido (${variante.quantidadeEstoque} un.).`);
          return prev;
        }
        const copia = [...prev];
        copia[idx] = { ...atual, quantidade: atual.quantidade + 1 };
        return copia;
      }
      return [
        ...prev,
        {
          produtoId: produto.id,
          nomeProduto: produto.nome,
          precoUnitario: Number(produto.precoBase),
          variante,
          quantidade: 1,
          imagemCapa: variante.imagemUrl || produto.imagemUrl,
        },
      ];
    });
    setProdutoModal(null);
    setSacolaAberta(true);
  };

  const alterarQtdSacola = (sku: string, delta: number) => {
    setSacola((prev) =>
      prev
        .map((item) => {
          if (item.variante.sku !== sku) return item;
          const novaQtd = item.quantidade + delta;
          if (novaQtd > item.variante.quantidadeEstoque) {
            avisar('erro', `Estoque máximo disponível: ${item.variante.quantidadeEstoque} un.`);
            return item;
          }
          return { ...item, quantidade: novaQtd };
        })
        .filter((item) => item.quantidade > 0)
    );
  };

  const subtotalSacola = sacola.reduce((acc, i) => acc + i.precoUnitario * i.quantidade, 0);
  const freteSacola = subtotalSacola === 0 || subtotalSacola >= 299 ? 0 : 24.9;
  const totalSacola = subtotalSacola + freteSacola;

  const finalizarCompra = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sacola.length === 0) return;

    try {
      setProcessandoPedido(true);
      const pedido = await api.criarPedido({
        clienteNome,
        clienteEmail,
        clienteCpf,
        metodoPagamento,
        itens: sacola.map((i) => ({
          varianteSku: i.variante.sku,
          quantidade: i.quantidade,
        })),
      });
      setSacola([]);
      setCheckoutAberto(false);
      setSacolaAberta(false);
      setClienteNome('');
      setClienteEmail('');
      setClienteCpf('');
      await carregarDados();
      avisar(
        'ok',
        `Pedido #${pedido.id} confirmado na simulação acadêmica. Nenhum pagamento real foi processado.`
      );
    } catch (err: any) {
      avisar('erro', err.message);
    } finally {
      setProcessandoPedido(false);
    }
  };

  const handleSolicitarTroca = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await api.solicitarTroca({
        pedidoId: Number(trocaPedidoId),
        motivo: trocaMotivo,
        acaoDesejada: trocaAcao,
      });
      setProtocoloTroca(res.codigoPostagem);
      setTrocaMotivo('');
      await carregarDados();
      avisar('ok', 'Solicitação registrada dentro do prazo legal de 7 dias (CDC Art. 49).');
    } catch (err: any) {
      avisar('erro', err.message);
    }
  };

  // ==========================================================================
  // 7. AÇÕES DO ADMINISTRADOR (LOGIN, CATÁLOGO, ESTOQUE E ENTREGAS)
  // ==========================================================================
  const handleLoginAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setAutenticando(true);
      await api.loginAdmin(loginEmail, loginSenha);
      setAdminLogado(true);
      setLoginSenha('');
      await carregarDados();
      avisar('ok', 'Acesso administrativo liberado.');
    } catch (err: any) {
      avisar('erro', err.message);
    } finally {
      setAutenticando(false);
    }
  };

  const handleLogoutAdmin = () => {
    api.logoutAdmin();
    setAdminLogado(false);
    setPedidos([]);
    window.history.pushState({}, '', '/');
    setAbaAtiva('vitrine');
    avisar('ok', 'Sessão administrativa encerrada.');
  };

  const handleCriarProduto = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSalvandoProduto(true);
      await api.criarProduto({
        nome: novoNome,
        precoBase: Number(novoPreco),
        categoria: novaCategoria,
        composicaoTextil: novaComposicao || undefined,
        descricao: novaDescricao || undefined,
        variantes: novasVariantes.map((v) => ({
          ...v,
          sku: v.sku.trim().toUpperCase(),
          quantidadeEstoque: Number(v.quantidadeEstoque),
          imagemUrl: v.imagemUrl || undefined,
        })),
      }, novaImagemArquivo || undefined);
      setNovoNome('');
      setNovoPreco('');
      setNovaComposicao('');
      setNovaDescricao('');
      setNovaImagemArquivo(null);
      if (imagemInputRef.current) imagemInputRef.current.value = '';
      setNovasVariantes([
        { sku: '', cor: 'Off-White', tamanho: 'M', quantidadeEstoque: 10, imagemUrl: '' },
      ]);
      await carregarDados();
      avisar('ok', 'Peça cadastrada no catálogo com sucesso!');
    } catch (err: any) {
      avisar('erro', err.message);
    } finally {
      setSalvandoProduto(false);
    }
  };

  const handleAdicionarVariante = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!produtoParaVariante) return;
    try {
      await api.adicionarVariante(produtoParaVariante.id, {
        sku: varSku.trim().toUpperCase(),
        cor: varCor,
        tamanho: varTamanho,
        quantidadeEstoque: Number(varEstoque),
        imagemUrl: varImagem || undefined,
      });
      setProdutoParaVariante(null);
      setVarSku('');
      setVarCor('');
      setVarImagem('');
      await carregarDados();
      avisar('ok', 'Nova variante adicionada ao produto!');
    } catch (err: any) {
      avisar('erro', err.message);
    }
  };

  const handleAjustarEstoque = async (sku: string, novaQtd: number) => {
    if (novaQtd < 0) return;
    try {
      await api.atualizarEstoque(sku, novaQtd);
      await carregarDados();
    } catch (err: any) {
      avisar('erro', err.message);
    }
  };

  const handleExcluirProduto = async (produto: Produto) => {
    if (!window.confirm(`Remover "${produto.nome}" do catálogo?`)) return;
    try {
      await api.removerProduto(produto.id);
      await carregarDados();
      avisar('ok', 'Produto removido do catálogo.');
    } catch (err: any) {
      avisar('erro', err.message);
    }
  };

  const handleMarcarEntregue = async (pedidoId: number) => {
    try {
      await api.marcarEntregue(pedidoId);
      await carregarDados();
      avisar('ok', `Pedido #${pedidoId} marcado como ENTREGUE. Prazo CDC de 7 dias iniciado.`);
    } catch (err: any) {
      avisar('erro', err.message);
    }
  };

  // ==========================================================================
  // 8. INTERFACE VISUAL (JSX)
  // ==========================================================================
  return (
    <div className="min-h-screen bg-stone-50 text-stone-900 font-sans">
      {/* --------------------------------------------------------------------
          8.1 CABEÇALHO INTELIGENTE (VITRINE PÚBLICA VS. SESSÃO DO LOJISTA)
         -------------------------------------------------------------------- */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-stone-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-8">
            <button
              onClick={() => {
                if (!adminLogado) window.history.pushState({}, '', '/');
                setAbaAtiva('vitrine');
              }}
              className="text-xl tracking-[0.22em] font-semibold uppercase text-stone-950"
            >
              ATELIER MODA
            </button>
            <nav className="hidden md:flex items-center gap-6 text-sm">
              <button
                onClick={() => {
                  if (!adminLogado) window.history.pushState({}, '', '/');
                  setAbaAtiva('vitrine');
                }}
                className={`pb-1 border-b-2 transition ${
                  abaAtiva === 'vitrine'
                    ? 'border-stone-900 font-medium text-stone-950'
                    : 'border-transparent text-stone-500 hover:text-stone-900'
                }`}
              >
                Coleção
              </button>
              <button
                onClick={() => {
                  if (!adminLogado) window.history.pushState({}, '', '/');
                  setAbaAtiva('trocas');
                }}
                className={`pb-1 border-b-2 transition ${
                  abaAtiva === 'trocas'
                    ? 'border-stone-900 font-medium text-stone-950'
                    : 'border-transparent text-stone-500 hover:text-stone-900'
                }`}
              >
                Trocas & Devoluções (7 Dias)
              </button>

              {adminLogado && (
                <button
                  onClick={() => {
                    window.history.pushState({}, '', '/admin');
                    setAbaAtiva('admin');
                  }}
                  className={`pb-1 border-b-2 transition ${
                    abaAtiva === 'admin'
                      ? 'border-amber-700 font-semibold text-amber-800'
                      : 'border-transparent text-amber-700 hover:text-amber-900'
                  }`}
                >
                  ← Voltar ao Painel Lojista
                </button>
              )}
            </nav>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex md:hidden gap-2 text-xs">
              <button
                onClick={() => setAbaAtiva('vitrine')}
                className="px-2.5 py-1 rounded bg-stone-100"
              >
                Loja
              </button>
              <button
                onClick={() => setAbaAtiva('trocas')}
                className="px-2.5 py-1 rounded bg-stone-100"
              >
                Trocas
              </button>
              {adminLogado && (
                <button
                  onClick={() => setAbaAtiva('admin')}
                  className="px-2.5 py-1 rounded bg-amber-100 text-amber-900 font-medium"
                >
                  Painel
                </button>
              )}
            </div>
            <button
              onClick={() => setSacolaAberta(true)}
              className="px-4 py-2 rounded-full bg-stone-900 text-white text-xs uppercase tracking-wider font-medium hover:bg-stone-800 transition"
            >
              Sacola ({sacola.reduce((s, i) => s + i.quantidade, 0)})
            </button>
          </div>
        </div>
      </header>

      {/* --------------------------------------------------------------------
          8.2 BANNER DE FEEDBACK (SUCESSO / ERRO)
         -------------------------------------------------------------------- */}
      {notificacao && (
        <div
          className={`max-w-7xl mx-auto mt-4 px-4 sm:px-6 ${
            notificacao.tipo === 'ok' ? 'text-emerald-900' : 'text-rose-900'
          }`}
        >
          <div
            className={`p-3.5 rounded-lg border text-sm flex justify-between items-center ${
              notificacao.tipo === 'ok'
                ? 'bg-emerald-50 border-emerald-200'
                : 'bg-rose-50 border-rose-200'
            }`}
          >
            <span>{notificacao.texto}</span>
            <button onClick={() => setNotificacao(null)} className="font-bold px-2">
              ×
            </button>
          </div>
        </div>
      )}

      {/* --------------------------------------------------------------------
          8.3 ABA 1: VITRINE EDITORIAL DO CLIENTE (/)
         -------------------------------------------------------------------- */}
      {abaAtiva === 'vitrine' && (
        <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
          <section className="rounded-2xl bg-stone-900 text-stone-50 p-8 sm:p-12 mb-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div className="max-w-xl">
              <p className="text-xs uppercase tracking-[0.25em] text-stone-400 mb-2">
                Coleção Essencial • Produção Própria
              </p>
              <h1 className="text-3xl sm:text-4xl font-light tracking-tight mb-3">
                Alfaiataria contemporânea & tecidos naturais.
              </h1>
              <p className="text-sm text-stone-300 leading-relaxed">
                Frete grátis nas compras acima de R$ 299,00 e primeira troca garantida em até 7
                dias corridos após o recebimento.
              </p>
            </div>
            <div className="w-full md:w-72">
              <input
                type="text"
                placeholder="Buscar peça ou tecido (ex: Linho)..."
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                className="w-full px-4 py-2.5 rounded-lg bg-stone-800 border border-stone-700 text-sm text-white placeholder-stone-400 focus:outline-none focus:border-stone-400"
              />
            </div>
          </section>

          <div className="flex flex-wrap items-center gap-2 mb-8">
            {categorias.map((cat) => (
              <button
                key={cat}
                onClick={() => setCategoriaFiltro(cat)}
                className={`px-4 py-1.5 rounded-full text-xs uppercase tracking-wider transition ${
                  categoriaFiltro === cat
                    ? 'bg-stone-900 text-white'
                    : 'bg-white border border-stone-200 text-stone-600 hover:border-stone-400'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {carregando ? (
            <p className="text-stone-500 text-sm">Carregando coleção...</p>
          ) : produtosFiltrados.length === 0 ? (
            <div className="bg-white border border-stone-200 rounded-xl p-12 text-center">
              <p className="text-stone-600">
                Nenhuma peça encontrada no catálogo no momento.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
              {produtosFiltrados.map((produto) => {
                const varianteAtiva = obterVarianteAtiva(produto);
                const coresDisponiveis = Array.from(
                  new Set(produto.variantes.map((v) => v.cor))
                );
                const corSelecionada = varianteAtiva?.cor || coresDisponiveis[0];
                const tamanhosDaCor = produto.variantes.filter((v) => v.cor === corSelecionada);
                const fotoExibida =
                  varianteAtiva?.imagemUrl || produto.imagemUrl || FALLBACK_IMG;

                return (
                  <article
                    key={produto.id}
                    className="group bg-white border border-stone-200 rounded-xl overflow-hidden flex flex-col justify-between hover:shadow-md transition"
                  >
                    <div>
                      <div
                        onClick={() => setProdutoModal(produto)}
                        className="relative aspect-[4/5] bg-stone-100 overflow-hidden cursor-pointer"
                      >
                        <img
                          src={fotoExibida}
                          alt={produto.nome}
                          onError={(e) => {
                            (e.currentTarget as HTMLImageElement).src = FALLBACK_IMG;
                          }}
                          className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                        />
                        <span className="absolute top-3 left-3 bg-white/90 backdrop-blur px-2.5 py-1 rounded text-[11px] uppercase tracking-wider text-stone-700">
                          {produto.categoria}
                        </span>
                        {varianteAtiva &&
                          varianteAtiva.quantidadeEstoque > 0 &&
                          varianteAtiva.quantidadeEstoque <= 3 && (
                            <span className="absolute bottom-3 left-3 bg-amber-900/90 text-white px-2.5 py-1 rounded text-[11px]">
                              Últimas {varianteAtiva.quantidadeEstoque} un.
                            </span>
                          )}
                      </div>

                      <div className="p-5">
                        <div className="flex justify-between items-start gap-2 mb-1">
                          <h2
                            onClick={() => setProdutoModal(produto)}
                            className="font-medium text-stone-900 cursor-pointer hover:underline"
                          >
                            {produto.nome}
                          </h2>
                          <span className="font-semibold text-stone-950 whitespace-nowrap">
                            {formatarMoeda(produto.precoBase)}
                          </span>
                        </div>
                        {produto.composicaoTextil && (
                          <p className="text-xs text-stone-500 mb-4">
                            {produto.composicaoTextil}
                          </p>
                        )}

                        <div className="mb-3">
                          <span className="block text-[11px] uppercase tracking-wider text-stone-400 mb-1.5">
                            Cor: <strong className="text-stone-700">{corSelecionada}</strong>
                          </span>
                          <div className="flex flex-wrap gap-1.5">
                            {coresDisponiveis.map((cor) => (
                              <button
                                key={cor}
                                type="button"
                                onClick={() =>
                                  setSelecaoCard((prev) => ({
                                    ...prev,
                                    [produto.id]: { cor, tamanho: undefined },
                                  }))
                                }
                                className={`px-2.5 py-1 rounded text-xs border transition ${
                                  corSelecionada === cor
                                    ? 'border-stone-900 bg-stone-900 text-white'
                                    : 'border-stone-200 text-stone-700 hover:border-stone-400'
                                }`}
                              >
                                {cor}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div>
                          <div className="flex justify-between items-center mb-1.5">
                            <span className="text-[11px] uppercase tracking-wider text-stone-400">
                              Tamanho
                            </span>
                            <button
                              type="button"
                              onClick={() => setProdutoModal(produto)}
                              className="text-[11px] underline text-stone-500 hover:text-stone-900"
                            >
                              Guia de medidas
                            </button>
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {tamanhosDaCor.map((v) => {
                              const esgotado = v.quantidadeEstoque <= 0;
                              const selecionado = varianteAtiva?.id === v.id;
                              return (
                                <button
                                  key={v.id}
                                  type="button"
                                  disabled={esgotado}
                                  onClick={() =>
                                    setSelecaoCard((prev) => ({
                                      ...prev,
                                      [produto.id]: { cor: corSelecionada, tamanho: v.tamanho },
                                    }))
                                  }
                                  className={`w-10 h-9 rounded text-xs font-medium border transition ${
                                    esgotado
                                      ? 'border-stone-100 bg-stone-50 text-stone-300 line-through cursor-not-allowed'
                                      : selecionado
                                        ? 'border-stone-900 bg-stone-900 text-white'
                                        : 'border-stone-200 text-stone-800 hover:border-stone-900'
                                  }`}
                                >
                                  {v.tamanho}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="px-5 pb-5">
                      <button
                        type="button"
                        disabled={!varianteAtiva || varianteAtiva.quantidadeEstoque <= 0}
                        onClick={() => adicionarNaSacola(produto)}
                        className="w-full py-2.5 rounded-lg bg-stone-900 text-white text-xs uppercase tracking-widest font-medium hover:bg-stone-800 disabled:bg-stone-300 transition"
                      >
                        {!varianteAtiva || varianteAtiva.quantidadeEstoque <= 0
                          ? 'Esgotado'
                          : 'Adicionar à Sacola'}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </main>
      )}

      {/* --------------------------------------------------------------------
          8.4 ABA 2: PORTAL DE TROCAS E DEVOLUÇÕES (CDC ART. 49)
         -------------------------------------------------------------------- */}
      {abaAtiva === 'trocas' && (
        <main className="max-w-2xl mx-auto px-4 sm:px-6 py-12">
          <div className="bg-white border border-stone-200 rounded-2xl p-8">
            <span className="text-xs uppercase tracking-[0.2em] text-stone-400">
              Autoatendimento Pós-Venda
            </span>
            <h1 className="text-2xl font-light mt-1 mb-2">Troca ou Devolução (CDC 7 Dias)</h1>
            <p className="text-sm text-stone-600 mb-6">
              Conforme o Art. 49 do Código de Defesa do Consumidor, você pode solicitar troca de
              tamanho ou reembolso integral em até 7 dias corridos após a entrega confirmada.
            </p>

            <form onSubmit={handleSolicitarTroca} className="space-y-4">
              <div>
                <label className="block text-xs uppercase tracking-wider text-stone-500 mb-1">
                  Número do Pedido
                </label>
                <input
                  type="number"
                  required
                  placeholder="Ex: 1"
                  value={trocaPedidoId}
                  onChange={(e) => setTrocaPedidoId(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-stone-300 rounded-lg text-sm"
                />
              </div>

              <div>
                <label className="block text-xs uppercase tracking-wider text-stone-500 mb-1">
                  O que você deseja?
                </label>
                <select
                  value={trocaAcao}
                  onChange={(e) => setTrocaAcao(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-stone-300 rounded-lg text-sm bg-white"
                >
                  <option value="TROCA_TAMANHO">Trocar por outro tamanho ou cor</option>
                  <option value="VALE_COMPRAS">Gerar Vale-Compras na loja</option>
                  <option value="REEMBOLSO">Devolução com estorno integral</option>
                </select>
              </div>

              <div>
                <label className="block text-xs uppercase tracking-wider text-stone-500 mb-1">
                  Motivo da solicitação
                </label>
                <textarea
                  required
                  rows={3}
                  placeholder="Ex: Ficou um pouco justa nos ombros, gostaria de trocar pelo tamanho G."
                  value={trocaMotivo}
                  onChange={(e) => setTrocaMotivo(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-stone-300 rounded-lg text-sm"
                />
              </div>

              <button
                type="submit"
                className="w-full py-3 bg-stone-900 text-white rounded-lg text-xs uppercase tracking-widest font-medium hover:bg-stone-800"
              >
                Gerar Autorização de Postagem
              </button>
            </form>

            {protocoloTroca && (
              <div className="mt-6 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-950">
                <p className="text-xs uppercase tracking-wider font-semibold">
                  Logística Reversa Autorizada
                </p>
                <p className="text-sm mt-1">
                  Apresente o código abaixo em qualquer agência dos Correios sem custo:
                </p>
                <p className="mt-2 font-mono text-lg font-bold tracking-wider bg-white px-3 py-2 rounded border border-emerald-300 inline-block">
                  {protocoloTroca}
                </p>
              </div>
            )}
          </div>
        </main>
      )}

      {/* --------------------------------------------------------------------
          8.5 ABA 3A: TELA DE LOGIN RESTRITA DO LOJISTA (/admin)
         -------------------------------------------------------------------- */}
      {abaAtiva === 'admin' && !adminLogado && (
        <main className="max-w-md mx-auto px-4 sm:px-6 py-16">
          <div className="bg-white border border-stone-200 rounded-2xl p-8 shadow-sm">
            <span className="text-xs uppercase tracking-[0.2em] text-stone-400">
              Área Restrita
            </span>
            <h1 className="text-2xl font-light mt-1 mb-2">Acesso ao Painel Lojista</h1>
            <p className="text-xs text-stone-500 mb-6">
              Identifique-se para gerenciar o catálogo, ajustar estoque por SKU e confirmar entregas.
            </p>

            <form onSubmit={handleLoginAdmin} className="space-y-4">
              <div>
                <label className="block text-xs uppercase tracking-wider text-stone-500 mb-1">
                  E-mail Administrativo
                </label>
                <input
                  type="email"
                  required
                  placeholder="admin@ateliermoda.com.br"
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-stone-300 rounded-lg text-sm"
                />
              </div>

              <div>
                <label className="block text-xs uppercase tracking-wider text-stone-500 mb-1">
                  Senha
                </label>
                <input
                  type="password"
                  required
                  placeholder="••••••••"
                  value={loginSenha}
                  onChange={(e) => setLoginSenha(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-stone-300 rounded-lg text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={autenticando}
                className="w-full py-3 bg-stone-900 text-white rounded-lg text-xs uppercase tracking-widest font-medium hover:bg-stone-800"
              >
                {autenticando ? 'Verificando...' : 'Entrar no Painel'}
              </button>
            </form>
          </div>
        </main>
      )}

      {/* --------------------------------------------------------------------
          8.6 ABA 3B: PAINEL ADMINISTRATIVO AUTENTICADO (/admin)
         -------------------------------------------------------------------- */}
      {abaAtiva === 'admin' && adminLogado && (
        <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
          <div className="flex justify-between items-center">
            <p className="text-xs uppercase tracking-wider text-stone-500">
              Sessão Administrativa Ativa
            </p>
            <button
              type="button"
              onClick={handleLogoutAdmin}
              className="px-3.5 py-1.5 rounded-lg border border-stone-300 text-xs text-stone-700 hover:bg-stone-100"
            >
              Sair do Admin
            </button>
          </div>

          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white p-5 rounded-xl border border-stone-200">
              <p className="text-xs uppercase tracking-wider text-stone-400">Faturamento Total</p>
              <p className="text-2xl font-semibold mt-1">{formatarMoeda(kpis.faturamento)}</p>
            </div>
            <div className="bg-white p-5 rounded-xl border border-stone-200">
              <p className="text-xs uppercase tracking-wider text-stone-400">Pedidos Realizados</p>
              <p className="text-2xl font-semibold mt-1">{kpis.totalPedidos}</p>
            </div>
            <div className="bg-white p-5 rounded-xl border border-stone-200">
              <p className="text-xs uppercase tracking-wider text-stone-400">Peças em Estoque</p>
              <p className="text-2xl font-semibold mt-1">{kpis.totalPecas} un.</p>
            </div>
            <div className="bg-white p-5 rounded-xl border border-stone-200">
              <p className="text-xs uppercase tracking-wider text-stone-400">
                SKUs Estoque Crítico (≤ 3)
              </p>
              <p
                className={`text-2xl font-semibold mt-1 ${
                  kpis.criticos > 0 ? 'text-amber-600' : 'text-emerald-600'
                }`}
              >
                {kpis.criticos}
              </p>
            </div>
          </section>

          <nav
            aria-label="Seções do painel administrativo"
            className="flex gap-2 border-b border-stone-200"
          >
            <button
              type="button"
              onClick={() => setAbaAdmin('catalogo')}
              aria-current={abaAdmin === 'catalogo' ? 'page' : undefined}
              className={`px-4 py-3 text-sm border-b-2 transition ${
                abaAdmin === 'catalogo'
                  ? 'border-stone-900 font-medium text-stone-950'
                  : 'border-transparent text-stone-500 hover:text-stone-900'
              }`}
            >
              Catálogo e Estoque
            </button>
            <button
              type="button"
              onClick={() => setAbaAdmin('vendas')}
              aria-current={abaAdmin === 'vendas' ? 'page' : undefined}
              className={`px-4 py-3 text-sm border-b-2 transition ${
                abaAdmin === 'vendas'
                  ? 'border-stone-900 font-medium text-stone-950'
                  : 'border-transparent text-stone-500 hover:text-stone-900'
              }`}
            >
              Vendas
              <span className="ml-2 rounded-full bg-stone-100 px-2 py-0.5 text-xs">
                {pedidos.length}
              </span>
            </button>
          </nav>

          <div
            className={
              abaAdmin === 'vendas'
                ? 'grid grid-cols-1 gap-8'
                : 'grid grid-cols-1 lg:grid-cols-12 gap-8'
            }
          >
            {abaAdmin === 'catalogo' && (
            <section className="lg:col-span-5 bg-white p-6 rounded-xl border border-stone-200 h-fit">
              <h2 className="text-lg font-medium mb-4">Cadastrar Nova Peça</h2>
              <form onSubmit={handleCriarProduto} className="space-y-3.5">
                <div>
                  <label className="block text-xs text-stone-500 mb-1">Nome da Peça *</label>
                  <input
                    required
                    placeholder="Ex: Camisa Linho Puro Corte Reto"
                    value={novoNome}
                    onChange={(e) => setNovoNome(e.target.value)}
                    className="w-full px-3 py-2 border border-stone-300 rounded-lg text-sm"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-stone-500 mb-1">Preço Base (R$) *</label>
                    <input
                      type="number"
                      step="0.01"
                      required
                      placeholder="249.90"
                      value={novoPreco}
                      onChange={(e) => setNovoPreco(e.target.value)}
                      className="w-full px-3 py-2 border border-stone-300 rounded-lg text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-stone-500 mb-1">Categoria *</label>
                    <select
                      value={novaCategoria}
                      onChange={(e) => setNovaCategoria(e.target.value)}
                      className="w-full px-3 py-2 border border-stone-300 rounded-lg text-sm bg-white"
                    >
                      <option>Camisas & Tops</option>
                      <option>Calças & Alfaiataria</option>
                      <option>Vestidos</option>
                      <option>Casacos & Blazers</option>
                      <option>Acessórios</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-stone-500 mb-1">Composição Têxtil</label>
                  <input
                    placeholder="Ex: 100% Linho • Lavagem delicada"
                    value={novaComposicao}
                    onChange={(e) => setNovaComposicao(e.target.value)}
                    className="w-full px-3 py-2 border border-stone-300 rounded-lg text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs text-stone-500 mb-1">Imagem do Produto</label>
                  <input
                    ref={imagemInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => {
                      const arquivo = e.currentTarget.files?.[0];
                      if (!arquivo) return;
                      if (!['image/jpeg', 'image/png', 'image/webp'].includes(arquivo.type)) {
                        e.currentTarget.value = '';
                        avisar('erro', 'Escolha uma imagem JPG, PNG ou WEBP.');
                        return;
                      }
                      if (arquivo.size > 5 * 1024 * 1024) {
                        e.currentTarget.value = '';
                        avisar('erro', 'A imagem deve ter no máximo 5 MB.');
                        return;
                      }
                      setNovaImagemArquivo(arquivo);
                    }}
                    className="w-full px-3 py-2 border border-stone-300 rounded-lg text-sm file:mr-3 file:rounded-md file:border-0 file:bg-stone-100 file:px-3 file:py-1.5 file:text-xs"
                  />
                  <p className="mt-1 text-[11px] text-stone-400">JPG, PNG ou WEBP • até 5 MB</p>
                  {novaImagemArquivo && (
                    <button
                      type="button"
                      onClick={() => {
                        setNovaImagemArquivo(null);
                        if (imagemInputRef.current) imagemInputRef.current.value = '';
                      }}
                      className="mt-1 text-xs text-rose-700 underline"
                    >
                      Remover imagem selecionada
                    </button>
                  )}
                </div>

                <div className="rounded-xl border border-stone-200 bg-stone-50 p-3">
                  <p className="mb-2 text-xs font-medium uppercase tracking-wider text-stone-500">
                    Prévia na vitrine
                  </p>
                  <article className="mx-auto max-w-[220px] overflow-hidden rounded-xl border border-stone-200 bg-white shadow-sm">
                    <div className="relative aspect-[4/5] overflow-hidden bg-stone-100">
                      <img
                        src={novaImagemPreview || FALLBACK_IMG}
                        alt={novoNome.trim() || 'Prévia da imagem do produto'}
                        className="h-full w-full object-cover"
                      />
                      <span className="absolute left-2 top-2 rounded bg-white/90 px-2 py-1 text-[10px] uppercase tracking-wider text-stone-700">
                        {novaCategoria}
                      </span>
                    </div>
                    <div className="p-3">
                      <h3 className="truncate text-sm font-medium text-stone-900">
                        {novoNome.trim() || 'Nome da peça'}
                      </h3>
                      <p className="mt-1 text-sm text-stone-600">
                        {formatarMoeda(Number(novoPreco) || 0)}
                      </p>
                      <p className="mt-1 truncate text-xs text-stone-400">
                        {novasVariantes[0]?.cor || 'Cor'} · {novasVariantes[0]?.tamanho || 'Tamanho'}
                      </p>
                    </div>
                  </article>
                </div>

                <div>
                  <label className="block text-xs text-stone-500 mb-1">Descrição</label>
                  <textarea
                    rows={2}
                    placeholder="Caimento leve, botões em madrepérola..."
                    value={novaDescricao}
                    onChange={(e) => setNovaDescricao(e.target.value)}
                    className="w-full px-3 py-2 border border-stone-300 rounded-lg text-sm"
                  />
                </div>

                <div className="pt-2 border-t border-stone-100">
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-xs font-medium uppercase tracking-wider text-stone-600">
                      Grade de Variantes (SKUs)
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setNovasVariantes((prev) => [
                          ...prev,
                          { sku: '', cor: 'Preto', tamanho: 'G', quantidadeEstoque: 5, imagemUrl: '' },
                        ])
                      }
                      className="text-xs underline text-stone-700 hover:text-stone-950"
                    >
                      + Adicionar SKU
                    </button>
                  </div>

                  <div className="space-y-2.5">
                    {novasVariantes.map((v, idx) => (
                      <div
                        key={idx}
                        className="p-3 bg-stone-50 rounded-lg border border-stone-200 space-y-2"
                      >
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            required
                            placeholder="SKU (ex: CAM-LIN-M)"
                            value={v.sku}
                            onChange={(e) => {
                              const copia = [...novasVariantes];
                              copia[idx].sku = e.target.value;
                              setNovasVariantes(copia);
                            }}
                            className="px-2.5 py-1.5 bg-white border border-stone-300 rounded text-xs"
                          />
                          <input
                            required
                            placeholder="Cor (ex: Off-White)"
                            value={v.cor}
                            onChange={(e) => {
                              const copia = [...novasVariantes];
                              copia[idx].cor = e.target.value;
                              setNovasVariantes(copia);
                            }}
                            className="px-2.5 py-1.5 bg-white border border-stone-300 rounded text-xs"
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <select
                            value={v.tamanho}
                            onChange={(e) => {
                              const copia = [...novasVariantes];
                              copia[idx].tamanho = e.target.value;
                              setNovasVariantes(copia);
                            }}
                            className="px-2.5 py-1.5 bg-white border border-stone-300 rounded text-xs"
                          >
                            <option>PP</option>
                            <option>P</option>
                            <option>M</option>
                            <option>G</option>
                            <option>GG</option>
                            <option>Único</option>
                          </select>
                          <input
                            type="number"
                            min={0}
                            required
                            placeholder="Estoque"
                            value={v.quantidadeEstoque}
                            onChange={(e) => {
                              const copia = [...novasVariantes];
                              copia[idx].quantidadeEstoque = Number(e.target.value);
                              setNovasVariantes(copia);
                            }}
                            className="px-2.5 py-1.5 bg-white border border-stone-300 rounded text-xs"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={salvandoProduto}
                  className="w-full py-2.5 bg-stone-900 text-white rounded-lg text-xs uppercase tracking-widest font-medium hover:bg-stone-800 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {salvandoProduto ? 'Salvando produto...' : 'Salvar Peça no Catálogo'}
                </button>
              </form>
            </section>
            )}

            <div className={abaAdmin === 'vendas' ? 'space-y-8' : 'lg:col-span-7 space-y-8'}>
              {abaAdmin === 'catalogo' && (
              <section className="bg-white p-6 rounded-xl border border-stone-200">
                <h2 className="text-lg font-medium mb-4">Inventário por Peça & SKU</h2>
                {produtos.length === 0 ? (
                  <p className="text-sm text-stone-500">Nenhuma peça cadastrada ainda.</p>
                ) : (
                  <div className="space-y-4">
                    {produtos.map((prod) => (
                      <div
                        key={prod.id}
                        className="p-4 rounded-xl border border-stone-200 bg-stone-50/50 space-y-3"
                      >
                        <div className="flex justify-between items-start gap-2">
                          <div>
                            <h3 className="font-medium text-stone-900">{prod.nome}</h3>
                            <p className="text-xs text-stone-500">
                              {prod.categoria} • {formatarMoeda(prod.precoBase)}
                            </p>
                          </div>
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => setProdutoParaVariante(prod)}
                              className="px-2.5 py-1 text-xs rounded border border-stone-300 bg-white hover:bg-stone-100"
                            >
                              + Variante
                            </button>
                            <button
                              type="button"
                              onClick={() => handleExcluirProduto(prod)}
                              className="px-2.5 py-1 text-xs rounded border border-rose-200 text-rose-700 bg-rose-50 hover:bg-rose-100"
                            >
                              Excluir
                            </button>
                          </div>
                        </div>

                        <div className="divide-y divide-stone-200 bg-white rounded-lg border border-stone-200">
                          {prod.variantes.map((v) => (
                            <div
                              key={v.id}
                              className="px-3 py-2 flex items-center justify-between text-xs"
                            >
                              <div>
                                <span className="font-mono font-semibold text-stone-800">
                                  {v.sku}
                                </span>{' '}
                                — {v.cor} ({v.tamanho})
                              </div>
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleAjustarEstoque(v.sku, v.quantidadeEstoque - 1)
                                  }
                                  className="w-6 h-6 rounded border border-stone-300 hover:bg-stone-100"
                                >
                                  -
                                </button>
                                <span
                                  className={`w-12 text-center font-semibold ${
                                    v.quantidadeEstoque <= 3 ? 'text-amber-600' : 'text-stone-900'
                                  }`}
                                >
                                  {v.quantidadeEstoque} un.
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleAjustarEstoque(v.sku, v.quantidadeEstoque + 1)
                                  }
                                  className="w-6 h-6 rounded border border-stone-300 hover:bg-stone-100"
                                >
                                  +
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
              )}

              {abaAdmin === 'vendas' && (
              <section className="bg-white p-6 rounded-xl border border-stone-200">
                <div className="flex flex-col gap-3 mb-5">
                  <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
                    <div>
                      <h2 className="text-lg font-medium">Histórico de Vendas</h2>
                      <p className="text-xs text-stone-500 mt-1">
                        Exibindo {vendasFiltradas.length} de {pedidos.length} vendas
                      </p>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 w-full lg:max-w-4xl">
                      <input
                        type="search"
                        aria-label="Buscar venda por número, cliente ou e-mail"
                        placeholder="Buscar número, cliente ou e-mail"
                        value={buscaVenda}
                        onChange={(e) => setBuscaVenda(e.target.value)}
                        className="w-full px-3 py-2 border border-stone-300 rounded-lg text-sm"
                      />
                      <select
                        aria-label="Filtrar vendas por status"
                        value={filtroStatusVendas}
                        onChange={(e) =>
                          setFiltroStatusVendas(
                          e.target.value as typeof filtroStatusVendas
                          )
                        }
                        className="w-full px-3 py-2 border border-stone-300 rounded-lg text-sm bg-white"
                      >
                        <option value="TODOS">Todos os status</option>
                        <option value="PENDENTE_PAGAMENTO">Pagamento pendente</option>
                        <option value="PAGO">Pago · aguardando entrega</option>
                        <option value="ENTREGUE">Entrega confirmada</option>
                        <option value="TROCA_SOLICITADA">Troca solicitada</option>
                      </select>
                      <label className="flex flex-col gap-1 text-[11px] text-stone-500">
                        Data inicial
                        <input
                          type="date"
                          aria-label="Filtrar vendas a partir da data"
                          value={dataInicialVendas}
                          max={dataFinalVendas || undefined}
                          onChange={(e) => setDataInicialVendas(e.target.value)}
                          className="w-full px-3 py-2 border border-stone-300 rounded-lg text-sm text-stone-800"
                        />
                      </label>
                      <label className="flex flex-col gap-1 text-[11px] text-stone-500">
                        Data final
                        <input
                          type="date"
                          aria-label="Filtrar vendas até a data"
                          value={dataFinalVendas}
                          min={dataInicialVendas || undefined}
                          onChange={(e) => setDataFinalVendas(e.target.value)}
                          className="w-full px-3 py-2 border border-stone-300 rounded-lg text-sm text-stone-800"
                        />
                      </label>
                    </div>
                  </div>
                  {(buscaVenda || filtroStatusVendas !== 'TODOS' || dataInicialVendas || dataFinalVendas) && (
                    <button
                      type="button"
                      onClick={() => {
                        setBuscaVenda('');
                        setFiltroStatusVendas('TODOS');
                        setDataInicialVendas('');
                        setDataFinalVendas('');
                      }}
                      className="self-start text-xs text-stone-600 underline underline-offset-2"
                    >
                      Limpar filtros
                    </button>
                  )}
                </div>
                {pedidos.length === 0 ? (
                  erroHistoricoVendas ? (
                    <div className="flex flex-col items-start gap-2 rounded-lg bg-rose-50 p-4 text-sm text-rose-800">
                      <p>Não foi possível carregar o histórico: {erroHistoricoVendas}</p>
                      <button
                        type="button"
                        onClick={carregarDados}
                        className="font-medium underline underline-offset-2"
                      >
                        Tentar novamente
                      </button>
                    </div>
                  ) : (
                    <p className="text-sm text-stone-500">Nenhuma venda registrada ainda.</p>
                  )
                ) : vendasFiltradas.length === 0 ? (
                  <p className="rounded-lg bg-stone-50 p-4 text-sm text-stone-500">
                    Nenhuma venda corresponde aos filtros selecionados.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {vendasFiltradas.map((ped) => (
                      <div
                        key={ped.id}
                        className="p-4 rounded-xl border border-stone-200"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-sm">Venda #{ped.id}</span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${
                                ped.status === 'ENTREGUE'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : ped.status === 'TROCA_SOLICITADA'
                                    ? 'bg-amber-100 text-amber-800'
                                    : ped.status === 'PENDENTE_PAGAMENTO'
                                      ? 'bg-amber-100 text-amber-800'
                                    : 'bg-sky-100 text-sky-800'
                              }`}
                            >
                              {ped.status === 'PENDENTE_PAGAMENTO'
                                ? 'Pagamento pendente'
                                : ped.status === 'PAGO'
                                  ? 'Pago · aguardando entrega'
                                  : ped.status === 'ENTREGUE'
                                  ? 'Entrega confirmada'
                                  : ped.status === 'TROCA_SOLICITADA'
                                    ? 'Troca solicitada'
                                    : ped.status}
                            </span>
                          </div>
                          <p className="text-xs text-stone-600 mt-1">
                            {ped.clienteNome} · {ped.clienteEmail}
                          </p>
                          <p className="text-xs text-stone-500 mt-1">
                            {new Date(ped.criadoEm).toLocaleString('pt-BR')} · {ped.metodoPagamento}
                          </p>
                          </div>
                          <div className="flex items-center justify-between sm:justify-end gap-3">
                          <strong className="text-sm whitespace-nowrap">
                            {formatarMoeda(ped.valorTotal)}
                          </strong>
                          {ped.status === 'PAGO' && (
                            <button
                              type="button"
                              onClick={() => handleMarcarEntregue(ped.id)}
                              className="px-3.5 py-2 rounded-lg bg-emerald-700 text-white text-xs font-medium hover:bg-emerald-800 whitespace-nowrap"
                            >
                              Confirmar Entrega
                            </button>
                          )}
                          </div>
                        </div>
                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-stone-100 pt-3">
                          <p className="text-[11px] text-stone-500">
                          {ped.itens.reduce((total, item) => total + item.quantidade, 0)} peça(s)
                          </p>
                          <button
                          type="button"
                          aria-expanded={pedidoExpandidoId === ped.id}
                          onClick={() =>
                            setPedidoExpandidoId((atual) => (atual === ped.id ? null : ped.id))
                          }
                          className="text-xs font-medium text-stone-700 underline underline-offset-2"
                          >
                          {pedidoExpandidoId === ped.id ? 'Ocultar detalhes' : 'Consultar detalhes'}
                          </button>
                        </div>
                        {pedidoExpandidoId === ped.id && (
                          <div className="mt-3 rounded-lg bg-stone-50 p-3 text-xs text-stone-600 space-y-2">
                          <p className="font-medium text-stone-800">Itens da venda</p>
                          <ul className="space-y-1">
                            {ped.itens.map((item) => (
                              <li key={item.id} className="flex justify-between gap-3">
                                <span>
                                  {item.quantidade}x {item.nomeProduto} · {item.cor}/{item.tamanho}
                                </span>
                                <span className="whitespace-nowrap">
                                  {formatarMoeda(Number(item.precoUnitario) * item.quantidade)}
                                </span>
                              </li>
                            ))}
                          </ul>
                          {ped.entregueEm && (
                            <p>
                              Entrega confirmada em{' '}
                              {new Date(ped.entregueEm).toLocaleString('pt-BR')}
                            </p>
                          )}
                          {ped.solicitacoesTroca.map((solicitacao) => (
                            <div
                              key={solicitacao.id}
                              className="border-t border-stone-200 pt-2"
                            >
                              <p className="font-medium text-amber-800">
                                Solicitação de troca · protocolo {solicitacao.codigoPostagem}
                              </p>
                              <p>
                                {solicitacao.acaoDesejada} · {solicitacao.motivo}
                              </p>
                            </div>
                          ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>
              )}
            </div>
          </div>
        </main>
      )}

      {/* ====================================================================
          9. MODAIS E GAVETA LATERAL (SACOLA, CHECKOUT E DETALHES DA PEÇA)
         ==================================================================== */}

      {/* 9.1 Modal de Detalhes do Produto & Guia de Medidas */}
      {produtoModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full overflow-hidden grid grid-cols-1 md:grid-cols-2 shadow-xl">
            <div className="bg-stone-100 aspect-[4/5] md:aspect-auto">
              <img
                src={
                  obterVarianteAtiva(produtoModal)?.imagemUrl ||
                  produtoModal.imagemUrl ||
                  FALLBACK_IMG
                }
                alt={produtoModal.nome}
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).src = FALLBACK_IMG;
                }}
                className="w-full h-full object-cover"
              />
            </div>
            <div className="p-6 flex flex-col justify-between">
              <div>
                <div className="flex justify-between items-start">
                  <span className="text-[11px] uppercase tracking-wider text-stone-400">
                    {produtoModal.categoria}
                  </span>
                  <button
                    onClick={() => setProdutoModal(null)}
                    className="text-stone-400 hover:text-stone-900 text-lg font-bold"
                  >
                    ×
                  </button>
                </div>
                <h2 className="text-xl font-medium mt-1">{produtoModal.nome}</h2>
                <p className="text-lg font-semibold mt-1">
                  {formatarMoeda(produtoModal.precoBase)}
                </p>
                {produtoModal.descricao && (
                  <p className="text-xs text-stone-600 mt-3 leading-relaxed">
                    {produtoModal.descricao}
                  </p>
                )}

                <div className="mt-5 pt-4 border-t border-stone-200">
                  <p className="text-xs uppercase tracking-wider font-medium text-stone-700 mb-2">
                    Guia de Medidas (cm)
                  </p>
                  <table className="w-full text-[11px] text-left border border-stone-200">
                    <thead className="bg-stone-50 text-stone-600">
                      <tr>
                        <th className="p-1.5 border-b">Tam</th>
                        <th className="p-1.5 border-b">Busto/Tórax</th>
                        <th className="p-1.5 border-b">Cintura</th>
                        <th className="p-1.5 border-b">Quadril</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100">
                      <tr>
                        <td className="p-1.5 font-medium">P</td>
                        <td className="p-1.5">88 - 92</td>
                        <td className="p-1.5">70 - 74</td>
                        <td className="p-1.5">96 - 100</td>
                      </tr>
                      <tr>
                        <td className="p-1.5 font-medium">M</td>
                        <td className="p-1.5">93 - 98</td>
                        <td className="p-1.5">75 - 80</td>
                        <td className="p-1.5">101 - 106</td>
                      </tr>
                      <tr>
                        <td className="p-1.5 font-medium">G</td>
                        <td className="p-1.5">99 - 104</td>
                        <td className="p-1.5">81 - 86</td>
                        <td className="p-1.5">107 - 112</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              <button
                type="button"
                disabled={
                  !obterVarianteAtiva(produtoModal) ||
                  (obterVarianteAtiva(produtoModal)?.quantidadeEstoque ?? 0) <= 0
                }
                onClick={() => adicionarNaSacola(produtoModal)}
                className="mt-6 w-full py-3 bg-stone-900 text-white rounded-lg text-xs uppercase tracking-widest font-medium hover:bg-stone-800 disabled:bg-stone-300"
              >
                {(obterVarianteAtiva(produtoModal)?.quantidadeEstoque ?? 0) <= 0
                  ? 'Combinação Esgotada'
                  : 'Adicionar Seleção à Sacola'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 9.2 Modal Admin: Adicionar Variante a Produto Existente */}
      {produtoParaVariante && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl">
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-medium">Nova Variante — {produtoParaVariante.nome}</h3>
              <button
                onClick={() => setProdutoParaVariante(null)}
                className="text-stone-400 hover:text-stone-900 font-bold"
              >
                ×
              </button>
            </div>
            <form onSubmit={handleAdicionarVariante} className="space-y-3">
              <input
                required
                placeholder="Código SKU (ex: CAM-LIN-AZL-P)"
                value={varSku}
                onChange={(e) => setVarSku(e.target.value)}
                className="w-full px-3 py-2 border border-stone-300 rounded-lg text-sm"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  required
                  placeholder="Cor (ex: Azul Marinho)"
                  value={varCor}
                  onChange={(e) => setVarCor(e.target.value)}
                  className="px-3 py-2 border border-stone-300 rounded-lg text-sm"
                />
                <select
                  value={varTamanho}
                  onChange={(e) => setVarTamanho(e.target.value)}
                  className="px-3 py-2 border border-stone-300 rounded-lg text-sm bg-white"
                >
                  <option>PP</option>
                  <option>P</option>
                  <option>M</option>
                  <option>G</option>
                  <option>GG</option>
                  <option>Único</option>
                </select>
              </div>
              <input
                type="number"
                min={0}
                required
                placeholder="Quantidade em estoque"
                value={varEstoque}
                onChange={(e) => setVarEstoque(e.target.value)}
                className="w-full px-3 py-2 border border-stone-300 rounded-lg text-sm"
              />
              <input
                placeholder="URL da foto específica desta cor (opcional)"
                value={varImagem}
                onChange={(e) => setVarImagem(e.target.value)}
                className="w-full px-3 py-2 border border-stone-300 rounded-lg text-sm"
              />
              <button
                type="submit"
                className="w-full py-2.5 bg-stone-900 text-white rounded-lg text-xs uppercase tracking-widest font-medium"
              >
                Adicionar Variante
              </button>
            </form>
          </div>
        </div>
      )}

      {/* 9.3 Gaveta Lateral: Sacola de Compras & Checkout */}
      {sacolaAberta && (
        <div className="fixed inset-0 z-50 bg-black/50 flex justify-end">
          <div className="bg-white w-full max-w-md h-full flex flex-col justify-between p-6 overflow-y-auto shadow-2xl">
            <div>
              <div className="flex justify-between items-center pb-4 border-b border-stone-200">
                <h2 className="text-lg font-medium">Sua Sacola</h2>
                <button
                  onClick={() => {
                    setSacolaAberta(false);
                    setCheckoutAberto(false);
                  }}
                  className="text-xl text-stone-400 hover:text-stone-900"
                >
                  ×
                </button>
              </div>

              {sacola.length === 0 ? (
                <p className="text-sm text-stone-500 py-12 text-center">
                  Sua sacola está vazia no momento.
                </p>
              ) : (
                <div className="divide-y divide-stone-200 my-4">
                  {sacola.map((item) => (
                    <div key={item.variante.sku} className="py-3 flex gap-3 items-center">
                      <img
                        src={item.imagemCapa || FALLBACK_IMG}
                        alt={item.nomeProduto}
                        onError={(e) => {
                          (e.currentTarget as HTMLImageElement).src = FALLBACK_IMG;
                        }}
                        className="w-14 h-16 object-cover rounded bg-stone-100"
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">{item.nomeProduto}</p>
                        <p className="text-xs text-stone-500">
                          {item.variante.cor} • Tam {item.variante.tamanho}
                        </p>
                        <p className="text-xs font-semibold mt-0.5">
                          {formatarMoeda(item.precoUnitario * item.quantidade)}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => alterarQtdSacola(item.variante.sku, -1)}
                          className="w-6 h-6 border border-stone-300 rounded text-xs"
                        >
                          -
                        </button>
                        <span className="text-xs w-5 text-center">{item.quantidade}</span>
                        <button
                          onClick={() => alterarQtdSacola(item.variante.sku, 1)}
                          className="w-6 h-6 border border-stone-300 rounded text-xs"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {checkoutAberto && sacola.length > 0 && (
                <form
                  onSubmit={finalizarCompra}
                  className="mt-4 pt-4 border-t border-stone-200 space-y-3"
                >
                  <p className="text-xs uppercase tracking-wider font-semibold text-stone-700">
                    Dados para Entrega & Pagamento
                  </p>
                  <input
                    required
                    placeholder="Nome completo"
                    value={clienteNome}
                    onChange={(e) => setClienteNome(e.target.value)}
                    className="w-full px-3 py-2 border border-stone-300 rounded-lg text-sm"
                  />
                  <input
                    type="email"
                    required
                    placeholder="E-mail para acompanhamento"
                    value={clienteEmail}
                    onChange={(e) => setClienteEmail(e.target.value)}
                    className="w-full px-3 py-2 border border-stone-300 rounded-lg text-sm"
                  />
                  <input
                    required
                    placeholder="CPF (apenas números)"
                    value={clienteCpf}
                    onChange={(e) => setClienteCpf(e.target.value)}
                    className="w-full px-3 py-2 border border-stone-300 rounded-lg text-sm"
                  />
                  <select
                    value={metodoPagamento}
                    onChange={(e) => setMetodoPagamento(e.target.value)}
                    className="w-full px-3 py-2 border border-stone-300 rounded-lg text-sm bg-white"
                  >
                    <option value="PIX">PIX (simulação)</option>
                    <option value="CARTAO_CREDITO">Cartão de Crédito (simulação)</option>
                    <option value="BOLETO">Boleto Bancário (simulação)</option>
                  </select>
                  <p className="text-xs text-amber-800 bg-amber-50 rounded-lg p-3">
                    Simulação acadêmica: nenhum pagamento real será processado. O pedido será
                    marcado como pago e o estoque será baixado para demonstrar o fluxo.
                  </p>
                  <button
                    type="submit"
                    disabled={processandoPedido}
                    className="w-full py-3 bg-emerald-800 text-white rounded-lg text-xs uppercase tracking-widest font-medium hover:bg-emerald-900"
                  >
                    {processandoPedido
                      ? 'Processando...'
                      : `Simular Pagamento (${formatarMoeda(totalSacola)})`}
                  </button>
                </form>
              )}
            </div>

            {sacola.length > 0 && (
              <div className="pt-4 border-t border-stone-200 space-y-2 text-sm">
                <div className="flex justify-between text-stone-500">
                  <span>Subtotal</span>
                  <span>{formatarMoeda(subtotalSacola)}</span>
                </div>
                <div className="flex justify-between text-stone-500">
                  <span>Frete {subtotalSacola >= 299 ? '(Grátis ≥ R$ 299)' : ''}</span>
                  <span>{freteSacola === 0 ? 'Grátis' : formatarMoeda(freteSacola)}</span>
                </div>
                <div className="flex justify-between font-semibold text-base pt-2 border-t border-stone-100">
                  <span>Total</span>
                  <span>{formatarMoeda(totalSacola)}</span>
                </div>
                {!checkoutAberto && (
                  <button
                    type="button"
                    onClick={() => setCheckoutAberto(true)}
                    className="mt-3 w-full py-3 bg-stone-900 text-white rounded-lg text-xs uppercase tracking-widest font-medium hover:bg-stone-800"
                  >
                    Ir para Pagamento
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default App;