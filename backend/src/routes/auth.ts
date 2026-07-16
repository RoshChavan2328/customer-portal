import { Router, Request, Response } from 'express';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import config from '../config/env';
import { normalizePhone } from '../middleware/phoneNormalizer';
import { authRateLimiter, strictAuthLimiter, consumeOtpLimit } from '../middleware/rateLimiter';
import { csrfProtection, getCsrfToken } from '../middleware/csrf';
import { signJWT, signRecoveryToken, verifyRecoveryToken, isMobileClient } from '../services/jwt';
import { checkIdentity, maskEmail, validatePasswordStrength, escapeSoql } from '../services/identity';
import { generateOTP, hashOTP, verifyOTPCode, incrementAttempt, clearAttempt, getAttemptCount, MAX_OTP_ATTEMPTS } from '../services/otp';
import { sendOTP } from '../services/email';
import { sfGetOne, sfQuery, sfCreate, sfUpdate } from '../salesforce/client';
import { SFContact, SFOTPRecord } from '../types';

const router: Router = Router();

// -----------------------------------------------------------------------
// Zod schemas
// -----------------------------------------------------------------------

const signupCheckSchema = z.object({
  email: z.string().email('Invalid email address'),
  phone: z.string().optional(),
});

const signupSchema = z.object({
  firstName: z.string().min(1, 'First name is required'),
  lastName: z.string().min(1, 'Last name is required'),
  companyName: z.string().min(1, 'Company name is required'),
  email: z.string().email('Invalid email address'),
  phone: z.string().optional(),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
    .regex(/[0-9]/, 'Password must contain at least one digit'),
});

const loginSchema = z.object({
  identifier: z.string().min(1, 'Identifier (email or phone) is required'),
  password: z.string().min(1, 'Password is required'),
});

const forgotPasswordSchema = z.object({
  identifier: z.string().min(1, 'Identifier is required'),
});

const otpSendSchema = z.object({
  recoveryToken: z.string().min(1, 'Recovery token is required'),
  sendTo: z.enum(['primary', 'alternate']),
});

const passwordResetSchema = z.object({
  recoveryToken: z.string().min(1, 'Recovery token is required'),
  otp: z.string().length(6, 'OTP must be 6 digits'),
  newPassword: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
    .regex(/[0-9]/, 'Password must contain at least one digit'),
});

const passwordSetupSchema = z.object({
  setupToken: z.string().min(1, 'Setup token is required'),
  otp: z.string().length(6, 'OTP must be 6 digits'),
  newPassword: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
    .regex(/[0-9]/, 'Password must contain at least one digit'),
});

// -----------------------------------------------------------------------
// Helper — set auth cookie (web) or return token in body (mobile)
// -----------------------------------------------------------------------

const COOKIE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000; // 7 days in ms

function issueAuthToken(
  req: Request,
  res: Response,
  payload: { contactId: string; accountId: string; email: string }
): { tokenInBody?: string } {
  const clientType = isMobileClient(req) ? 'mobile' : 'web';
  const token = signJWT(payload, clientType);

  if (clientType === 'mobile') {
    return { tokenInBody: token };
  }

  // Web: set httpOnly cookie
  // sameSite: 'none' is required for cross-origin requests (Vercel frontend → Render backend)
  // It must be paired with secure: true (HTTPS only)
  res.cookie('auth_token', token, {
    httpOnly: true,
    secure: config.server.isProduction,
    sameSite: config.server.isProduction ? 'none' : 'strict',
    maxAge: COOKIE_MAX_AGE_MS,
  });

  return {};
}

// -----------------------------------------------------------------------
// Helper — extract valid, unexpired OTP record for a contact
// -----------------------------------------------------------------------

async function getActiveOTPRecord(
  contactId: string,
  purpose: SFOTPRecord['Purpose__c']
): Promise<SFOTPRecord | null> {
  const now = new Date().toISOString();
  const soql = `
    SELECT Id, Contact__c, Code_Hash__c, Purpose__c, Sent_To__c, Expires_At__c, Consumed__c
    FROM OTP_Verification__c
    WHERE Contact__c = '${escapeSoql(contactId)}'
      AND Purpose__c = '${escapeSoql(purpose)}'
      AND Consumed__c = false
      AND Expires_At__c > ${now}
    ORDER BY Expires_At__c DESC
    LIMIT 1
  `;
  return sfGetOne<SFOTPRecord>(soql);
}

