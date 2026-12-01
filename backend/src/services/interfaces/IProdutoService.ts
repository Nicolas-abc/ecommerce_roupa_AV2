import type { VarianteProduto } from '../../generated/prisma/client.js';
import type {
  CriarProdutoDTO,
  NovaVarianteDTO,
  ProdutoComVariantes,
} from '../../repositories/interfaces/IProdutoRepository.js';

export interface ResultadoCriacaoProduto {
  produto: ProdutoComVariantes;
  alertasEstoqueBaixo: VarianteProduto[];
}

export interface IProdutoService {
  salvarProduto(dados: CriarProdutoDTO): Promise<ResultadoCriacaoProduto>;
  listarCatalogo(): Promise<ProdutoComVariantes[]>;
  atualizarEstoqueVariante(sku: string, novaQuantidade: number): Promise<VarianteProduto>;
  adicionarVariante(produtoId: number, dados: NovaVarianteDTO): Promise<VarianteProduto>;
  removerProduto(id: number): Promise<void>;
}