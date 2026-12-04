import type { NextFunction, Request, Response } from 'express';
import { hasActiveAdminSession } from './adminSession.js';

export function adminAuth(req: Request, res: Response, next: NextFunction) {
  const tokenRecebido = req.headers['x-admin-token'];

  if (typeof tokenRecebido !== 'string' || !hasActiveAdminSession(tokenRecebido)) {
    return res.status(401).json({
      erro: 'Acesso negado. Faça login como administrador para executar esta ação.',
    });
  }

  return next();
}