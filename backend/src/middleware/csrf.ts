import csurf from 'csurf';
import { Request, Response, NextFunction, RequestHandler } from 'express';

// -----------------------------------------------------------------------
// Cookie-based double-submit CSRF protection
// -----------------------------------------------------------------------

/**
 * csrfProtection — standard csurf middleware using a signed cookie.
 * Web clients must include the X-CSRF-Token header on state-mutating requests.
 */
export const csrfProtection: RequestHandler = csurf({
  cookie: {
    httpOnly: false, // Must be readable by the JS client so it can attach the header
    secure: process.env['NODE_ENV'] === 'production',
    sameSite: 'strict',
    key: '_csrf',
  },
}) as any;

// -----------------------------------------------------------------------
// Mobile skip wrapper
// -----------------------------------------------------------------------

/**
 * csrfSkipForMobile — runs csrfProtection only when the X-Client header is
 * NOT 'mobile'. Mobile clients authenticate via Bearer token (no cookie) and
 * do not need the CSRF double-submit pattern.
 */
export function csrfSkipForMobile(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  if (req.headers['x-client'] === 'mobile') {
    next();
    return;
  }
  csrfProtection(req, res, next);
}

// -----------------------------------------------------------------------
// Global CSRF Middleware for Express App
// -----------------------------------------------------------------------

/**
 * globalCsrf — runs CSRF protection for non-mobile clients.
 * For GET requests, it automatically generates and sets the `csrf-token` cookie
 * so the web client can read it and send it back on state-mutating requests.
 */
export function globalCsrf(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  if (req.headers['x-client'] === 'mobile') {
    next();
    return;
  }

  // Run csurf middleware
  csrfProtection(req, res, (err: any) => {
    if (err) {
      next(err);
      return;
    }

    // If it's a GET request, automatically generate and set the cookie
    if (req.method === 'GET') {
      const token = (req as any).csrfToken();
      res.cookie('csrf-token', token, {
        secure: process.env['NODE_ENV'] === 'production',
        sameSite: 'strict',
        httpOnly: false, // Accessible by client JS
      });
    }

    next();
  });
}

// -----------------------------------------------------------------------
// Route handler — GET /auth/csrf-token
// -----------------------------------------------------------------------

/**
 * getCsrfToken — sends the current CSRF token to the web client.
 * The client stores this and includes it as X-CSRF-Token on subsequent requests.
 */
export function getCsrfToken(req: Request, res: Response): void {
  // req.csrfToken() is injected by the csrfProtection middleware
  res.json({ csrfToken: (req as any).csrfToken() });
}
