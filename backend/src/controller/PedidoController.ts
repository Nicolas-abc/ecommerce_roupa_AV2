import type { Request, Response } from 'express';
import { prisma } from '../lib/prisma.js';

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
    } catch (error: any) {
      return res.status(500).json({ error: error.message || 'Erro ao listar pedidos.' });
    }
  }

  async criar(req: Request, res: Response) {
    try {
      const { clienteNome, clienteEmail, clienteCpf, metodoPagamento, itens } = req.body;

      if (!clienteNome || !clienteEmail || !clienteCpf || !Array.isArray(itens) || itens.length === 0) {
        return res.status(400).json({ error: 'Dados do cliente e itens do pedido são obrigatórios.' });
      }

      const pedidoCriado = await prisma.$transaction(async (tx) => {
        let subtotal = 0;
        const itensPreparados: Array<{
          varianteSku: string;
          nomeProduto: string;
          cor: string;
          tamanho: string;
          quantidade: number;
          precoUnitario: number;
        }> = [];

        for (const item of itens) {
          const variante = await tx.varianteProduto.findUnique({
            where: { sku: item.varianteSku },
            include: { produto: true },
          });

          if (!variante) {
            throw new Error(`SKU '${item.varianteSku}' não encontrado.`);
          }

          if (variante.quantidadeEstoque < item.quantidade) {
            throw new Error(
              `Estoque insuficiente para ${variante.produto.nome} (${variante.cor}/${variante.tamanho}). Disponível: ${variante.quantidadeEstoque} un.`
            );
          }

          const precoUnitario = Number(variante.produto.precoBase);
          subtotal += precoUnitario * item.quantidade;

          itensPreparados.push({
            varianteSku: variante.sku,
            nomeProduto: variante.produto.nome,
            cor: variante.cor,
            tamanho: variante.tamanho,
            quantidade: item.quantidade,
            precoUnitario,
          });

          await tx.varianteProduto.update({
            where: { sku: variante.sku },
            data: { quantidadeEstoque: { decrement: item.quantidade } },
          });
        }

        const frete = subtotal >= 299 ? 0 : 24.9;
        const valorTotal = subtotal + frete;

        return tx.pedido.create({
          data: {
            clienteNome,
            clienteEmail,
            clienteCpf,
            metodoPagamento: metodoPagamento || 'PIX',
            status: 'PAGO',
            valorTotal,
            itens: {
              create: itensPreparados,
            },
          },
          include: {
            itens: true,
            solicitacoesTroca: true,
          },
        });
      });

      return res.status(201).json(pedidoCriado);
    } catch (error: any) {
      return res.status(400).json({ error: error.message || 'Erro ao processar pedido.' });
    }
  }

  async marcarEntregue(req: Request, res: Response) {
    try {
      const id = Number(req.params.id);
      const pedido = await prisma.pedido.findUnique({ where: { id } });

      if (!pedido) {
        return res.status(404).json({ error: 'Pedido não encontrado.' });
      }

      const atualizado = await prisma.pedido.update({
        where: { id },
        data: {
          status: 'ENTREGUE',
          entregueEm: new Date(),
        },
        include: {
          itens: true,
          solicitacoesTroca: true,
        },
      });

      return res.json(atualizado);
    } catch (error: any) {
      return res.status(400).json({ error: error.message || 'Erro ao confirmar entrega.' });
    }
  }

  async solicitarTroca(req: Request, res: Response) {
    try {
      const { pedidoId, motivo, acaoDesejada } = req.body;
      const id = Number(pedidoId);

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
      if (diasCorridos > 7) {
        return res.status(400).json({
          error: 'Prazo legal de 7 dias corridos (CDC Art. 49) expirado para este pedido.',
        });
      }

      const codigoPostagem = `REV-${Math.floor(100000 + Math.random() * 900000)}-BR`;

      const [solicitacao] = await prisma.$transaction([
        prisma.solicitacaoTroca.create({
          data: {
            pedidoId: id,
            motivo,
            acaoDesejada: acaoDesejada || 'TROCA_TAMANHO',
            codigoPostagem,
          },
        }),
        prisma.pedido.update({
          where: { id },
          data: { status: 'TROCA_SOLICITADA' },
        }),
      ]);

      return res.status(201).json(solicitacao);
    } catch (error: any) {
      return res.status(400).json({ error: error.message || 'Erro ao registrar solicitação de troca.' });
    }
  }
}