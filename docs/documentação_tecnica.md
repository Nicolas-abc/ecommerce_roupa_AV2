# Documentação Técnica e Especificação de Requisitos (AV2)
**Projeto:** Atelier Moda — Plataforma E-Commerce B2C de Vestuário
**Repositório Oficial:** https://github.com/Nicolas-abc/ecomerce_roupa_AV2

---

## 1. Apresentação e Equipe de Desenvolvimento

O **Atelier Moda** é uma aplicação web full-stack de comércio eletrônico B2C voltada ao varejo de moda e vestuário. O sistema contempla o ciclo completo de operação digital:

* **Vitrine Pública (`/`):** Catálogo editorial responsivo com busca textual, filtro por categoria, seleção de variantes por cor e tamanho (SKU), guia de medidas e sacola lateral com cálculo automático de frete grátis (`≥ R$ 299,00`).
* **Checkout Acadêmico e Pós-Venda:** Simulação de pagamento que registra o pedido como pago e baixa o estoque transacionalmente; não há integração com provedor financeiro nem cobrança real. O portal demonstra o fluxo de trocas e devoluções conforme o Código de Defesa do Consumidor (CDC Art. 49).
* **Painel Administrativo (`/admin`):** Área restrita autenticada via token (`x-admin-token`) com indicadores executivos (KPIs), cadastro de produtos e SKUs, reposição de estoque com alerta de escassez (`≤ 3 unidades`) e confirmação de entrega de pedidos.

### Tabela 1.1 — Integrantes e Papéis Técnicos

| Integrante | Papel Técnico | Responsabilidades Principais |
| :--- | :--- | :--- |
| **Nicolas Andrey** | Desenvolvedor Full-Stack & Líder Técnico | Arquitetura geral do sistema, integração Frontend/Backend, regras de registro de pedidos e especificação do **UC01**. |
| **Marlos Cesar** | Desenvolvedor Frontend UI/UX & SPA | Implementação da vitrine pública, sacola lateral, responsividade em Tailwind CSS e especificação do **UC02**. |
| **Yuri Galvão** | Desenvolvedor Backend & Banco de Dados | Modelagem relacional no Prisma/PostgreSQL, endpoints RESTful, regras do CDC e especificação do **UC03**. |
| **Victor Galvão** | Engenheiro DevOps, Segurança & QA | Autenticação administrativa (`x-admin-token`), conteinerização Docker, testes e especificação do **UC04**. |

---

## 2. Arquitetura do Sistema (Padrão MVC / Camadas)

O sistema adota uma arquitetura **Cliente-Servidor (RESTful)** desacoplada em três camadas:

1. **Camada de Apresentação (`frontend/`):** Single Page Application (SPA) construída em **React 19 + TypeScript + Vite + Tailwind CSS 4**. Centraliza as chamadas HTTP no cliente `src/services/api.ts` utilizando `fetch` nativo e injeta o cabeçalho `x-admin-token` nas rotas administrativas.
2. **Camada de Aplicação e Domínio (`backend/`):** API RESTful em **Node.js + Express + TypeScript**, organizada sob o padrão em camadas (**Controller → Service → Repository**):
   * **Controllers (`src/controller/`):** Recebem requisições HTTP, validam parâmetros de entrada e retornam códigos de status semânticos (`200`, `201`, `400`, `401`, `404`, `500`).
   * **Services (`src/services/`):** Implementam as regras de negócio (`RN01`–`RN12`), transações atômicas de estoque e cálculo de prazos legais.
   * **Repositories (`src/repositories/`):** Isolam o acesso a dados por meio de interfaces (`IProdutoRepository → ProdutoRepositoryImpl`) implementadas com **Prisma ORM**.
3. **Camada de Persistência (PostgreSQL 16):** Banco de dados relacional executado em container Docker, garantindo integridade referencial e isolamento transacional.

---

## 3. Modelagem de Dados (Entidades e Relacionamentos)