// -----------------------------------------------------------------------
// POST /auth/signup/check
// -----------------------------------------------------------------------

router.post(
  '/signup/check',
  normalizePhone,
  authRateLimiter,
  async (req: Request, res: Response): Promise<void> => {
    const parsed = signupCheckSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.errors[0]?.message ?? 'Validation error' });
      return;
    }

    const { email, phone } = parsed.data;

    try {
      const { result } = await checkIdentity(email, phone);
      res.json({ path: result });
    } catch (err) {
      console.error('[signup/check] Error:', err);
      res.status(500).json({ error: 'Internal server error' });
    }
  }
);

// -----------------------------------------------------------------------
// POST /auth/signup
// -----------------------------------------------------------------------

router.post(
  '/signup',
  normalizePhone,
  authRateLimiter,
  async (req: Request, res: Response): Promise<void> => {
    const parsed = signupSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.errors[0]?.message ?? 'Validation error' });
      return;
    }

    const { firstName, lastName, companyName, email, phone, password } = parsed.data;

    // Password strength (belt-and-suspenders beyond Zod)
    const strength = validatePasswordStrength(password);
    if (!strength.valid) {
      res.status(400).json({ error: strength.message });
      return;
    }

    try {
      // Re-run identity check to guard against race conditions
      const { result: freshResult } = await checkIdentity(email, phone);
      if (freshResult !== 'new') {
        res.status(409).json({
          error: 'An account with this email or phone already exists.',
          path: freshResult,
        });
        return;
      }

      // Hash password
      const passwordHash = await bcrypt.hash(password, 12);

      // Create Salesforce Account
      const accountId = await sfCreate('Account', {
        Name: companyName,
        OwnerId: config.sf.defaultAccountOwnerId,
      });

      // Create Salesforce Contact
      const contactId = await sfCreate('Contact', {
        FirstName: firstName,
        LastName: lastName,
        Email: email,
        Phone: phone ?? null,
        AccountId: accountId,
        Password_Hash__c: passwordHash,
        Failed_Login_Attempts__c: 0,
        OwnerId: config.sf.defaultAccountOwnerId,
      });

      // Issue token
      const tokenResult = issueAuthToken(req, res, { contactId, accountId, email });

      const responseBody: Record<string, unknown> = {
        user: { contactId, email, name: `${firstName} ${lastName}` },
      };
      if (tokenResult.tokenInBody) {
        responseBody['token'] = tokenResult.tokenInBody;
      }

      res.status(201).json(responseBody);
    } catch (err) {
      console.error('[signup] Error:', err);
      res.status(500).json({ error: 'Internal server error' });
    }
  }
);

// -----------------------------------------------------------------------
// POST /auth/login
// -----------------------------------------------------------------------

