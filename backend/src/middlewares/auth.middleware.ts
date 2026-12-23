import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';

export type UserRole = 'SUPER_ADMIN' | 'OWNER' | 'EMPLOYEE';

export interface AuthUser {
  id: string;
  username: string;
  email: string | null;
  full_name: string;
  role: UserRole;
  unit_id: string | null;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthUser;
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';

  if (!token) {
    res.status(401).json({ code: 'UNAUTHORIZED', message: 'Token de autenticação ausente.' });
    return;
  }

  try {
    const decoded = jwt.verify(token, env.jwtSecret) as {
      sub: string;
      username?: string;
      email?: string | null;
      full_name?: string;
      role: UserRole;
      unit_id?: string | null;
    };

    req.user = {
      id: decoded.sub,
      username: decoded.username || '',
      email: decoded.email ?? null,
      full_name: decoded.full_name || decoded.username || '',
      role: decoded.role,
      unit_id: decoded.unit_id ?? null,
    };
    next();
  } catch {
    res.status(401).json({ code: 'INVALID_TOKEN', message: 'Token inválido ou expirado.' });
  }
}

export function requireOwner(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  if (!req.user || (req.user.role !== 'OWNER' && req.user.role !== 'SUPER_ADMIN')) {
    res.status(403).json({ code: 'FORBIDDEN', message: 'Acesso restrito a proprietários.' });
    return;
  }
  next();
}

export function requireSuperAdmin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  if (!req.user || req.user.role !== 'SUPER_ADMIN') {
    res.status(403).json({ code: 'SUPER_ADMIN_REQUIRED', message: 'Acesso exclusivo do SuperAdmin.' });
    return;
  }
  next();
}
