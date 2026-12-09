import { Router } from 'express';
import { ProdutoRepositoryImpl } from '../repositories/ProdutoRepositoryImpl.js';
import { ProdutoServiceImpl } from '../services/ProdutoServiceImpl.js';
import { ProdutoController } from '../controller/ProdutoController.js';
import { PedidoController } from '../controller/PedidoController.js';
import { adminAuth } from '../middlewares/adminAuth.js';
import { uploadProductImage } from '../middlewares/productImageUpload.js';
import { timingSafeEqual } from 'node:crypto';
import { createAdminSession, revokeAdminSession } from '../middlewares/adminSession.js';

const routes = Router();

// Composition Root
const produtoRepository = new ProdutoRepositoryImpl();
const produtoService = new ProdutoServiceImpl(produtoRepository);
const produtoController = new ProdutoController(produtoService);
const pedidoController = new PedidoController();

function compareSecrets(received: string, expected: string): boolean {
  const receivedBuffer = Buffer.from(received);
  const expectedBuffer = Buffer.from(expected);
  if (receivedBuffer.length !== expectedBuffer.length) return false;
  return timingSafeEqual(receivedBuffer, expectedBuffer);
}

// Autenticação do Painel Lojista
routes.post('/admin/login', (req, res) => {
  const { email, senha } = req.body ?? {};
  const adminUser = process.env.ADMIN_USER;
  const adminPass = process.env.ADMIN_PASS;

  if (
    typeof email === 'string' &&
    typeof senha === 'string' &&
    adminUser &&
    adminPass &&
    compareSecrets(email, adminUser) &&
    compareSecrets(senha, adminPass)
  ) {
    const token = createAdminSession();
    return res.json({ token, usuario: adminUser });
  }

  return res.status(401).json({ error: 'E-mail ou senha de administrador inválidos.' });
});

routes.post('/admin/logout', adminAuth, (req, res) => {
  const token = req.headers['x-admin-token'];
  if (typeof token === 'string') {
    revokeAdminSession(token);
  }
  return res.status(204).send();
});

// Endpoints Públicos da Vitrine e Pós-Venda
routes.get('/produtos', produtoController.listar);
routes.post('/pedidos', (req, res) => pedidoController.criar(req, res));
routes.post('/trocas', (req, res) => pedidoController.solicitarTroca(req, res));

// Endpoints Protegidos (Exigem x-admin-token)
routes.get('/pedidos', adminAuth, (req, res) => pedidoController.listar(req, res));
routes.post('/produtos', adminAuth, uploadProductImage.single('imagem'), produtoController.criar);
routes.post('/produtos/:id/variantes', adminAuth, produtoController.adicionarVariante);
routes.patch('/produtos/variantes/:sku/estoque', adminAuth, produtoController.atualizarEstoque);
routes.delete('/produtos/:id', adminAuth, produtoController.remover);
routes.patch('/pedidos/:id/entregar', adminAuth, (req, res) =>
  pedidoController.marcarEntregue(req, res)
);

export { routes };
