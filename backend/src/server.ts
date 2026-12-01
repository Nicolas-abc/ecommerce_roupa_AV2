import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { routes } from './routes/index.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3333;

app.use(cors());
app.use(express.json()); // Ensina o Express a ler JSON no corpo das requisições (req.body)
app.get('/', (req, res) => {
  return res.status(200).json({ status: 'API Atelier Moda rodando na porta 3333' });
});

app.get('/.well-known/appspecific/com.chrome.devtools.json', (req, res) => {
  return res.status(204).send();
});

app.use(routes);
app.use('/api', routes);

app.listen(PORT, () => {
  console.log(`Servidor rodando em http://localhost:${PORT}`);
});