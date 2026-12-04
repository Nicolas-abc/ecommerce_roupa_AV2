import { readFile, unlink } from 'node:fs/promises';
import type { Request, Response } from 'express';
import { AppError } from '../errors/appError.js';
import type { CriarProdutoDTO } from '../repositories/interfaces/IProdutoRepository.js';
import type { IProdutoService } from '../services/interfaces/IProdutoService.js';

function isValidImageSignature(mimeType: string, data: Buffer): boolean {
  if (mimeType === 'image/jpeg') {
    return data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff;
  }
  if (mimeType === 'image/png') {
    return data.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  }
  return mimeType === 'image/webp' && data.toString('ascii', 0, 4) === 'RIFF' &&
    data.toString('ascii', 8, 12) === 'WEBP';
}

async function removeUploadedFile(filePath: string): Promise<void> {
  try {
    await unlink(filePath);
  } catch (error) {
    console.error('Não foi possível remover imagem de produto não salva:', error);
  }
}

export class ProdutoController {
  constructor(private readonly produtoService: IProdutoService) {}

  criar = async (req: Request, res: Response): Promise<Response> => {
    try {
      let dadosRecebidos = req.body;
      if (typeof dadosRecebidos.variantes === 'string') {
        try {
          dadosRecebidos = {
            ...dadosRecebidos,
            variantes: JSON.parse(dadosRecebidos.variantes),
          };
        } catch {
          throw new AppError('A lista de variantes está em formato inválido.', 400);
        }
      }

      let imagemUrl = dadosRecebidos.imagemUrl;
      if (req.file) {
        const imagem = await readFile(req.file.path);
        if (!isValidImageSignature(req.file.mimetype, imagem)) {
          throw new AppError('O conteúdo do arquivo não corresponde a uma imagem JPG, PNG ou WEBP.', 400);
        }
        const publicApiUrl = (process.env.PUBLIC_API_URL || `${req.protocol}://${req.get('host')}`)
          .replace(/\/+$/, '');
        imagemUrl = `${publicApiUrl}/uploads/${req.file.filename}`;
      }

      const dadosProduto: CriarProdutoDTO = {
        nome: dadosRecebidos.nome,
        descricao: dadosRecebidos.descricao,
        precoBase: Number(dadosRecebidos.precoBase),
        categoria: dadosRecebidos.categoria,
        composicaoTextil: dadosRecebidos.composicaoTextil,
        imagemUrl,
        variantes: dadosRecebidos.variantes,
      };
      const resultado = await this.produtoService.salvarProduto(dadosProduto);
      return res.status(201).json({
        mensagem: 'Produto cadastrado com sucesso no catálogo.',
        dados: resultado.produto,
        alertas: resultado.alertasEstoqueBaixo,
      });
    } catch (error) {
      if (req.file) {
        await removeUploadedFile(req.file.path);
      }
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

      if (typeof sku !== 'string' || !sku.trim()) {
        throw new AppError('SKU inválido.', 400);
      }
      if (typeof quantidadeEstoque !== 'number') {
        throw new AppError('A quantidade em estoque deve ser informada.', 400);
      }

      const varianteAtualizada = await this.produtoService.atualizarEstoqueVariante(
        sku,
        quantidadeEstoque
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
      if (!Number.isInteger(produtoId) || produtoId <= 0) {
        throw new AppError('ID do produto inválido.', 400);
      }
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
      if (!Number.isInteger(id) || id <= 0) {
        throw new AppError('ID do produto inválido.', 400);
      }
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