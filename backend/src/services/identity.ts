import { sfQuery, sfGetOne } from '../salesforce/client';
import { SFContact, SignupCheckResult } from '../types';

// -----------------------------------------------------------------------
// checkIdentity
// -----------------------------------------------------------------------

/**
 * Check whether a contact already exists in Salesforce with the given
 * email and/or phone.
 *
 * Returns:
 *   'new'            — no match found, safe to create
 *   'already_exists' — exactly one contact matched on the same email
 *   'conflict'       — multiple contacts found, or phone matches a different record
 */
export async function checkIdentity(
  email: string,
  phone: string | undefined
): Promise<{ result: SignupCheckResult; contact?: SFContact }> {
  // Build the WHERE clause
  const conditions: string[] = [`Email = '${escapeSoql(email)}'`];
  if (phone) {
    conditions.push(`Phone = '${escapeSoql(phone)}'`);
  }

  const whereClause = conditions.map((c) => `(${c})`).join(' OR ');

  const soql = `
    SELECT Id, AccountId, Name, FirstName, LastName, Email, Phone,
           Alternate_Email__c, Pending_Alternate_Email__c,
           Failed_Login_Attempts__c, Locked_Until__c
    FROM Contact
    WHERE ${whereClause}
    LIMIT 10
  `;

  const records = await sfQuery<SFContact>(soql);

  if (records.length === 0) {
    return { result: 'new' };
  }

  // Deduplicate by Contact Id
  const uniqueIds = new Set(records.map((r) => r.Id));

  if (uniqueIds.size === 1) {
    const contact = records[0] as SFContact;
    // Check if email matches exactly
    if (contact.Email.toLowerCase() === email.toLowerCase()) {
      return { result: 'already_exists', contact };
    }
    // Phone matched a different email — treat as conflict
    return { result: 'conflict', contact };
  }

  // Multiple distinct contacts — conflict
  return { result: 'conflict' };
}

// -----------------------------------------------------------------------
// maskEmail
// -----------------------------------------------------------------------

/**
 * Mask an email address for display:
 *   john.doe@example.com  →  j***@example.com
 *   ab@x.co               →  a***@x.co
 */
export function maskEmail(email: string): string {
  const atIndex = email.indexOf('@');
  if (atIndex <= 0) return '***';

  const local = email.slice(0, atIndex);
  const domain = email.slice(atIndex); // includes the @

  const visiblePrefix = local.length > 1 ? local[0] : local;
  return `${visiblePrefix}***${domain}`;
}

// -----------------------------------------------------------------------
// validatePasswordStrength
// -----------------------------------------------------------------------

/**
 * Validate password strength:
 *   - Minimum 8 characters
 *   - At least 1 uppercase letter
 *   - At least 1 digit
 */
export function validatePasswordStrength(password: string): {
  valid: boolean;
  message?: string;
} {
  if (password.length < 8) {
    return { valid: false, message: 'Password must be at least 8 characters long.' };
  }
  if (!/[A-Z]/.test(password)) {
    return {
      valid: false,
      message: 'Password must contain at least one uppercase letter.',
    };
  }
  if (!/[0-9]/.test(password)) {
    return { valid: false, message: 'Password must contain at least one digit.' };
  }
  return { valid: true };
}

// -----------------------------------------------------------------------
// Utility
// -----------------------------------------------------------------------

/**
 * Escape single quotes in SOQL string literals to prevent injection.
 */
export function escapeSoql(value: string): string {
  return value.replace(/'/g, "\\'");
}
