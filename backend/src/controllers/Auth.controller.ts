import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { OAuth2Client } from 'google-auth-library';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { env } from '../config/env';
import { AuthenticatedRequest } from '../middlewares/auth.middleware';
import { UserModel, UserRow } from '../models/User.model';

const googleClient = new OAuth2Client(env.googleClientId || undefined);

const googleLoginSchema = z.object({
  credential: z.string().min(10),
});

const localLoginSchema = z.object({
  username: z.string().min(1),
  password: z.string().min(1),
});

const createUserSchema = z.object({
  email: z.string().email().max(160),
  full_name: z.string().min(2).max(150),
  role: z.enum(['OWNER', 'EMPLOYEE', 'SUPER_ADMIN']),
  unit_id: z.string().uuid().nullable().optional(),
});

function buildTokenResponse(user: UserRow) {
  const expiresInSec = env.jwtExpiresInMinutes * 60;
  const accessToken = jwt.sign(
    {
      sub: user.id,
      username: user.username,
      email: user.email,
      full_name: user.full_name,
      role: user.role,
      unit_id: user.unit_id,
    },
    env.jwtSecret,
    { expiresIn: expiresInSec }
  );

  return {
    access_token: accessToken,
    token_type: 'bearer',
    expires_in: expiresInSec,
    user: {
      id: user.id,
      username: user.username,
      email: user.email,
      avatar_url: user.avatar_url,
      full_name: user.full_name,
      role: user.role,
      unit_id: user.unit_id,
      is_active: user.is_active,
    },
  };
}

export class AuthController {
  static async config(_req: Request, res: Response): Promise<void> {
    res.json({
      google_client_id: env.googleClientId || null,
      google_only: env.authGoogleOnly,
    });
  }

  static async googleLogin(req: Request, res: Response): Promise<void> {
    const parsed = googleLoginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ code: 'INVALID_PAYLOAD', message: 'Credencial Google inválida.' });
      return;
    }

    try {
      const ticket = await googleClient.verifyIdToken({
        idToken: parsed.data.credential,
        audience: env.googleClientId || undefined,
      });
      const payload = ticket.getPayload();
      const email = payload?.email?.trim().toLowerCase();

      if (!email || payload?.email_verified === false) {
        res.status(401).json({
          code: 'GOOGLE_EMAIL_UNVERIFIED',
          message: 'E-mail Google não verificado.',
        });
        return;
      }

      const user = await UserModel.findByEmail(email);
      if (!user || !user.is_active) {
        res.status(403).json({
          code: 'EMAIL_NOT_ALLOWED',
          message: 'Esta conta Google não está autorizada ou está inativa.',
        });
        return;
      }

      res.json(buildTokenResponse(user));
    } catch {
      res.status(401).json({
        code: 'INVALID_GOOGLE_TOKEN',
        message: 'Não foi possível validar o token Google.',
      });
    }
  }

  static async login(req: Request, res: Response): Promise<void> {
    if (env.nodeEnv === 'production') {
      res.status(403).json({
        code: 'GOOGLE_ONLY',
        message: 'Em produção, o acesso é exclusivo via conta Google autorizada.',
      });
      return;
    }

    const parsed = localLoginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ code: 'INVALID_PAYLOAD', message: 'Informe usuário e senha.' });
      return;
    }

    const user = await UserModel.findByUsername(parsed.data.username);
    if (!user || !user.is_active || !user.password_hash) {
      res.status(401).json({ code: 'INVALID_CREDENTIALS', message: 'Credenciais inválidas.' });
      return;
    }

    const valid = await bcrypt.compare(parsed.data.password, user.password_hash);
    if (!valid) {
      res.status(401).json({ code: 'INVALID_CREDENTIALS', message: 'Credenciais inválidas.' });
      return;
    }

    res.json(buildTokenResponse(user));
  }

  static async me(req: AuthenticatedRequest, res: Response): Promise<void> {
    if (!req.user) {
      res.status(401).json({ code: 'UNAUTHORIZED', message: 'Não autenticado.' });
      return;
    }
    const user = await UserModel.findById(req.user.id);
    if (!user || !user.is_active) {
      res.status(401).json({ code: 'UNAUTHORIZED', message: 'Usuário inativo ou não encontrado.' });
      return;
    }
    res.json({
      id: user.id,
      username: user.username,
      email: user.email,
      avatar_url: user.avatar_url,
      full_name: user.full_name,
      role: user.role,
      unit_id: user.unit_id,
      is_active: user.is_active,
    });
  }

  static async listUsers(req: AuthenticatedRequest, res: Response): Promise<void> {
    if (!req.user) {
      res.status(401).json({ code: 'UNAUTHORIZED', message: 'Não autenticado.' });
      return;
    }
    const users = await UserModel.listVisibleForRole(req.user.role);
    res.json(users);
  }

  static async createUser(req: AuthenticatedRequest, res: Response): Promise<void> {
    if (!req.user) {
      res.status(401).json({ code: 'UNAUTHORIZED', message: 'Não autenticado.' });
      return;
    }
    const parsed = createUserSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        code: 'VALIDATION_ERROR',
        message: 'Dados inválidos para criação de usuário Google.',
        issues: parsed.error.issues,
      });
      return;
    }
    if (parsed.data.role === 'SUPER_ADMIN' && req.user.role !== 'SUPER_ADMIN') {
      res.status(403).json({
        code: 'SUPER_ADMIN_REQUIRED',
        message: 'Apenas SuperAdmin pode criar outro SuperAdmin.',
      });
      return;
    }
    const existing = await UserModel.findByEmail(parsed.data.email);
    if (existing) {
      res.status(409).json({ code: 'EMAIL_EXISTS', message: 'Este e-mail já está cadastrado.' });
      return;
    }
    const created = await UserModel.createGoogleOnly(parsed.data);
    res.status(201).json(created);
  }
}
