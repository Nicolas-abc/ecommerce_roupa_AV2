import type { NextFunction, Request, Response } from 'express';

export function adminAuth(req: Request, res: Response, next: NextFunction) {
  const tokenRecebido = req.headers['x-admin-token'];
  const tokenEsperado = process.env.ADMIN_TOKEN || 'token-secreto-atelier-moda-2026';

  if (!tokenRecebido || tokenRecebido !== tokenEsperado) {
    return res.status(401).json({
      erro: 'Acesso negado. Faça login como administrador para executar esta ação.',
    });
  }

  return next();
}