| Entidade | Atributos Principais | Relacionamentos e Restrições |
| :--- | :--- | :--- |
| **Produto** | `id`, `nome`, `descricao`, `precoBase`, `categoria`, `composicaoTextil` | `1:N` com `VarianteProduto`. Agrupa variações físicas de cor e tamanho. |
| **VarianteProduto** | `id`, `sku` (Unique), `cor`, `tamanho`, `quantidadeEstoque`, `produtoId` | `N:1` com `Produto`. Controla o saldo individual por grade (`P`, `M`, `G`, `GG`). |
| **Pedido** | `id`, `clienteNome`, `clienteEmail`, `clienteCpf` mascarado, `metodoPagamento`, `status`, `entregueEm`, `criadoEm` | `1:N` com `ItemPedido` e `1:N` com `SolicitacaoTroca`. O sistema valida o CPF no checkout, mas guarda somente os quatro últimos dígitos. |
| **ItemPedido** | `id`, `pedidoId`, `varianteSku`, `quantidade`, `precoUnitario` | Registra o SKU, a quantidade simulada no pedido e o preço unitário; o estoque é debitado durante a transação acadêmica. |
| **SolicitacaoTroca** | `id`, `pedidoId`, `motivo`, `acaoDesejada`, `codigoPostagem`, `criadoEm` | `N:1` com `Pedido`. Aceita `TROCA_TAMANHO`, `VALE_COMPRAS` ou `REEMBOLSO`. |

---

## 4. Casos de Uso (UC01 – UC04)

### UC01 — Gestão de Catálogo e Controle de Estoque (`/admin`)
* **Ator Principal:** Administrador da Loja.
* **Pré-condição:** Sessão autenticada com `x-admin-token` válido (`UC04`).
* **Fluxo Principal:**
  1. O administrador preenche os dados do produto pai (`nome`, `descricao`, `precoBase`, `categoria`, `composicaoTextil`) e adiciona uma ou mais variantes (`sku`, `cor`, `tamanho`, `quantidadeEstoque`).
  2. O sistema valida a unicidade de cada código `sku` e persiste o catálogo via `POST /api/produtos`.
  3. Para reposição posterior, o administrador informa o novo saldo da variante e o sistema atualiza o estoque via `PATCH /api/produtos/variantes/:sku/estoque`.

### UC02 — Navegação na Vitrine e Registro de Pedido (`/`)
* **Ator Principal:** Cliente / Visitante.
* **Fluxo Principal:**
  1. O cliente navega pela vitrine pública, filtra por categoria ou busca textual e seleciona cor e tamanho disponíveis.
  2. O sistema calcula dinamicamente o subtotal e aplica frete grátis (`≥ R$ 299,00`) ou frete fixo (`R$ 24,90`).
  3. No checkout, o cliente preenche nome, e-mail, CPF e método de pagamento (*Lazy Registration*, sem necessidade de senha prévia).
  4. O backend valida os itens e executa a simulação acadêmica: registra o pedido com status `PAGO` e baixa o estoque na mesma transação. Nenhum pagamento real é processado.

### UC03 — Pós-Venda, Confirmação de Entrega e Trocas (CDC Art. 49)
* **Atores:** Administrador (confirmação de entrega) e Cliente (solicitação de troca/devolução).
* **Fluxo Principal:**
  1. O administrador marca o pedido como entregue (`PATCH /api/pedidos/:id/entregar`), gravando o carimbo temporal `entregueEm`.
  2. No portal de pós-venda, o cliente informa o número do pedido, o motivo e a ação desejada (`TROCA_TAMANHO`, `VALE_COMPRAS` ou `REEMBOLSO`).
  3. O sistema verifica se o pedido está com status `ENTREGUE` e se a solicitação ocorre dentro de **7 dias corridos** a partir de `entregueEm`.
  4. Estando dentro do prazo legal, o sistema registra a solicitação (`POST /api/trocas`) e gera o código de autorização de postagem reversa.

### UC04 — Autenticação Administrativa e Proteção de Rotas (`/admin`)
* **Ator Principal:** Administrador da Loja.
* **Fluxo Principal:**
  1. O administrador acessa `/admin` e insere a chave de acesso administrativa.
  2. O frontend envia e-mail e senha para `POST /api/admin/login`. O backend compara esses dados com `ADMIN_USER` e `ADMIN_PASS` do arquivo de ambiente e retorna um token aleatório.
  3. O frontend guarda esse token durante a sessão e envia o cabeçalho `x-admin-token` nas rotas protegidas. O backend mantém tokens ativos na memória; ao reiniciar, as sessões são encerradas. A configuração é adequada para a demonstração acadêmica.

