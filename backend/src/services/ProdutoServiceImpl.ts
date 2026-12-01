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
    if (!dados.nome || !dados.categoria || dados.precoBase == null) {
      throw new AppError('Nome, categoria e preço base são obrigatórios.', 400);
    }

    if (Number(dados.precoBase) <= 0) {
      throw new AppError('O preço base deve ser maior que zero.', 400);
    }

    if (!Array.isArray(dados.variantes) || dados.variantes.length === 0) {
      throw new AppError('O produto precisa ter ao menos uma variante (SKU) cadastrada.', 400);
    }

    for (const v of dados.variantes) {
      if (!v.sku || !v.cor || !v.tamanho || v.quantidadeEstoque < 0) {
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
    if (Number.isNaN(novaQuantidade) || novaQuantidade < 0) {
      throw new AppError('A quantidade em estoque não pode ser negativa.', 400);
    }

    const variante = await this.produtoRepository.findBySku(sku);
    if (!variante) {
      throw new AppError(`Variante com SKU '${sku}' não encontrada.`, 404);
    }

    return this.produtoRepository.updateEstoque(sku, novaQuantidade);
  }

  async adicionarVariante(produtoId: number, dados: NovaVarianteDTO): Promise<VarianteProduto> {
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