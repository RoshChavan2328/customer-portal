import crypto from 'crypto';
import bcrypt from 'bcryptjs';

// -----------------------------------------------------------------------
// Constants
// -----------------------------------------------------------------------

export const MAX_OTP_ATTEMPTS = 3;

// -----------------------------------------------------------------------
// In-memory attempt counter
// Key: OTP record Salesforce Id
// Value: number of failed verification attempts so far
// -----------------------------------------------------------------------

const _attemptMap = new Map<string, number>();

// -----------------------------------------------------------------------
// OTP generation
// -----------------------------------------------------------------------

/**
 * Generate a cryptographically secure 6-digit numeric OTP string.
 * Uses crypto.randomInt which is uniformly distributed.
 */
export function generateOTP(): string {
  // randomInt(0, 1_000_000) gives [0, 999999]
  const num = crypto.randomInt(0, 1_000_000);
  // Zero-pad to always produce exactly 6 digits
  return num.toString().padStart(6, '0');
}

// -----------------------------------------------------------------------
// Hashing / verification
// -----------------------------------------------------------------------

/**
 * Hash an OTP using bcrypt with cost factor 10.
 * (Lower than password cost factor 12 because OTPs are already ephemeral
 * and expire quickly — hashing must be fast enough for send latency.)
 */
export async function hashOTP(otp: string): Promise<string> {
  return bcrypt.hash(otp, 10);
}

/**
 * Compare a plaintext OTP against a stored bcrypt hash.
 */
export async function verifyOTPCode(
  otp: string,
  hash: string
): Promise<boolean> {
  return bcrypt.compare(otp, hash);
}

// -----------------------------------------------------------------------
// Attempt tracking
// -----------------------------------------------------------------------

/**
 * Increment the attempt counter for a given OTP record Id.
 * Returns the new (post-increment) attempt count.
 */
export function incrementAttempt(otpRecordId: string): number {
  const current = _attemptMap.get(otpRecordId) ?? 0;
  const next = current + 1;
  _attemptMap.set(otpRecordId, next);
  return next;
}

/**
 * Clear the attempt counter for a given OTP record Id.
 * Should be called after successful verification or after the OTP is consumed.
 */
export function clearAttempt(otpRecordId: string): void {
  _attemptMap.delete(otpRecordId);
}

/**
 * Get the current attempt count for a given OTP record Id (read-only).
 */
export function getAttemptCount(otpRecordId: string): number {
  return _attemptMap.get(otpRecordId) ?? 0;
}
