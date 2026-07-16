import { Request, Response, NextFunction } from 'express';
import { parsePhoneNumber, isValidPhoneNumber } from 'libphonenumber-js';

/**
 * Default country to assume when the phone number is not in international format.
 * Can be overridden by setting PHONE_DEFAULT_COUNTRY env var.
 */
const DEFAULT_COUNTRY =
  (process.env['PHONE_DEFAULT_COUNTRY'] as 'IN' | undefined) ?? 'IN';

/**
 * normalizePhone middleware
 *
 * If `req.body.phone` is present:
 *   - Attempt to parse it (assuming DEFAULT_COUNTRY as fallback)
 *   - If valid → replace with E.164 format (e.g. +919876543210)
 *   - If invalid → respond 400 immediately
 * If `req.body.phone` is absent → call next() with no modification
 */
export function normalizePhone(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const rawPhone: unknown = (req.body as Record<string, unknown>)?.phone;

  // Not provided — nothing to do
  if (rawPhone === undefined || rawPhone === null || rawPhone === '') {
    next();
    return;
  }

  const phoneStr = String(rawPhone);

  try {
    const parsed = parsePhoneNumber(phoneStr, DEFAULT_COUNTRY);

    if (!parsed || !parsed.isValid()) {
      res
        .status(400)
        .json({ error: 'Invalid phone number format.' });
      return;
    }

    // Replace raw value with the canonical E.164 form
    (req.body as Record<string, unknown>).phone = parsed.format('E.164');
    next();
  } catch {
    // parsePhoneNumber can throw for completely unparseable input
    res.status(400).json({ error: 'Invalid phone number format.' });
  }
}
