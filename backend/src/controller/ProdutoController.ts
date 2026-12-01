import type { Request, Response } from 'express';
import { AppError } from '../errors/appError.js';
import type { IProdutoService } from '../services/interfaces/IProdutoService.js';

export class ProdutoController {
  constructor(private readonly produtoService: IProdutoService) {}

  criar = async (req: Request, res: Response): Promise<Response> => {
    try {
      const resultado = await this.produtoService.salvarProduto(req.body);
      return res.status(201).json({
        mensagem: 'Produto cadastrado com sucesso no catálogo.',
        dados: resultado.produto,
        alertas: resultado.alertasEstoqueBaixo,
      });
    } catch (error) {
      if (error instanceof AppError) {
        return res.status(error.statusCode).json({ erro: error.message });
      }
      console.error('Erro inesperado ao criar produto:', error);
      return res.status(500).json({ erro: 'Erro interno do servidor.' });
    }
  };

  listar = async (_req: Request, res: Response): Promise<Response> => {
    try {
      const produtos = await this.produtoService.listarCatalogo();
      return res.status(200).json(produtos);
    } catch (error) {
      console.error('Erro ao listar catálogo:', error);
      return res.status(500).json({ erro: 'Erro interno ao buscar catálogo.' });
    }
  };

  atualizarEstoque = async (req: Request, res: Response): Promise<Response> => {
    try {
      const { sku } = req.params;
      const { quantidadeEstoque } = req.body;

      if (typeof sku !== 'string') {
        throw new AppError('SKU inválido.', 400);
      }

      const varianteAtualizada = await this.produtoService.atualizarEstoqueVariante(
        sku,
        Number(quantidadeEstoque)
      );

      return res.status(200).json({
        mensagem: 'Estoque atualizado com sucesso.',
        variante: varianteAtualizada,
      });
    } catch (error) {
      if (error instanceof AppError) {
        return res.status(error.statusCode).json({ erro: error.message });
      }
      console.error('Erro ao atualizar estoque:', error);
      return res.status(500).json({ erro: 'Erro interno ao atualizar estoque.' });
    }
  };

  adicionarVariante = async (req: Request, res: Response): Promise<Response> => {
    try {
      const produtoId = Number(req.params.id);
      const variante = await this.produtoService.adicionarVariante(produtoId, req.body);
      return res.status(201).json(variante);
    } catch (error) {
      if (error instanceof AppError) {
        return res.status(error.statusCode).json({ erro: error.message });
      }
      console.error('Erro ao adicionar variante:', error);
      return res.status(500).json({ erro: 'Erro interno ao adicionar variante.' });
    }
  };

  remover = async (req: Request, res: Response): Promise<Response> => {
    try {
      const id = Number(req.params.id);
      await this.produtoService.removerProduto(id);
      return res.status(204).send();
    } catch (error) {
      if (error instanceof AppError) {
        return res.status(error.statusCode).json({ erro: error.message });
      }
      console.error('Erro ao remover produto:', error);
      return res.status(500).json({ erro: 'Erro interno ao remover produto.' });
    }
  };
}