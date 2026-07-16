import { Router, Response } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth';
import { csrfSkipForMobile } from '../middleware/csrf';
import { sfGetOne, sfCreate, sfUpdate } from '../salesforce/client';
import { SFContact, SFOTPRecord, AuthRequest } from '../types';
import { maskEmail, escapeSoql } from '../services/identity';
import { generateOTP, hashOTP, verifyOTPCode, incrementAttempt, clearAttempt, getAttemptCount, MAX_OTP_ATTEMPTS } from '../services/otp';
import { sendOTP, sendAlternateEmailNotification, sendAlternateEmailConfirmedNotification } from '../services/email';
import config from '../config/env';

const router: Router = Router();

// All account routes require authentication
router.use(requireAuth);

// -----------------------------------------------------------------------
// GET /account/me
// -----------------------------------------------------------------------

router.get('/me', async (req: AuthRequest, res: Response): Promise<void> => {
  const user = req.user!;

  try {
    const contact = await sfGetOne<SFContact>(`
      SELECT Id, Name, Email, Alternate_Email__c, Pending_Alternate_Email__c
      FROM Contact
      WHERE Id = '${escapeSoql(user.contactId)}'
      LIMIT 1
    `);

    if (!contact) {
      res.status(404).json({ error: 'Contact not found.' });
      return;
    }

    res.json({
      contact: {
        id: contact.Id,
        name: contact.Name,
        email: contact.Email,
        alternateEmail: contact.Alternate_Email__c
          ? maskEmail(contact.Alternate_Email__c)
          : null,
        pendingAlternateEmail: contact.Pending_Alternate_Email__c
          ? maskEmail(contact.Pending_Alternate_Email__c)
          : null,
      },
    });
  } catch (err) {
    console.error('[account/me] Error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// -----------------------------------------------------------------------
// POST /account/alternate-email
// -----------------------------------------------------------------------

const alternateEmailSchema = z.object({
  newAlternateEmail: z.string().email('Invalid email address'),
});

router.post(
  '/alternate-email',
  csrfSkipForMobile,
  async (req: AuthRequest, res: Response): Promise<void> => {
    const parsed = alternateEmailSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.errors[0]?.message ?? 'Validation error' });
      return;
    }

    const { newAlternateEmail } = parsed.data;
    const user = req.user!;

    try {
      // Fetch primary email from SF (authoritative source)
      const contact = await sfGetOne<SFContact>(`
        SELECT Id, Email, Alternate_Email__c
        FROM Contact
        WHERE Id = '${escapeSoql(user.contactId)}'
        LIMIT 1
      `);

      if (!contact) {
        res.status(404).json({ error: 'Contact not found.' });
        return;
      }

      // Reject if same as primary email
      if (newAlternateEmail.toLowerCase() === contact.Email.toLowerCase()) {
        res.status(400).json({
          error: 'Alternate email must be different from your primary email.',
        });
        return;
      }

      // Save pending alternate email in SF
      await sfUpdate('Contact', user.contactId, {
        Pending_Alternate_Email__c: newAlternateEmail,
      });

      // Generate OTP
      const otp = generateOTP();
      const codeHash = await hashOTP(otp);
      const expiresAt = new Date(
        Date.now() + config.otp.expiryMinutes * 60 * 1000
      ).toISOString();

      await sfCreate('OTP_Verification__c', {
        Contact__c: user.contactId,
        Code_Hash__c: codeHash,
        Purpose__c: 'alternate_email_confirm',
        Sent_To__c: 'alternate_email', // Picklist: 'primary_email' | 'alternate_email'
        Expires_At__c: expiresAt,
        Consumed__c: false,
      });

      // Send OTP to the NEW address
      await sendOTP(newAlternateEmail, otp, 'alternate_email_confirm');

      // Also notify primary email that a change was requested
      await sendAlternateEmailNotification(contact.Email, maskEmail(newAlternateEmail));

      res.json({ message: 'Confirmation sent to new address. Check your inbox.' });
    } catch (err) {
      console.error('[account/alternate-email] Error:', err);
      res.status(500).json({ error: 'Internal server error' });
    }
  }
);

// -----------------------------------------------------------------------
// POST /account/alternate-email/confirm
// -----------------------------------------------------------------------

const confirmAlternateEmailSchema = z.object({
  otp: z.string().length(6, 'OTP must be 6 digits'),
});

router.post(
  '/alternate-email/confirm',
  csrfSkipForMobile,
  async (req: AuthRequest, res: Response): Promise<void> => {
    const parsed = confirmAlternateEmailSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.errors[0]?.message ?? 'Validation error' });
      return;
    }

    const { otp } = parsed.data;
    const user = req.user!;

    try {
      // Fetch contact (we need primary email and pending alternate)
      const contact = await sfGetOne<SFContact>(`
        SELECT Id, Email, Pending_Alternate_Email__c
        FROM Contact
        WHERE Id = '${escapeSoql(user.contactId)}'
        LIMIT 1
      `);

      if (!contact) {
        res.status(404).json({ error: 'Contact not found.' });
        return;
      }

      if (!contact.Pending_Alternate_Email__c) {
        res.status(400).json({
          error: 'No pending alternate email confirmation found.',
        });
        return;
      }

      // Find active OTP
      const now = new Date().toISOString();
      const otpRecord = await sfGetOne<SFOTPRecord>(`
        SELECT Id, Code_Hash__c, Purpose__c, Consumed__c, Expires_At__c
        FROM OTP_Verification__c
        WHERE Contact__c = '${escapeSoql(user.contactId)}'
          AND Purpose__c = 'alternate_email_confirm'
          AND Consumed__c = false
          AND Expires_At__c > ${now}
        ORDER BY Expires_At__c DESC
        LIMIT 1
      `);

      if (!otpRecord) {
        res.status(400).json({
          error: 'No valid confirmation code found. Please request a new one.',
        });
        return;
      }

      // Attempt counter check
      const currentAttempts = getAttemptCount(otpRecord.Id);
      if (currentAttempts >= MAX_OTP_ATTEMPTS) {
        await sfUpdate('OTP_Verification__c', otpRecord.Id, { Consumed__c: true });
        clearAttempt(otpRecord.Id);
        res.status(400).json({
          error: 'Maximum attempts exceeded. Please restart the alternate email update process.',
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
            error: 'Maximum attempts exceeded. Please restart the alternate email update process.',
          });
        } else {
          res.status(401).json({
            error: `Incorrect OTP. ${remaining} attempt(s) remaining.`,
          });
        }
        return;
      }

      const confirmedEmail = contact.Pending_Alternate_Email__c;

      // Promote pending → confirmed
      await Promise.all([
        sfUpdate('Contact', user.contactId, {
          Alternate_Email__c: confirmedEmail,
          Pending_Alternate_Email__c: null,
        }),
        sfUpdate('OTP_Verification__c', otpRecord.Id, { Consumed__c: true }),
      ]);

      clearAttempt(otpRecord.Id);

      // Notify primary email that the change is now confirmed
      await sendAlternateEmailConfirmedNotification(
        contact.Email,
        maskEmail(confirmedEmail)
      );

      res.json({ message: 'Alternate email confirmed successfully.' });
    } catch (err) {
      console.error('[account/alternate-email/confirm] Error:', err);
      res.status(500).json({ error: 'Internal server error' });
    }
  }
);

export default router;
