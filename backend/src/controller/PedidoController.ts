import type { Request, Response } from 'express';
import { randomInt } from 'node:crypto';
import { AppError } from '../errors/appError.js';
import { prisma } from '../lib/prisma.js';

function getPrismaErrorCode(error: unknown): string | undefined {
  if (typeof error !== 'object' || error === null || !('code' in error)) return undefined;
  return typeof error.code === 'string' ? error.code : undefined;
}

function validarCpf(cpfInformado: string): boolean {
  const cpf = cpfInformado.replace(/\D/g, '');
  if (!/^\d{11}$/.test(cpf) || /^(\d)\1+$/.test(cpf)) return false;

  let soma = 0;
  for (let i = 0; i < 9; i += 1) soma += Number(cpf[i]) * (10 - i);
  let digito = (soma * 10) % 11;
  if (digito === 10) digito = 0;
  if (digito !== Number(cpf[9])) return false;

  soma = 0;
  for (let i = 0; i < 10; i += 1) soma += Number(cpf[i]) * (11 - i);
  digito = (soma * 10) % 11;
  if (digito === 10) digito = 0;
  return digito === Number(cpf[10]);
}

export class PedidoController {
  async listar(_req: Request, res: Response) {
    try {
      const pedidos = await prisma.pedido.findMany({
        include: {
          itens: true,
          solicitacoesTroca: true,
        },
        orderBy: { criadoEm: 'desc' },
      });
      return res.json(pedidos);
    } catch (error) {
      console.error('Erro ao listar pedidos:', error);
      return res.status(500).json({ error: 'Erro ao listar pedidos.' });
    }
  }

