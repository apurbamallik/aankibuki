import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import type { AdminUserRecord } from '../types.js';

export interface AdminTokenPayload {
  userId: string;
  username: string;
  role: 'superadmin' | 'moderator';
  permissions: string[];
}

export interface AuthenticatedAdminRequest extends Request {
  admin?: AdminTokenPayload;
}

export function signAdminToken(admin: AdminUserRecord): string {
  const payload: AdminTokenPayload = {
    userId: admin.userId,
    username: admin.username,
    role: admin.role,
    permissions: admin.permissions,
  };
  return jwt.sign(payload, env.jwtSecret, { expiresIn: '12h' });
}

export function requireAdmin(
  req: AuthenticatedAdminRequest,
  res: Response,
  next: NextFunction,
): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Admin authorization token required' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  try {
    const decoded = jwt.verify(token, env.jwtSecret) as AdminTokenPayload;
    if (!decoded || !decoded.userId || !decoded.role) {
      res.status(403).json({ error: 'Invalid admin role credentials' });
      return;
    }
    req.admin = decoded;
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired admin token' });
  }
}
