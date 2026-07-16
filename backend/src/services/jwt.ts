import jwt, { SignOptions } from 'jsonwebtoken';
import { Request } from 'express';
import config from '../config/env';
import { JWTPayload, RecoveryTokenPayload } from '../types';

// -----------------------------------------------------------------------
// Helpers
// -----------------------------------------------------------------------

/**
 * Determine whether the client is a mobile client from the X-Client header.
 */
export function isMobileClient(req: Request): boolean {
  return req.headers['x-client'] === 'mobile';
}

// -----------------------------------------------------------------------
// Session JWT
// -----------------------------------------------------------------------

/**
 * Sign a session JWT for the given contact.
 * Web clients receive a short-lived token (JWT_EXPIRY env, default 15m).
 * Mobile clients receive a longer-lived token (REFRESH_TOKEN_EXPIRY env, default 7d).
 */
export function signJWT(
  payload: { contactId: string; accountId: string; email: string },
  clientType: 'web' | 'mobile'
): string {
  const expiry =
    clientType === 'mobile' ? config.jwt.refreshExpiry : config.jwt.expiry;

  const options: SignOptions = { expiresIn: expiry as any };

  return jwt.sign(
    {
      contactId: payload.contactId,
      accountId: payload.accountId,
      email: payload.email,
    },
    config.jwt.secret,
    options
  );
}

/**
 * Verify a session JWT and return the decoded payload.
 * Throws if the token is invalid or expired.
 */
export function verifyJWT(token: string): JWTPayload {
  return jwt.verify(token, config.jwt.secret) as JWTPayload;
}

// -----------------------------------------------------------------------
// Recovery / Setup token
// -----------------------------------------------------------------------

/**
 * Sign a short-lived recovery token (15 min).
 * Used for forgot-password flow and the password-setup path.
 * Returns an opaque token — does NOT expose the raw Salesforce Contact Id.
 */
export function signRecoveryToken(contactId: string): string {
  const options: SignOptions = { expiresIn: config.jwt.recoveryExpiry as any };

  return jwt.sign(
    {
      contactId,
      purpose: 'recovery',
    },
    config.jwt.secret,
    options
  );
}

/**
 * Verify a recovery token.
 * Throws jsonwebtoken errors (TokenExpiredError, JsonWebTokenError) on failure.
 */
export function verifyRecoveryToken(token: string): RecoveryTokenPayload {
  const decoded = jwt.verify(token, config.jwt.secret) as RecoveryTokenPayload;

  if (decoded.purpose !== 'recovery') {
    throw new Error('Token purpose mismatch.');
  }

  return decoded;
}
