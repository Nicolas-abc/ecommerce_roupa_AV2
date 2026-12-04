import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import multer from 'multer';
import { routes } from './routes/index.js';
import { AppError } from './errors/appError.js';
import { uploadDirectory } from './middlewares/productImageUpload.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3333;

const requiredEnv = ['DATABASE_URL', 'ADMIN_USER', 'ADMIN_PASS'];
const missingEnv = requiredEnv.filter((name) => !process.env[name]?.trim());
if (missingEnv.length > 0) {
  throw new Error(`Variáveis de ambiente obrigatórias ausentes: ${missingEnv.join(', ')}`);
}

const allowedOrigins = (process.env.CORS_ORIGINS || 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

app.disable('x-powered-by');
app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin && !allowedOrigins.includes(origin)) {
    return res.status(403).json({ erro: 'Origem não autorizada.' });
  }
  return next();
});
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
        return;
      }
      callback(new Error('Origem não autorizada pelo CORS.'));
    },
  })
);
app.use(express.json({ limit: '100kb' }));
app.use('/uploads', express.static(uploadDirectory, { index: false, maxAge: '1d' }));

app.get('/', (_req, res) => {
  return res.status(200).json({ status: 'API Atelier Moda rodando' });
});

app.get('/.well-known/appspecific/com.chrome.devtools.json', (req, res) => {
  return res.status(204).send();
});

app.use('/api', routes);

app.use((error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  if (
    typeof error === 'object' &&
    error !== null &&
    'type' in error &&
    error.type === 'entity.parse.failed'
  ) {
    return res.status(400).json({ erro: 'Corpo JSON inválido.' });
  }

  if (error instanceof AppError) {
    return res.status(error.statusCode).json({ erro: error.message });
  }
  if (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === 'LIMIT_FILE_SIZE'
  ) {
    return res.status(413).json({ erro: 'A imagem deve ter no máximo 5 MB.' });
  }
  if (error instanceof multer.MulterError) {
    return res.status(400).json({ erro: 'Não foi possível processar o arquivo enviado.' });
  }

  console.error('Erro não tratado na API:', error);
  return res.status(500).json({ erro: 'Erro interno do servidor.' });
});

app.listen(PORT, () => {
  console.log(`Servidor rodando em http://localhost:${PORT}`);
});