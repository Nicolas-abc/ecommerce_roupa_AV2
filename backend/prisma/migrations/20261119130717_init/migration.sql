CREATE TABLE "Produto" (
    "id" SERIAL NOT NULL,
    "nome" TEXT NOT NULL,
    "descricao" TEXT,
    "precoBase" DECIMAL(10,2) NOT NULL,
    "categoria" TEXT NOT NULL,
    "composicaoTextil" TEXT,
    "imagemUrl" TEXT,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Produto_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "VarianteProduto" (
    "id" TEXT NOT NULL,
    "sku" TEXT NOT NULL,
    "cor" TEXT NOT NULL,
    "tamanho" TEXT NOT NULL,
    "quantidadeEstoque" INTEGER NOT NULL DEFAULT 0,
    "imagemUrl" TEXT,
    "produtoId" INTEGER NOT NULL,

    CONSTRAINT "VarianteProduto_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "VarianteProduto_sku_key" ON "VarianteProduto"("sku");

ALTER TABLE "VarianteProduto"
ADD CONSTRAINT "VarianteProduto_produtoId_fkey"
FOREIGN KEY ("produtoId") REFERENCES "Produto"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "Pedido" (
    "id" SERIAL NOT NULL,
    "clienteNome" TEXT NOT NULL,
    "clienteEmail" TEXT NOT NULL,
    "clienteCpf" TEXT NOT NULL,
    "metodoPagamento" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PAGO',
    "valorTotal" DECIMAL(10,2) NOT NULL,
    "entregueEm" TIMESTAMP(3),
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Pedido_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ItemPedido" (
    "id" SERIAL NOT NULL,
    "pedidoId" INTEGER NOT NULL,
    "varianteSku" TEXT NOT NULL,
    "nomeProduto" TEXT NOT NULL,
    "cor" TEXT NOT NULL,
    "tamanho" TEXT NOT NULL,
    "quantidade" INTEGER NOT NULL,
    "precoUnitario" DECIMAL(10,2) NOT NULL,

    CONSTRAINT "ItemPedido_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "ItemPedido"
ADD CONSTRAINT "ItemPedido_pedidoId_fkey"
FOREIGN KEY ("pedidoId") REFERENCES "Pedido"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "SolicitacaoTroca" (
    "id" SERIAL NOT NULL,
    "pedidoId" INTEGER NOT NULL,
    "motivo" TEXT NOT NULL,
    "acaoDesejada" TEXT NOT NULL,
    "codigoPostagem" TEXT NOT NULL,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SolicitacaoTroca_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "SolicitacaoTroca"
ADD CONSTRAINT "SolicitacaoTroca_pedidoId_fkey"
FOREIGN KEY ("pedidoId") REFERENCES "Pedido"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