  async criar(req: Request, res: Response) {
    try {
      const { clienteNome, clienteEmail, clienteCpf, metodoPagamento, itens } = req.body ?? {};

      if (
        typeof clienteNome !== 'string' ||
        clienteNome.trim().length < 3 ||
        typeof clienteEmail !== 'string' ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clienteEmail.trim()) ||
        typeof clienteCpf !== 'string' ||
        !validarCpf(clienteCpf) ||
        !Array.isArray(itens) ||
        itens.length === 0
      ) {
        throw new AppError('Dados do cliente ou itens do pedido são inválidos.', 400);
      }

      if (!Array.isArray(itens) || itens.length > 50) {
        throw new AppError('O pedido deve conter entre 1 e 50 itens.', 400);
      }

      const itensNormalizados = new Map<string, number>();
      for (const item of itens) {
        if (
          !item ||
          typeof item.varianteSku !== 'string' ||
          !item.varianteSku.trim() ||
          !Number.isInteger(item.quantidade) ||
          item.quantidade <= 0 ||
          item.quantidade > 100
        ) {
          throw new AppError('Cada item deve informar um SKU válido e uma quantidade entre 1 e 100.', 400);
        }
        const sku = item.varianteSku.trim();
        itensNormalizados.set(sku, (itensNormalizados.get(sku) || 0) + item.quantidade);
        if ((itensNormalizados.get(sku) || 0) > 100) {
          throw new AppError('Quantidade máxima por produto excedida.', 400);
        }
      }

      const metodosPermitidos = ['PIX', 'CARTAO_CREDITO', 'BOLETO'];
      if (typeof metodoPagamento !== 'string' || !metodosPermitidos.includes(metodoPagamento)) {
        throw new AppError('Método de pagamento inválido.', 400);
      }

      const pedidoCriado = await prisma.$transaction(async (tx) => {
        let subtotalCentavos = 0;
        const itensPreparados: Array<{
          varianteSku: string;
          nomeProduto: string;
          cor: string;
          tamanho: string;
          quantidade: number;
          precoUnitario: string;
        }> = [];

        for (const [sku, quantidade] of itensNormalizados) {
          const variante = await tx.varianteProduto.findUnique({
            where: { sku },
            include: { produto: true },
          });

          if (!variante) {
            throw new AppError(`SKU '${sku}' não encontrado.`, 404);
          }

          if (!variante.produto.ativo) {
            throw new AppError(`O produto ${variante.produto.nome} não está disponível.`, 409);
          }

          if (variante.quantidadeEstoque < quantidade) {
            throw new AppError(
              `Estoque insuficiente para ${variante.produto.nome} (${variante.cor}/${variante.tamanho}). Disponível: ${variante.quantidadeEstoque} un.`,
              409
            );
          }

          const precoUnitarioCentavos = Math.round(Number(variante.produto.precoBase) * 100);
          if (!Number.isSafeInteger(precoUnitarioCentavos) || precoUnitarioCentavos <= 0) {
            throw new AppError(`Preço inválido para ${variante.produto.nome}.`, 500);
          }
          subtotalCentavos += precoUnitarioCentavos * quantidade;
          if (!Number.isSafeInteger(subtotalCentavos) || subtotalCentavos > 9_999_999_999) {
            throw new AppError('O valor total do pedido excede o limite permitido.', 400);
          }

          itensPreparados.push({
            varianteSku: variante.sku,
            nomeProduto: variante.produto.nome,
            cor: variante.cor,
            tamanho: variante.tamanho,
            quantidade,
            precoUnitario: (precoUnitarioCentavos / 100).toFixed(2),
          });

          const estoqueAtualizado = await tx.varianteProduto.updateMany({
            where: {
              sku,
              quantidadeEstoque: { gte: quantidade },
            },
            data: { quantidadeEstoque: { decrement: quantidade } },
          });
          if (estoqueAtualizado.count !== 1) {
            throw new AppError(`Estoque insuficiente para ${variante.produto.nome}.`, 409);
          }
        }

        const freteCentavos = subtotalCentavos >= 29_900 ? 0 : 2_490;
        const valorTotalCentavos = subtotalCentavos + freteCentavos;
        if (valorTotalCentavos > 9_999_999_999) {
          throw new AppError('O valor total do pedido excede o limite permitido.', 400);
        }

        return tx.pedido.create({
          data: {
            clienteNome: clienteNome.trim(),
            clienteEmail: clienteEmail.trim().toLowerCase(),
            clienteCpf: clienteCpf.replace(/\D/g, ''),
            metodoPagamento,
            status: 'PAGO',
            valorTotal: (valorTotalCentavos / 100).toFixed(2),
            itens: {
              create: itensPreparados,
            },
          },
          include: {
            itens: true,
            solicitacoesTroca: true,
          },
        });
      }, { isolationLevel: 'Serializable' });
      return res.status(201).json(pedidoCriado);
    } catch (error) {
      if (error instanceof AppError) {
        return res.status(error.statusCode).json({ error: error.message });
      }
      if (getPrismaErrorCode(error) === 'P2034') {
        return res.status(409).json({ error: 'Estoque atualizado por outro pedido. Tente novamente.' });
      }
      console.error('Erro ao processar pedido:', error);
      return res.status(500).json({ error: 'Erro ao processar pedido.' });
    }
  }

  async marcarEntregue(req: Request, res: Response) {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'ID do pedido inválido.' });
      }
      const resultado = await prisma.pedido.updateMany({
        where: { id, status: 'PAGO', entregueEm: null },
        data: {
          status: 'ENTREGUE',
          entregueEm: new Date(),
        },
      });

      if (resultado.count === 0) {
        const pedido = await prisma.pedido.findUnique({
          where: { id },
          select: { id: true, entregueEm: true },
        });
        if (!pedido) {
          return res.status(404).json({ error: 'Pedido não encontrado.' });
        }
        if (pedido.entregueEm) {
          return res.status(409).json({ error: 'A entrega deste pedido já foi registrada.' });
        }
        return res.status(409).json({ error: 'O pedido não está em um estado que permita entrega.' });
      }

      const atualizado = await prisma.pedido.findUnique({
        where: { id },
        include: {
          itens: true,
          solicitacoesTroca: true,
        },
      });
      if (!atualizado) {
        return res.status(404).json({ error: 'Pedido não encontrado.' });
      }
      return res.json(atualizado);
    } catch (error) {
      console.error('Erro ao confirmar entrega:', error);
      return res.status(500).json({ error: 'Erro ao confirmar entrega.' });
    }
  }

  async solicitarTroca(req: Request, res: Response) {
    try {
      const { pedidoId, motivo, acaoDesejada } = req.body ?? {};
      const id = Number(pedidoId);
      if (
        !Number.isInteger(id) ||
        id <= 0 ||
        typeof motivo !== 'string' ||
        motivo.trim().length < 10
      ) {
        return res.status(400).json({
          error: 'Informe um pedido válido e um motivo com pelo menos 10 caracteres.',
        });
      }

      const acoesPermitidas = ['TROCA_TAMANHO', 'VALE_COMPRAS', 'REEMBOLSO'];
      if (typeof acaoDesejada !== 'string' || !acoesPermitidas.includes(acaoDesejada)) {
        return res.status(400).json({ error: 'Ação de troca inválida.' });
      }

      const pedido = await prisma.pedido.findUnique({ where: { id } });
      if (!pedido) {
        return res.status(404).json({ error: `Pedido #${id} não encontrado.` });
      }

      if (!pedido.entregueEm) {
        return res.status(400).json({
          error: 'Este pedido ainda não teve a entrega confirmada. A troca só pode ser aberta após o recebimento.',
        });
      }

      const diffMs = Date.now() - new Date(pedido.entregueEm).getTime();
      const diasCorridos = diffMs / (1000 * 60 * 60 * 24);
      if (diasCorridos < 0) {
        return res.status(409).json({ error: 'A data de entrega do pedido é inválida.' });
      }
      if (diasCorridos > 7) {
        return res.status(400).json({
          error: 'Prazo legal de 7 dias corridos (CDC Art. 49) expirado para este pedido.',
        });
      }

      const codigoPostagem = `REV-${randomInt(100000, 1000000)}-BR`;

      const solicitacao = await prisma.$transaction(async (tx) => {
        const mudouEstado = await tx.pedido.updateMany({
          where: {
            id,
            status: 'ENTREGUE',
            entregueEm: pedido.entregueEm,
          },
          data: { status: 'TROCA_SOLICITADA' },
        });
        if (mudouEstado.count !== 1) {
          throw new AppError('Este pedido já possui uma solicitação ou não está mais elegível.', 409);
        }

        return tx.solicitacaoTroca.create({
          data: {
            pedidoId: id,
            motivo: motivo.trim(),
            acaoDesejada,
            codigoPostagem,
          },
        });
      }, { isolationLevel: 'Serializable' });

      return res.status(201).json(solicitacao);
    } catch (error) {
      if (error instanceof AppError) {
        return res.status(error.statusCode).json({ error: error.message });
      }
      if (getPrismaErrorCode(error) === 'P2034') {
        return res.status(409).json({ error: 'Este pedido já possui uma solicitação ou não está mais elegível.' });
      }
      console.error('Erro ao registrar solicitação de troca:', error);
      return res.status(500).json({ error: 'Erro ao registrar solicitação de troca.' });
    }
  }
}