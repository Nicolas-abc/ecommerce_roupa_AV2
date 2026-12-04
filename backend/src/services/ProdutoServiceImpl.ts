import { AppError } from '../errors/appError.js';
import type { VarianteProduto } from '../generated/prisma/client.js';
import type {
  CriarProdutoDTO,
  IProdutoRepository,
  NovaVarianteDTO,
  ProdutoComVariantes,
} from '../repositories/interfaces/IProdutoRepository.js';
import type { IProdutoService, ResultadoCriacaoProduto } from './interfaces/IProdutoService.js';

export class ProdutoServiceImpl implements IProdutoService {
  constructor(private readonly produtoRepository: IProdutoRepository) {}

  async salvarProduto(dados: CriarProdutoDTO): Promise<ResultadoCriacaoProduto> {
    if (
      typeof dados.nome !== 'string' ||
      dados.nome.trim().length < 2 ||
      typeof dados.categoria !== 'string' ||
      dados.categoria.trim().length < 2 ||
      dados.precoBase == null
    ) {
      throw new AppError('Nome, categoria e preço base são obrigatórios.', 400);
    }

    const precoBase = Number(dados.precoBase);
    if (!Number.isFinite(precoBase) || precoBase <= 0) {
      throw new AppError('O preço base deve ser maior que zero.', 400);
    }

    if (!Array.isArray(dados.variantes) || dados.variantes.length === 0) {
      throw new AppError('O produto precisa ter ao menos uma variante (SKU) cadastrada.', 400);
    }

    for (const v of dados.variantes) {
      if (
        typeof v.sku !== 'string' ||
        v.sku.trim().length < 2 ||
        typeof v.cor !== 'string' ||
        v.cor.trim().length < 2 ||
        typeof v.tamanho !== 'string' ||
        v.tamanho.trim().length < 1 ||
        !Number.isInteger(v.quantidadeEstoque) ||
        v.quantidadeEstoque < 0 ||
        v.quantidadeEstoque > 100000
      ) {
        throw new AppError('Todas as variantes exigem SKU, cor, tamanho e estoque válido.', 400);
      }

      const skuExistente = await this.produtoRepository.findBySku(v.sku);
      if (skuExistente) {
        throw new AppError(`O código SKU '${v.sku}' já está em uso no catálogo.`, 409);
      }
    }

    const produto = await this.produtoRepository.save(dados);
    const alertasEstoqueBaixo = produto.variantes.filter((v) => v.quantidadeEstoque <= 3);

    return { produto, alertasEstoqueBaixo };
  }

  async listarCatalogo(): Promise<ProdutoComVariantes[]> {
    return this.produtoRepository.findAll();
  }

  async atualizarEstoqueVariante(sku: string, novaQuantidade: number): Promise<VarianteProduto> {
    if (!sku.trim() || !Number.isInteger(novaQuantidade) || novaQuantidade < 0 || novaQuantidade > 100000) {
      throw new AppError('A quantidade em estoque deve ser um inteiro entre 0 e 100000.', 400);
    }

    const variante = await this.produtoRepository.findBySku(sku);
    if (!variante) {
      throw new AppError(`Variante com SKU '${sku}' não encontrada.`, 404);
    }

    return this.produtoRepository.updateEstoque(sku, novaQuantidade);
  }

  async adicionarVariante(produtoId: number, dados: NovaVarianteDTO): Promise<VarianteProduto> {
    if (
      !Number.isInteger(produtoId) ||
      produtoId <= 0 ||
      typeof dados.sku !== 'string' ||
      dados.sku.trim().length < 2 ||
      typeof dados.cor !== 'string' ||
      dados.cor.trim().length < 2 ||
      typeof dados.tamanho !== 'string' ||
      dados.tamanho.trim().length < 1 ||
      !Number.isInteger(dados.quantidadeEstoque) ||
      dados.quantidadeEstoque < 0 ||
      dados.quantidadeEstoque > 100000
    ) {
      throw new AppError('Dados da variante inválidos.', 400);
    }

    const produto = await this.produtoRepository.findById(produtoId);
    if (!produto) {
      throw new AppError('Produto não encontrado.', 404);
    }

    const existente = await this.produtoRepository.findBySku(dados.sku);
    if (existente) {
      throw new AppError(`Já existe uma variante cadastrada com o SKU '${dados.sku}'.`, 409);
    }

    return this.produtoRepository.addVariante(produtoId, dados);
  }

  async removerProduto(id: number): Promise<void> {
    const produto = await this.produtoRepository.findById(id);
    if (!produto) {
      throw new AppError('Produto não encontrado.', 404);
    }

    await this.produtoRepository.delete(id);
  }
}