import { Router } from 'express';
import { ProdutoRepositoryImpl } from '../repositories/ProdutoRepositoryImpl.js';
import { ProdutoServiceImpl } from '../services/ProdutoServiceImpl.js';
import { ProdutoController } from '../controller/ProdutoController.js';
import { PedidoController } from '../controller/PedidoController.js';
import { adminAuth } from '../middlewares/adminAuth.js';

const routes = Router();

// Composition Root
const produtoRepository = new ProdutoRepositoryImpl();
const produtoService = new ProdutoServiceImpl(produtoRepository);
const produtoController = new ProdutoController(produtoService);
const pedidoController = new PedidoController();

// Autenticação do Painel Lojista
routes.post('/admin/login', (req, res) => {
  const { email, senha } = req.body;
  const adminUser = process.env.ADMIN_USER || 'admin@ateliermoda.com.br';
  const adminPass = process.env.ADMIN_PASS || 'atelier2026';
  const adminToken = process.env.ADMIN_TOKEN || 'token-secreto-atelier-moda-2026';

  if (email === adminUser && senha === adminPass) {
    return res.json({ token: adminToken, usuario: adminUser });
  }

  return res.status(401).json({ error: 'E-mail ou senha de administrador inválidos.' });
});

// Endpoints Públicos da Vitrine e Pós-Venda
routes.get('/produtos', produtoController.listar);
routes.post('/pedidos', (req, res) => pedidoController.criar(req, res));
routes.post('/trocas', (req, res) => pedidoController.solicitarTroca(req, res));

// Endpoints Protegidos (Exigem x-admin-token)
routes.get('/pedidos', adminAuth, (req, res) => pedidoController.listar(req, res));
routes.post('/produtos', adminAuth, produtoController.criar);
routes.post('/produtos/:id/variantes', adminAuth, produtoController.adicionarVariante);
routes.patch('/produtos/variantes/:sku/estoque', adminAuth, produtoController.atualizarEstoque);
routes.delete('/produtos/:id', adminAuth, produtoController.remover);
routes.patch('/pedidos/:id/entregar', adminAuth, (req, res) =>
  pedidoController.marcarEntregue(req, res)
);

export { routes };