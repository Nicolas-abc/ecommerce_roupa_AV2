import type { Produto, VarianteProduto } from '../../generated/prisma/client.js';

export type ProdutoComVariantes = Produto & {
  variantes: VarianteProduto[];
};

export interface NovaVarianteDTO {
  sku: string;
  cor: string;
  tamanho: string;
  quantidadeEstoque: number;
  imagemUrl?: string | null;
}

export interface CriarProdutoDTO {
  nome: string;
  descricao?: string | null;
  precoBase: number;
  categoria: string;
  composicaoTextil?: string | null;
  imagemUrl?: string | null;
  variantes: NovaVarianteDTO[];
}

export interface IProdutoRepository {
  findBySku(sku: string): Promise<VarianteProduto | null>;
  findById(id: number): Promise<ProdutoComVariantes | null>;
  save(dados: CriarProdutoDTO): Promise<ProdutoComVariantes>;
  findAll(): Promise<ProdutoComVariantes[]>;
  addVariante(produtoId: number, dados: NovaVarianteDTO): Promise<VarianteProduto>;
  updateEstoque(sku: string, novaQuantidade: number): Promise<VarianteProduto>;
  delete(id: number): Promise<void>;
}