import crypto from 'crypto';
import { query } from '../config/database';
import { UserRole } from '../middlewares/auth.middleware';

export interface UserRow {
  id: string;
  username: string;
  email: string | null;
  full_name: string;
  password_hash: string | null;
  avatar_url: string | null;
  role: UserRole;
  unit_id: string | null;
  is_active: boolean;
  created_at: string;
}

export interface CreateGoogleUserInput {
  email: string;
  full_name: string;
  role: UserRole;
  unit_id?: string | null;
}

export class UserModel {
  static async findByEmail(email: string): Promise<UserRow | null> {
    const res = await query<UserRow>(
      `SELECT id, username, email, full_name, password_hash, avatar_url, role, unit_id, is_active, created_at
       FROM users
       WHERE LOWER(email) = LOWER($1)
       LIMIT 1`,
      [email.trim()]
    );
    return res.rows[0] || null;
  }

  static async findByUsername(username: string): Promise<UserRow | null> {
    const res = await query<UserRow>(
      `SELECT id, username, email, full_name, password_hash, avatar_url, role, unit_id, is_active, created_at
       FROM users
       WHERE LOWER(username) = LOWER($1)
       LIMIT 1`,
      [username.trim()]
    );
    return res.rows[0] || null;
  }

  static async findById(id: string): Promise<UserRow | null> {
    const res = await query<UserRow>(
      `SELECT id, username, email, full_name, password_hash, avatar_url, role, unit_id, is_active, created_at
       FROM users
       WHERE id = $1
       LIMIT 1`,
      [id]
    );
    return res.rows[0] || null;
  }

  static async listVisibleForRole(role: UserRole): Promise<Omit<UserRow, 'password_hash'>[]> {
    const sql =
      role === 'SUPER_ADMIN'
        ? `SELECT id, username, email, full_name, avatar_url, role, unit_id, is_active, created_at
           FROM users
           ORDER BY created_at ASC`
        : `SELECT id, username, email, full_name, avatar_url, role, unit_id, is_active, created_at
           FROM users
           WHERE role <> 'SUPER_ADMIN'
           ORDER BY created_at ASC`;
    const res = await query<Omit<UserRow, 'password_hash'>>(sql);
    return res.rows;
  }

  static async createGoogleOnly(
    input: CreateGoogleUserInput
  ): Promise<Omit<UserRow, 'password_hash'>> {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const cleanEmail = input.email.trim().toLowerCase();
    const baseUsername = cleanEmail.split('@')[0].replace(/[^a-z0-9_.-]/gi, '') || `user_${id.slice(0, 6)}`;
    const username = baseUsername.slice(0, 60);
    const res = await query<Omit<UserRow, 'password_hash'>>(
      `INSERT INTO users (
         id, username, email, full_name, password_hash, role, unit_id, is_active,
         failed_login_attempts, created_at, updated_at
       )
       VALUES ($1, $2, $3, $4, NULL, $5, $6, TRUE, 0, $7, $7)
       RETURNING id, username, email, full_name, avatar_url, role, unit_id, is_active, created_at`,
      [id, username, cleanEmail, input.full_name.trim(), input.role, input.unit_id || null, now]
    );
    return res.rows[0];
  }
}
