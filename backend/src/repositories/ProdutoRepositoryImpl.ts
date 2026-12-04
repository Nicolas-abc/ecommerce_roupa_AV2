import { prisma } from '../lib/prisma.js';
import type { Produto, VarianteProduto } from '../generated/prisma/client.js';
import type {
  CriarProdutoDTO,
  IProdutoRepository,
  NovaVarianteDTO,
  ProdutoComVariantes,
} from './interfaces/IProdutoRepository.js';

export class ProdutoRepositoryImpl implements IProdutoRepository {
  async findBySku(sku: string): Promise<VarianteProduto | null> {
    return prisma.varianteProduto.findUnique({
      where: { sku },
    });
  }

  async findById(id: number): Promise<ProdutoComVariantes | null> {
    return prisma.produto.findUnique({
      where: { id },
      include: { variantes: true },
    });
  }

  async save(dados: CriarProdutoDTO): Promise<ProdutoComVariantes> {
    const produto = await prisma.produto.create({
      data: {
        nome: dados.nome,
        descricao: dados.descricao ?? null,
        precoBase: dados.precoBase,
        categoria: dados.categoria,
        composicaoTextil: dados.composicaoTextil ?? null,
        imagemUrl: dados.imagemUrl ?? dados.variantes[0]?.imagemUrl ?? null,
        variantes: {
          create: dados.variantes.map((v) => ({
            sku: v.sku,
            cor: v.cor,
            tamanho: v.tamanho,
            quantidadeEstoque: v.quantidadeEstoque,
            imagemUrl: v.imagemUrl ?? null,
          })),
        },
      },
      include: {
        variantes: true,
      },
    });
    return produto as ProdutoComVariantes;
  }

  async findAll(): Promise<ProdutoComVariantes[]> {
    return prisma.produto.findMany({
      where: { ativo: true },
      include: {
        variantes: true,
      },
      orderBy: { criadoEm: 'desc' },
    });
  }

  async addVariante(produtoId: number, dados: NovaVarianteDTO): Promise<VarianteProduto> {
    return prisma.varianteProduto.create({
      data: {
        sku: dados.sku,
        cor: dados.cor,
        tamanho: dados.tamanho,
        quantidadeEstoque: dados.quantidadeEstoque,
        imagemUrl: dados.imagemUrl ?? null,
        produtoId,
      },
    });
  }

  async updateEstoque(sku: string, novaQuantidade: number): Promise<VarianteProduto> {
    return prisma.varianteProduto.update({
      where: { sku },
      data: { quantidadeEstoque: novaQuantidade },
    });
  }

  async delete(id: number): Promise<void> {
    await prisma.produto.update({
      where: { id },
      data: { ativo: false },
    });
  }
}