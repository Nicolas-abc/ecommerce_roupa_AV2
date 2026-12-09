# Atelier Moda

Projeto acadêmico de loja virtual. O sistema demonstra catálogo, variantes de produto, estoque, pedidos, painel administrativo e solicitações de troca. O pagamento é **simulado**: criar um pedido marca-o como `PAGO`, sem cobrança real.

## Requisitos

- Docker Desktop ou Docker Engine com Docker Compose
- Git, caso vá clonar o repositório

## Iniciar o projeto

Na pasta raiz do projeto, crie os arquivos de configuração locais:

```bash
cp .env.example .env
cp backend/.env.example backend/.env
```

Os arquivos `.env` contêm configurações locais e não devem ser enviados ao Git. Para uma apresentação local, os valores de exemplo funcionam; troque a senha administrativa se outras pessoas tiverem acesso ao computador.

Inicie os serviços:

```bash
docker compose up --build
```

Na primeira inicialização, o Docker cria o banco e o backend aplica as migrações antes de iniciar a API.

| Serviço | Endereço |
| --- | --- |
| Loja e painel | http://localhost:5173 |
| API | http://localhost:3333 |
| Banco PostgreSQL | localhost:5432 |

Para abrir o painel, acesse http://localhost:5173/admin e use o `ADMIN_USER` e o `ADMIN_PASS` configurados em `backend/.env`. Depois, cadastre produtos para que apareçam na vitrine.

Para parar os serviços sem apagar os dados do banco:

```bash
docker compose down
```

Não use `docker compose down -v` se quiser preservar o banco e as imagens enviadas.

## Verificações

Os comandos abaixo podem ser executados nos diretórios indicados:

```bash
cd backend
npm test
npm run build
```

```bash
cd frontend
npm run lint
npm run build
```

Os testes atuais cobrem validações de produto e CPF. Eles não substituem uma verificação manual do fluxo com o banco: cadastrar produto, comprar, confirmar entrega e solicitar troca.

## Limites da demonstração

- O checkout aprova o pagamento automaticamente para fins acadêmicos; não existe integração financeira.
- As sessões administrativas ficam na memória do backend e são encerradas quando ele reinicia.
- O CPF é validado no checkout, mas o sistema guarda e retorna somente os quatro últimos dígitos.

Consulte [`docs/documentação_tecnica.md`](docs/documenta%C3%A7%C3%A3o_tecnica.md) para requisitos e arquitetura e [`backend/DOCUMENTACAO_TECNICA.md`](backend/DOCUMENTACAO_TECNICA.md) para upload de imagens.