router.post(
  '/login',
  normalizePhone,
  strictAuthLimiter,
  async (req: Request, res: Response): Promise<void> => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.errors[0]?.message ?? 'Validation error' });
      return;
    }

    const { identifier, password } = parsed.data;
    const escapedId = escapeSoql(identifier);

    try {
      const contact = await sfGetOne<SFContact>(`
        SELECT Id, AccountId, Name, FirstName, LastName, Email, Phone,
               Alternate_Email__c, Pending_Alternate_Email__c,
               Password_Hash__c, Failed_Login_Attempts__c, Locked_Until__c
        FROM Contact
        WHERE Email = '${escapedId}'
           OR Phone = '${escapedId}'
           OR Alternate_Email__c = '${escapedId}'
        LIMIT 1
      `);

      if (!contact) {
        // Return a generic message to avoid user enumeration
        res.status(401).json({ error: 'Invalid credentials.' });
        return;
      }

      // Check lockout
      if (contact.Locked_Until__c) {
        const lockedUntil = new Date(contact.Locked_Until__c);
        if (lockedUntil > new Date()) {
          const retryAfter = Math.ceil(
            (lockedUntil.getTime() - Date.now()) / 1000
          );
          res.status(423).json({
            error: 'Account is temporarily locked due to too many failed attempts.',
            retryAfterSeconds: retryAfter,
          });
          return;
        }
      }

      // Check if password has been set
      if (!contact.Password_Hash__c) {
        // Issue a recovery token to begin the setup flow — do NOT expose SF ID
        const setupToken = signRecoveryToken(contact.Id);
        res.json({
          path: 'needs_password_setup',
          setupToken,
          message: 'No password set. Please complete the password setup flow.',
        });
        return;
      }

      // Compare passwords
      const passwordMatch = await bcrypt.compare(password, contact.Password_Hash__c);

      if (!passwordMatch) {
        // Increment failed attempt counter
        const attempts = (contact.Failed_Login_Attempts__c ?? 0) + 1;
        const updates: Record<string, unknown> = {
          Failed_Login_Attempts__c: attempts,
        };

        if (attempts >= config.otp.lockoutThreshold) {
          const lockUntil = new Date(
            Date.now() + config.otp.lockoutDurationMinutes * 60 * 1000
          );
          updates['Locked_Until__c'] = lockUntil.toISOString();
        }

        await sfUpdate('Contact', contact.Id, updates);

        const remaining = config.otp.lockoutThreshold - attempts;
        if (remaining <= 0) {
          res.status(423).json({
            error: `Account locked for ${config.otp.lockoutDurationMinutes} minutes after too many failed attempts.`,
          });
        } else {
          res.status(401).json({
            error: `Invalid credentials. ${remaining} attempt(s) remaining before lockout.`,
          });
        }
        return;
      }

      // Successful login — reset counters
      await sfUpdate('Contact', contact.Id, {
        Failed_Login_Attempts__c: 0,
        Locked_Until__c: null,
      });

      // Issue token
      const tokenResult = issueAuthToken(req, res, {
        contactId: contact.Id,
        accountId: contact.AccountId,
        email: contact.Email,
      });

      const responseBody: Record<string, unknown> = {
        user: { contactId: contact.Id, email: contact.Email, name: contact.Name },
      };
      if (tokenResult.tokenInBody) {
        responseBody['token'] = tokenResult.tokenInBody;
      }

      res.json(responseBody);
    } catch (err) {
      console.error('[login] Error:', err);
      res.status(500).json({ error: 'Internal server error' });
    }
  }
);

// -----------------------------------------------------------------------
// POST /auth/logout
// -----------------------------------------------------------------------

router.post('/logout', (_req: Request, res: Response): void => {
  res.clearCookie('auth_token', {
    httpOnly: true,
    secure: config.server.isProduction,
    sameSite: config.server.isProduction ? 'none' : 'strict',
  });
  res.json({
    message:
      'Logged out successfully. Note: JWT tokens previously issued to mobile clients remain cryptographically valid until their natural expiry — there is no server-side revocation in this stateless implementation.',
  });
});

// -----------------------------------------------------------------------
// POST /auth/password/forgot
// -----------------------------------------------------------------------

router.post(
  '/password/forgot',
  normalizePhone,
  authRateLimiter,
  async (req: Request, res: Response): Promise<void> => {
    const parsed = forgotPasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.errors[0]?.message ?? 'Validation error' });
      return;
    }

    const { identifier } = parsed.data;
    const escapedId = escapeSoql(identifier);

    // Generic "no-enumeration" response for when contact is not found
    const noEnumerationResponse = {
      options: [],
      note: 'If an account exists with that identifier, you will receive recovery options.',
    };

    try {
      const contact = await sfGetOne<SFContact>(`
        SELECT Id, Email, Alternate_Email__c, Phone
        FROM Contact
        WHERE Email = '${escapedId}'
           OR Phone = '${escapedId}'
           OR Alternate_Email__c = '${escapedId}'
        LIMIT 1
      `);

      if (!contact) {
        res.json(noEnumerationResponse);
        return;
      }

      // Build recovery options
      const options: Array<{ type: string; masked: string }> = [];

      // Primary email is always available
      options.push({
        type: 'primary',
        masked: maskEmail(contact.Email),
      });

      // Alternate email only if set
      if (contact.Alternate_Email__c) {
        options.push({
          type: 'alternate',
          masked: maskEmail(contact.Alternate_Email__c),
        });
      }

      if (options.length === 0) {
        res.json({ path: 'case_required' });
        return;
      }

      // Sign a short-lived recovery token — do NOT return raw SF Id
      const recoveryToken = signRecoveryToken(contact.Id);

      res.json({ recoveryToken, options });
    } catch (err) {
      console.error('[password/forgot] Error:', err);
      res.status(500).json({ error: 'Internal server error' });
    }
  }
);

