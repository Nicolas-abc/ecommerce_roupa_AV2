# Documentação Técnica — Atelier Moda (E-commerce Full-Stack)

## 1. Visão Geral da Arquitetura

O sistema segue uma arquitetura **Cliente-Servidor (RESTful)** desacoplada, dividida em três camadas principais:

1. **Camada de Apresentação (`frontend/`):** Single Page Application (SPA) desenvolvida em **React 18 + TypeScript + Vite**, utilizando Tailwind CSS para estilização responsiva. A comunicação HTTP é centralizada no módulo `src/services/api.ts` via `fetch` nativo.
2. **Camada de Aplicação e Domínio (`backend/`):** API REST em **Node.js + Express + TypeScript**, estruturada sob o padrão arquitetural em camadas (**Controller → Service → Repository**):
   * **Controllers (`src/controller/`):** Recebem as requisições HTTP, validam payloads de entrada e retornam status codes semânticos (`200`, `201`, `400`, `404`, `500`).
   * **Services (`src/services/`):** Encapsulam as regras de negócio (validação de unicidade de SKU, cálculo de frete grátis acima de R$ 299,00, baixa atômica de estoque e cálculo da janela legal de 7 dias do CDC para trocas).
   * **Repositories (`src/repositories/`):** Abstraem o acesso à persistência utilizando **Prisma ORM**, isolando queries SQL da lógica de domínio.
3. **Camada de Persistência (PostgreSQL 16):** Banco de dados relacional executado em container Docker (`postgres-ecommerce`), garantindo integridade referencial entre produtos, variantes (SKUs), pedidos e solicitações de troca.

---

## 2. Modelagem de Dados (Entidades e Relacionamentos)

| Entidade | Atributos Principais | Relacionamentos e Restrições |
| :--- | :--- | :--- |
| **Produto** | `id`, `nome`, `descricao`, `precoBase`, `categoria`, `composicaoTextil` | `1:N` com `VarianteProduto`. Um produto agrupa variações físicas de cor e tamanho. |
| **VarianteProduto** | `id`, `sku` (Unique), `cor`, `tamanho`, `quantidadeEstoque`, `produtoId` | `N:1` com `Produto`. Controla o saldo individual por grade (`P`, `M`, `G`, `GG`). |
| **Pedido** | `id`, `clienteNome`, `clienteEmail`, `clienteCpf`, `metodoPagamento`, `status`, `entregueEm`, `criadoEm` | `1:N` com `ItemPedido` e `1:N` com `SolicitacaoTroca`. |
| **ItemPedido** | `id`, `pedidoId`, `varianteSku`, `quantidade`, `precoUnitario` | Vincula o SKU adquirido e a quantidade debitada do estoque no ato do checkout. |
| **SolicitacaoTroca** | `id`, `pedidoId`, `motivo`, `acaoDesejada`, `codigoPostagem`, `criadoEm` | `N:1` com `Pedido`. Permite `TROCA_TAMANHO` ou `CREDITO_LOJA`. |

---

## 3. Especificação dos Casos de Uso e Regras de Negócio

### UC01 — Gestão de Catálogo e Controle de Estoque (`/admin`)
* **Unicidade de SKU:** Antes de persistir uma nova peça, `ProdutoServiceImpl` verifica via `findBySku` se o código SKU já existe no banco, bloqueando duplicidades.
* **Reposicionamento de Saldo:** O endpoint `PATCH /api/produtos/variantes/:sku/estoque` permite alimentar ou corrigir o saldo de uma variante específica sem alterar os dados cadastrais do produto pai.

### UC02 — Experiência de Compra e Checkout Sob Demanda (`/`)
* **Indicador de Escassez:** Variantes com `0 < quantidadeEstoque <= 3` exibem alerta visual de *Últimas unidades*; variantes com saldo `0` bloqueiam adição à sacola.
* **Regra de Frete:** Pedidos com subtotal $\ge \text{R\$ } 299,00$ recebem isenção automática de frete; abaixo desse valor, aplica-se tarifa fixa de $\text{R\$ } 24,90$.
* **Lazy Registration:** O visitante navega livremente pelo catálogo sem autenticação prévia; a identificação é exigida apenas no fechamento do pedido e armazenada em `localStorage` com opção de consentimento LGPD.
* **Integridade de Estoque:** Ao confirmar o pedido (`POST /api/pedidos`), o backend valida se há saldo suficiente para todos os itens antes de efetuar a baixa em estoque.

### UC03 — Pós-Venda e Trocas (Conformidade CDC Art. 49)
* **Marco Temporal de Entrega:** O endpoint `PATCH /api/pedidos/:id/entregar` registra a data/hora efetiva da entrega (`entregueEm`) e altera o status do pedido para `ENTREGUE`.
* **Validação da Janela de 7 Dias:** No endpoint `POST /api/trocas`, o serviço calcula a diferença em dias corridos entre a data atual e `entregueEm`. Solicitações feitas antes da entrega ou após **7 dias corridos** são rejeitadas; solicitações válidas geram um código de autorização de postagem reversa.

---

## 4. Contratos da API REST (`http://localhost:3333/api`)

### 4.1. Cadastrar Produto e Variante
* **Rota:** `POST /api/produtos`
* **Payload (JSON):**
```json
{
  "nome": "Jaqueta Sarja Minimal",
  "descricao": "Corte reto com botões metálicos",
  "precoBase": 329.90,
  "categoria": "Casacos",
  "composicaoTextil": "100% Algodão",
  "variantes": [
    {
      "sku": "JAQ-PRT-M",
      "cor": "Preto",
      "tamanho": "M",
      "quantidadeEstoque": 5
    }
  ]
}
```
* **Respostas:** `201 Created` (objeto criado) | `400 Bad Request` (SKU duplicado ou campos obrigatórios ausentes).

### 4.2. Atualizar Estoque por SKU
* **Rota:** `PATCH /api/produtos/variantes/:sku/estoque`
* **Payload (JSON):**
```json
{
  "quantidadeEstoque": 12
}
```
* **Respostas:** `200 OK` | `404 Not Found` (SKU não localizado).

### 4.3. Finalizar Pedido (Checkout)
* **Rota:** `POST /api/pedidos`
* **Payload (JSON):**
```json
{
  "clienteNome": "Nicolas Silva",
  "clienteEmail": "nicolas@email.com",
  "clienteCpf": "12345678900",
  "metodoPagamento": "PIX",
  "itens": [
    {
      "varianteSku": "JAQ-PRT-M",
      "quantidade": 1
    }
  ]
}
```
* **Respostas:** `201 Created` (retorna `id` do pedido confirmado) | `400 Bad Request` (estoque insuficiente).

### 4.4. Confirmar Entrega e Solicitar Troca
* **Confirmar Entrega:** `PATCH /api/pedidos/:id/entregar` → `200 OK`
* **Solicitar Troca:** `POST /api/trocas`
```json
{
  "pedidoId": 1,
  "motivo": "Tamanho ficou pequeno",
  "acaoDesejada": "TROCA_TAMANHO"
}
```
* **Respostas:** `201 Created` (retorna `codigoPostagem`) | `400 Bad Request` (pedido não entregue ou prazo de 7 dias expirado).

---

## 5. Segurança, Variáveis de Ambiente e Controle de Versão

* **Isolamento de Credenciais:** Arquivos `.env` contendo `DATABASE_URL` são ignorados pelo Git via `.gitignore` na raiz do repositório.
* **Política de CORS:** Configurada no servidor Express (`src/server.ts`) para permitir requisições originadas do cliente Vite (`http://localhost:5173`).