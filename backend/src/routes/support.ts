import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { caseRateLimiter } from '../middleware/rateLimiter';
import { normalizePhone } from '../middleware/phoneNormalizer';
import { sfGetOne, sfCreate } from '../salesforce/client';
import { SFContact, SFCase } from '../types';
import { escapeSoql } from '../services/identity';

const router: Router = Router();

// -----------------------------------------------------------------------
// Zod schema
// -----------------------------------------------------------------------

const SUBCATEGORY_VALUES = [
  'No Email Access',
  'Suspected Account Takeover',
  'Duplicate Account',
] as const;

const createCaseSchema = z.object({
  identifier: z.string().min(1, 'Identifier (email or phone) is required'),
  description: z
    .string()
    .min(10, 'Description must be at least 10 characters')
    .max(2000, 'Description must be at most 2000 characters'),
  subcategory: z.enum(SUBCATEGORY_VALUES).optional(),
});

// -----------------------------------------------------------------------
// POST /support/case
// -----------------------------------------------------------------------

router.post(
  '/case',
  normalizePhone,
  caseRateLimiter,
  async (req: Request, res: Response): Promise<void> => {
    const parsed = createCaseSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.errors[0]?.message ?? 'Validation error' });
      return;
    }

    const { identifier, description, subcategory } = parsed.data;
    const escapedId = escapeSoql(identifier);

    try {
      // Attempt to find a matching contact (failure is acceptable — this is a fallback flow)
      let contactId: string | null = null;
      let contactEmail: string | null = null;

      try {
        const contact = await sfGetOne<SFContact>(`
          SELECT Id, Email
          FROM Contact
          WHERE Email = '${escapedId}'
             OR Phone = '${escapedId}'
             OR Alternate_Email__c = '${escapedId}'
          LIMIT 1
        `);

        if (contact) {
          contactId = contact.Id;
          contactEmail = contact.Email;
        }
      } catch (lookupErr) {
        // Non-fatal: proceed without contactId
        console.warn('[support/case] Contact lookup failed (non-fatal):', lookupErr);
      }

      // Create SF Case
      const caseRecord: Record<string, unknown> = {
        Category__c: 'Account Recovery',
        Subcategory__c: subcategory ?? 'No Email Access',
        Status: 'New',
        Description: description,
        Origin: 'Web',
      };

      if (contactId) {
        caseRecord['ContactId'] = contactId;
      }

      const caseId = await sfCreate('Case', caseRecord);

      // Retrieve the generated CaseNumber (SF auto-generates it)
      const createdCase = await sfGetOne<SFCase>(`
        SELECT Id, CaseNumber
        FROM Case
        WHERE Id = '${escapeSoql(caseId)}'
        LIMIT 1
      `);

      const caseNumber = createdCase?.CaseNumber ?? caseId;

      res.status(201).json({
        caseNumber,
        message: 'A support agent will contact you shortly.',
      });
    } catch (err) {
      console.error('[support/case] Error:', err);
      res.status(500).json({ error: 'Internal server error' });
    }
  }
);

export default router;