// -----------------------------------------------------------------------
// POST /auth/password/otp/send
// -----------------------------------------------------------------------

router.post(
  '/password/otp/send',
  authRateLimiter,
  async (req: Request, res: Response): Promise<void> => {
    const parsed = otpSendSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.errors[0]?.message ?? 'Validation error' });
      return;
    }

    const { recoveryToken, sendTo } = parsed.data;

    // Verify recovery token
    let recoveryPayload;
    try {
      recoveryPayload = verifyRecoveryToken(recoveryToken);
    } catch {
      res.status(401).json({ error: 'Recovery token is invalid or has expired.' });
      return;
    }

    const { contactId } = recoveryPayload;

    try {
      // Fetch contact from SF (use data from SF, NOT from user input)
      const contact = await sfGetOne<SFContact>(`
        SELECT Id, Email, Alternate_Email__c
        FROM Contact
        WHERE Id = '${escapeSoql(contactId)}'
        LIMIT 1
      `);

      if (!contact) {
        res.status(404).json({ error: 'Contact not found.' });
        return;
      }

      // Resolve the target email address from SF fields (not user input)
      let targetEmail: string;
      if (sendTo === 'alternate') {
        if (!contact.Alternate_Email__c) {
          res.status(400).json({ error: 'No alternate email address on file.' });
          return;
        }
        targetEmail = contact.Alternate_Email__c;
      } else {
        targetEmail = contact.Email;
      }

      // Rate-limit by contactId
      try {
        await consumeOtpLimit(contactId);
      } catch {
        res.status(429).json({ error: 'Too many OTP requests. Please try again later.' });
        return;
      }

      // Generate OTP
      const otp = generateOTP();
      const codeHash = await hashOTP(otp);

      const expiresAt = new Date(
        Date.now() + config.otp.expiryMinutes * 60 * 1000
      ).toISOString();

      // Persist OTP_Verification__c record in SF
      // Sent_To__c is a Picklist — must be 'primary_email' or 'alternate_email'
      await sfCreate('OTP_Verification__c', {
        Contact__c: contactId,
        Code_Hash__c: codeHash,
        Purpose__c: 'password_reset',
        Sent_To__c: sendTo === 'alternate' ? 'alternate_email' : 'primary_email',
        Expires_At__c: expiresAt,
        Consumed__c: false,
      });

      // Send OTP email
      await sendOTP(targetEmail, otp, 'password_reset');

      res.json({ message: 'OTP sent. Check your email.' });
    } catch (err) {
      console.error('[password/otp/send] Error:', err);
      res.status(500).json({ error: 'Internal server error' });
    }
  }
);

// -----------------------------------------------------------------------
// POST /auth/password/reset
// -----------------------------------------------------------------------

router.post(
  '/password/reset',
  authRateLimiter,
  async (req: Request, res: Response): Promise<void> => {
    const parsed = passwordResetSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.errors[0]?.message ?? 'Validation error' });
      return;
    }

    const { recoveryToken, otp, newPassword } = parsed.data;

    // Verify recovery token
    let recoveryPayload;
    try {
      recoveryPayload = verifyRecoveryToken(recoveryToken);
    } catch {
      res.status(401).json({ error: 'Recovery token is invalid or has expired.' });
      return;
    }

    // Validate password strength
    const strength = validatePasswordStrength(newPassword);
    if (!strength.valid) {
      res.status(400).json({ error: strength.message });
      return;
    }

    const { contactId } = recoveryPayload;

    try {
      const otpRecord = await getActiveOTPRecord(contactId, 'password_reset');

      if (!otpRecord) {
        res.status(400).json({
          error: 'No valid OTP found. Please request a new one.',
        });
        return;
      }

      // Check attempt counter BEFORE verifying so we don't reveal hash
      const currentAttempts = getAttemptCount(otpRecord.Id);
      if (currentAttempts >= MAX_OTP_ATTEMPTS) {
        // Invalidate the OTP
        await sfUpdate('OTP_Verification__c', otpRecord.Id, { Consumed__c: true });
        clearAttempt(otpRecord.Id);
        res.status(400).json({
          error: 'Maximum OTP attempts exceeded. Please request a new code.',
        });
        return;
      }

      // Verify OTP
      const isValid = await verifyOTPCode(otp, otpRecord.Code_Hash__c);

      if (!isValid) {
        const attempts = incrementAttempt(otpRecord.Id);
        const remaining = MAX_OTP_ATTEMPTS - attempts;

        if (remaining <= 0) {
          // Invalidate the record
          await sfUpdate('OTP_Verification__c', otpRecord.Id, { Consumed__c: true });
          clearAttempt(otpRecord.Id);
          res.status(400).json({
            error: 'Maximum OTP attempts exceeded. Please request a new code.',
          });
        } else {
          res.status(401).json({
            error: `Incorrect OTP. ${remaining} attempt(s) remaining.`,
          });
        }
        return;
      }

      // OTP valid — update password and clear lockout
      const newHash = await bcrypt.hash(newPassword, 12);

      await Promise.all([
        sfUpdate('Contact', contactId, {
          Password_Hash__c: newHash,
          Failed_Login_Attempts__c: 0,
          Locked_Until__c: null,
        }),
        sfUpdate('OTP_Verification__c', otpRecord.Id, { Consumed__c: true }),
      ]);

      clearAttempt(otpRecord.Id);

      res.json({ message: 'Password updated successfully.' });
    } catch (err) {
      console.error('[password/reset] Error:', err);
      res.status(500).json({ error: 'Internal server error' });
    }
  }
);