---

## 5. Regras de Negócio (RN01 – RN12)

* **RN01 (Unicidade de SKU):** Nenhum código SKU pode ser cadastrado em duplicidade no banco de dados.
* **RN02 (Preços e Quantidades Positivas):** Todo produto deve possuir `precoBase > 0` e toda variante deve possuir `quantidadeEstoque >= 0`.
* **RN03 (Alerta de Estoque Baixo):** Variantes com saldo entre `1` e `3` unidades (`≤ 3 unidades`) exibem indicador visual de escassez na vitrine e no painel administrativo.
* **RN04 (Bloqueio de Item Esgotado):** Variantes com `quantidadeEstoque === 0` ficam indisponíveis para seleção e adição à sacola.
* **RN05 (Checkout acadêmico):** A criação do pedido e a baixa de estoque ocorrem na mesma transação (`prisma.$transaction`). O status `PAGO` representa somente a simulação acadêmica; pagamentos reais e sua confirmação ainda não estão implementados.
* **RN06 (Lazy Registration):** O cliente não precisa criar conta ou senha para comprar; seus dados básicos são vinculados diretamente ao registro do pedido.
* **RN07 (Política de Frete):** Pedidos com subtotal igual ou superior a **R$ 299,00** recebem frete grátis (**R$ 0,00**); pedidos abaixo desse valor recebem frete fixo de **R$ 24,90**.
* **RN08 (Pré-requisito de Entrega para Troca):** Nenhuma solicitação de troca ou devolução pode ser aberta enquanto o pedido não estiver com status `ENTREGUE`.
* **RN09 (Prazo Legal de Arrependimento — CDC Art. 49):** Solicitações de troca ou devolução só são aceitas até **7 dias corridos** contados a partir de `entregueEm`.
* **RN10 (Geração de Postagem Reversa):** Toda solicitação de troca aprovada gera automaticamente um código único de autorização de postagem.
* **RN11 (Isolamento de Rotas Administrativas):** Operações de escrita no catálogo, ajuste de estoque e confirmação de entrega exigem cabeçalho `x-admin-token` válido.
* **RN12 (Proteção de Segredos e CORS):** Credenciais (`DATABASE_URL`, `ADMIN_USER`, `ADMIN_PASS`) ficam em arquivos `.env` ignorados pelo Git, e a API restringe origens via política CORS.

---

## 6. Contratos da API REST (`http://localhost:3333/api`)

### 6.1. Login administrativo

`POST /api/admin/login` recebe as credenciais configuradas em `ADMIN_USER` e `ADMIN_PASS`:

```json
{
  "email": "admin@example.com",
  "senha": "change-me"
}
```

Em caso de sucesso, a API retorna um token de sessão. As rotas administrativas recebem esse valor no cabeçalho `x-admin-token`.

### 6.2. Rotas principais

| Método | Rota | Acesso | Uso |
| --- | --- | --- | --- |
| `GET` | `/produtos` | Público | Lista produtos ativos e variantes. |
| `POST` | `/pedidos` | Público | Cria pedido com pagamento simulado e baixa estoque. |
| `POST` | `/trocas` | Público | Solicita troca após entrega, respeitando o prazo configurado. |
| `GET` | `/pedidos` | Administrador | Lista pedidos. |
| `POST` | `/produtos` | Administrador | Cadastra produto e variantes. |
| `POST` | `/produtos/:id/variantes` | Administrador | Adiciona uma variante. |
| `PATCH` | `/produtos/variantes/:sku/estoque` | Administrador | Atualiza estoque. |
| `DELETE` | `/produtos/:id` | Administrador | Desativa produto. |
| `PATCH` | `/pedidos/:id/entregar` | Administrador | Registra entrega. |

Para iniciar o ambiente local, veja o [guia da raiz do projeto](../README.md).
