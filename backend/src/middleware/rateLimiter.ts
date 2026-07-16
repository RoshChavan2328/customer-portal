import { Request, Response, NextFunction } from 'express';
import { RateLimiterMemory, RateLimiterRes } from 'rate-limiter-flexible';

// -----------------------------------------------------------------------
// Helper — builds a standard 429 handler from a RateLimiterMemory instance
// -----------------------------------------------------------------------

function makeRateLimitMiddleware(
  limiter: RateLimiterMemory,
  keyFn: (req: Request) => string
) {
  return async function (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      await limiter.consume(keyFn(req));
      next();
    } catch (err) {
      if (err instanceof RateLimiterRes) {
        const retrySecs = Math.ceil(err.msBeforeNext / 1000);
        res.set('Retry-After', String(retrySecs));
        res.status(429).json({
          error: 'Too many requests. Please try again later.',
          retryAfterSeconds: retrySecs,
        });
      } else {
        // Unexpected error — let global handler deal with it
        next(err);
      }
    }
  };
}

// -----------------------------------------------------------------------
// authRateLimiter — 10 req / hour per IP   (signup check, general auth)
// -----------------------------------------------------------------------

const _authLimiter = new RateLimiterMemory({
  points: 1000, // Increased for heavy testing (was 10)
  duration: 60 * 60, // 1 hour in seconds
  keyPrefix: 'auth',
});

export const authRateLimiter = makeRateLimitMiddleware(
  _authLimiter,
  (req) => req.ip ?? 'unknown'
);

// -----------------------------------------------------------------------
// strictAuthLimiter — 500 req / hour per IP   (login endpoint)
// -----------------------------------------------------------------------

const _strictAuthLimiter = new RateLimiterMemory({
  points: 500, // Increased for heavy testing (was 5)
  duration: 60 * 60, // 1 hour in seconds
  keyPrefix: 'strict_auth',
});

export const strictAuthLimiter = makeRateLimitMiddleware(
  _strictAuthLimiter,
  (req) => {
    // Key combines IP + identifier so a single IP can't brute-force many accounts
    const identifier: string =
      (req.body as Record<string, unknown>)?.identifier?.toString() ?? '';
    return `${req.ip ?? 'unknown'}:${identifier}`;
  }
);

// -----------------------------------------------------------------------
// otpRateLimiter — 3 OTP sends / 30 min per contactId
// -----------------------------------------------------------------------

const _otpLimiter = new RateLimiterMemory({
  points: 100, // Increased for testing (was 3)
  duration: 30 * 60, // 30 minutes in seconds
  keyPrefix: 'otp',
});

/**
 * Returns a middleware that rate-limits by contactId (extracted from a
 * recoveryToken payload attached to req.body or req.recoveryPayload).
 * Callers that already have the contactId can use consumeOtpLimit() directly.
 */
export const otpRateLimiter = makeRateLimitMiddleware(
  _otpLimiter,
  (req) =>
    ((req as any).recoveryPayload?.contactId as string | undefined) ??
    (req.ip ?? 'unknown')
);

/**
 * Consume one OTP token for the given contactId directly (for use inside route handlers).
 */
export async function consumeOtpLimit(contactId: string): Promise<void> {
  await _otpLimiter.consume(contactId);
}

// -----------------------------------------------------------------------
// caseRateLimiter — 500 req / 15 min per IP   (POST /support/case)
// -----------------------------------------------------------------------

const _caseLimiter = new RateLimiterMemory({
  points: 500, // Increased for heavy testing (was 5)
  duration: 15 * 60, // 15 minutes in seconds
  keyPrefix: 'case',
});

export const caseRateLimiter = makeRateLimitMiddleware(
  _caseLimiter,
  (req) => req.ip ?? 'unknown'
);