// -----------------------------------------------------------------------
// POST /auth/password/setup  (for rep-created contacts with no password)
// -----------------------------------------------------------------------

router.post(
  '/password/setup',
  authRateLimiter,
  async (req: Request, res: Response): Promise<void> => {
    const parsed = passwordSetupSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.errors[0]?.message ?? 'Validation error' });
      return;
    }

    const { setupToken, otp, newPassword } = parsed.data;

    // setupToken uses the same recovery token format
    let recoveryPayload;
    try {
      recoveryPayload = verifyRecoveryToken(setupToken);
    } catch {
      res.status(401).json({ error: 'Setup token is invalid or has expired.' });
      return;
    }

    // Validate password strength
    const strength = validatePasswordStrength(newPassword);
    if (!strength.valid) {
      res.status(400).json({ error: strength.message });
      return;
    }

    const { contactId } = recoveryPayload;

    try {
      const otpRecord = await getActiveOTPRecord(contactId, 'password_setup');

      if (!otpRecord) {
        res.status(400).json({
          error: 'No valid setup OTP found. Please request a new one via /password/otp/send.',
        });
        return;
      }

      // Check attempt counter
      const currentAttempts = getAttemptCount(otpRecord.Id);
      if (currentAttempts >= MAX_OTP_ATTEMPTS) {
        await sfUpdate('OTP_Verification__c', otpRecord.Id, { Consumed__c: true });
        clearAttempt(otpRecord.Id);
        res.status(400).json({
          error: 'Maximum OTP attempts exceeded. Please request a new code.',
        });
        return;
      }

      const isValid = await verifyOTPCode(otp, otpRecord.Code_Hash__c);

      if (!isValid) {
        const attempts = incrementAttempt(otpRecord.Id);
        const remaining = MAX_OTP_ATTEMPTS - attempts;

        if (remaining <= 0) {
          await sfUpdate('OTP_Verification__c', otpRecord.Id, { Consumed__c: true });
          clearAttempt(otpRecord.Id);
          res.status(400).json({
            error: 'Maximum OTP attempts exceeded. Please request a new code.',
          });
        } else {
          res.status(401).json({
            error: `Incorrect OTP. ${remaining} attempt(s) remaining.`,
          });
        }
        return;
      }

      // OTP valid — set the password
      const newHash = await bcrypt.hash(newPassword, 12);

      await Promise.all([
        sfUpdate('Contact', contactId, {
          Password_Hash__c: newHash,
          Failed_Login_Attempts__c: 0,
          Locked_Until__c: null,
        }),
        sfUpdate('OTP_Verification__c', otpRecord.Id, { Consumed__c: true }),
      ]);

      clearAttempt(otpRecord.Id);

      res.json({ message: 'Password set successfully. You can now log in.' });
    } catch (err) {
      console.error('[password/setup] Error:', err);
      res.status(500).json({ error: 'Internal server error' });
    }
  }
);

// -----------------------------------------------------------------------
// GET /auth/csrf-token
// -----------------------------------------------------------------------

router.get('/csrf-token', csrfProtection, getCsrfToken);

export default router;
