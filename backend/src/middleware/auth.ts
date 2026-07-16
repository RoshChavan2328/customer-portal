import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import config from '../config/env';
import { JWTPayload, AuthRequest } from '../types';

/**
 * requireAuth middleware
 *
 * Checks for a valid JWT in:
 *   1. Authorization: Bearer <token>   header (mobile clients)
 *   2. auth_token                      httpOnly cookie (web clients)
 *
 * Attaches the decoded payload to req.user on success.
 * Returns 401 JSON on failure.
 */
export function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  let token: string | undefined;

  // 1. Authorization header (mobile)
  const authHeader = req.headers['authorization'];
  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.slice(7).trim();
  }

  // 2. httpOnly cookie (web)
  if (!token && req.cookies?.auth_token) {
    token = req.cookies.auth_token as string;
  }

  if (!token) {
    res.status(401).json({ error: 'Authentication required. No token provided.' });
    return;
  }

  try {
    const decoded = jwt.verify(token, config.jwt.secret) as JWTPayload;
    (req as AuthRequest).user = decoded;
    next();
  } catch (err: any) {
    if (err?.name === 'TokenExpiredError') {
      res.status(401).json({ error: 'Token expired. Please log in again.' });
    } else {
      res.status(401).json({ error: 'Invalid token.' });
    }
  }
}
