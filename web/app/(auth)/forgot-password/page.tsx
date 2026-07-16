'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Mail, Phone, CheckCircle2, AlertCircle, Send, RefreshCw, ExternalLink } from 'lucide-react';
import { authApi, getApiError } from '@/lib/api';
import OTPInput from '@/components/OTPInput';

type Step = 1 | 2 | 3 | 4;

interface RecoveryOption {
  id: string;
  type: 'primary_email' | 'alternate_email';
  maskedValue: string;
}

const RESEND_COUNTDOWN = 60;

export default function ForgotPasswordPage() {
  const router = useRouter();

  const [step, setStep] = useState<Step>(1);
  const [identifier, setIdentifier] = useState('');
  const [recoveryToken, setRecoveryToken] = useState('');
  const [options, setOptions] = useState<RecoveryOption[]>([]);
  const [caseRequired, setCaseRequired] = useState(false);
  const [selectedOption, setSelectedOption] = useState<RecoveryOption | null>(null);
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [resendCountdown, setResendCountdown] = useState(0);
  const [otpSent, setOtpSent] = useState(false);
  const countdownRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const startCountdown = useCallback(() => {
    setResendCountdown(RESEND_COUNTDOWN);
    if (countdownRef.current) clearInterval(countdownRef.current);
    countdownRef.current = setInterval(() => {
      setResendCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(countdownRef.current!);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  }, []);

  useEffect(() => () => { if (countdownRef.current) clearInterval(countdownRef.current); }, []);

  // ── Step 1: Submit identifier ──────────────────────────────────
  const handleStep1 = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!identifier.trim()) { setError('Please enter your email or phone number'); return; }
    setLoading(true);
    setError('');
    try {
      const res = await authApi.forgotPassword(identifier.trim());
      setRecoveryToken(res.recoveryToken);
      setOptions(res.options ?? []);
      setCaseRequired(res.caseRequired ?? false);
      setStep(2);
    } catch (err) {
      setError(getApiError(err));
    } finally {
      setLoading(false);
    }
  };

  // ── Step 2: Select delivery option ────────────────────────────
  const handleStep2 = async (option: RecoveryOption) => {
    setSelectedOption(option);
    setLoading(true);
    setError('');
    try {
      await authApi.sendOTP(recoveryToken, option.id);
      setOtpSent(true);
      startCountdown();
      setStep(3);
    } catch (err) {
      setError(getApiError(err));
    } finally {
      setLoading(false);
    }
  };

  // ── Step 3: Submit OTP + new password ─────────────────────────
  const handleStep3 = async (e: React.FormEvent) => {
    e.preventDefault();
    if (otp.length < 6) { setError('Please enter the full 6-digit code'); return; }
    if (!newPassword || newPassword.length < 8) { setError('Password must be at least 8 characters'); return; }
    if (newPassword !== confirmPassword) { setError('Passwords do not match'); return; }

    setLoading(true);
    setError('');
    try {
      await authApi.resetPassword(recoveryToken, otp, newPassword);
      setStep(4);
    } catch (err) {
      setError(getApiError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (!selectedOption || resendCountdown > 0) return;
    setLoading(true);
    setError('');
    try {
      await authApi.sendOTP(recoveryToken, selectedOption.id);
      startCountdown();
    } catch (err) {
      setError(getApiError(err));
    } finally {
      setLoading(false);
    }
  };

  const goBack = () => {
    setError('');
    if (step > 1) setStep((prev) => (prev - 1) as Step);
    else router.push('/login');
  };

  return (
    <>
      {/* Header */}
      <div style={{ marginBottom: '28px' }}>
        <button onClick={goBack} style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#94a3b8', fontSize: '0.875rem', marginBottom: '20px', cursor: 'pointer', background: 'none', border: 'none', padding: 0, transition: 'color 200ms ease' }}
          onMouseEnter={(e) => (e.currentTarget.style.color = '#f8fafc')}
          onMouseLeave={(e) => (e.currentTarget.style.color = '#94a3b8')}>
          <ArrowLeft size={16} /> Back
        </button>

        {/* Progress dots */}
        <div className="step-dots" style={{ marginBottom: '20px' }}>
          {([1, 2, 3, 4] as Step[]).map((s) => (
            <div key={s} className={`step-dot ${s === step ? 'active' : s < step ? 'completed' : ''}`} />
          ))}
        </div>

        <h2 style={{ fontSize: '1.5rem', fontWeight: 700, color: '#f8fafc', marginBottom: '6px' }}>
          {step === 1 && 'Reset Password'}
          {step === 2 && 'Choose Delivery'}
          {step === 3 && 'Enter Code'}
          {step === 4 && 'Password Reset!'}
        </h2>
        <p style={{ color: '#94a3b8', fontSize: '0.875rem' }}>
          {step === 1 && 'Enter your email or phone to receive a reset code.'}
          {step === 2 && 'Where would you like us to send your reset code?'}
          {step === 3 && `Enter the 6-digit code sent to ${selectedOption?.maskedValue ?? 'your email'}.`}
          {step === 4 && 'Your password has been updated successfully.'}
        </p>
      </div>

      {/* ── Step 1 ── */}
      {step === 1 && (
        <form onSubmit={handleStep1} noValidate className="fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
          {error && (
            <div className="alert alert-error">
              <AlertCircle size={16} style={{ flexShrink: 0 }} />
              <span>{error}</span>
            </div>
          )}
          <div className="form-group">
            <label className="form-label" htmlFor="identifier">Email or Phone Number</label>
            <input
              id="identifier"
              type="text"
              className="input-field"
              placeholder="you@example.com"
              value={identifier}
              onChange={(e) => { setIdentifier(e.target.value); setError(''); }}
              autoFocus
              disabled={loading}
            />
          </div>
          <button type="submit" className="btn-primary w-full" disabled={loading}>
            {loading ? <><span className="spinner" /> Searching…</> : <><Send size={18} /> Send Reset Code</>}
          </button>
        </form>
      )}

      {/* ── Step 2 ── */}
      {step === 2 && (
        <div className="fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {error && (
            <div className="alert alert-error">
              <AlertCircle size={16} style={{ flexShrink: 0 }} />
              <span>{error}</span>
            </div>
          )}

          {caseRequired && options.length === 0 && (
            <div className="alert alert-warning" style={{ flexDirection: 'column', gap: '12px' }}>
              <div style={{ display: 'flex', gap: '8px' }}>
                <AlertCircle size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
                <span>We couldn&apos;t find a recovery method for this account. Please contact our support team for help.</span>
              </div>
              <Link href="/support/case" className="btn-secondary" style={{ textAlign: 'center', padding: '10px 16px', fontSize: '0.875rem' }}>
                <ExternalLink size={15} /> Contact Support
              </Link>
            </div>
          )}

          {options.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => handleStep2(opt)}
              disabled={loading}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '14px',
                padding: '16px 18px',
                background: 'rgba(255,255,255,0.04)',
                border: '1px solid rgba(255,255,255,0.1)',
                borderRadius: '12px',
                cursor: 'pointer',
                transition: 'all 200ms ease',
                textAlign: 'left',
                width: '100%',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = 'rgba(139, 92, 246, 0.1)';
                e.currentTarget.style.borderColor = 'rgba(139, 92, 246, 0.4)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = 'rgba(255,255,255,0.04)';
                e.currentTarget.style.borderColor = 'rgba(255,255,255,0.1)';
              }}
            >
              <div style={{
                width: '40px',
                height: '40px',
                borderRadius: '10px',
                background: 'linear-gradient(135deg, rgba(124, 58, 237, 0.3), rgba(37, 99, 235, 0.3))',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}>
                {opt.type === 'alternate_email' ? <Mail size={18} color="#a78bfa" /> : <Phone size={18} color="#a78bfa" />}
              </div>
              <div>
                <p style={{ color: '#f8fafc', fontWeight: 500, fontSize: '0.9rem' }}>
                  {opt.type === 'primary_email' ? 'Primary Email' : 'Recovery Email'}
                </p>
                <p style={{ color: '#94a3b8', fontSize: '0.8rem', marginTop: '2px' }}>{opt.maskedValue}</p>
              </div>
              {loading && <span className="spinner spinner-purple" style={{ marginLeft: 'auto' }} />}
            </button>
          ))}

          {caseRequired && options.length > 0 && (
            <div style={{ marginTop: '4px', textAlign: 'center' }}>
              <Link href="/support/case" style={{ color: '#94a3b8', fontSize: '0.8rem' }}>
                None of these work? <span style={{ color: '#8b5cf6' }}>Contact Support</span>
              </Link>
            </div>
          )}
        </div>
      )}

      {/* ── Step 3 ── */}
      {step === 3 && (
        <form onSubmit={handleStep3} noValidate className="fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '22px' }}>
          {error && (
            <div className="alert alert-error">
              <AlertCircle size={16} style={{ flexShrink: 0 }} />
              <span>{error}</span>
            </div>
          )}

          <div className="form-group">
            <label className="form-label" style={{ textAlign: 'center', display: 'block', marginBottom: '12px' }}>
              6-Digit Verification Code
            </label>
            <OTPInput onChange={setOtp} />
          </div>

          {/* Resend */}
          <div style={{ textAlign: 'center' }}>
            {resendCountdown > 0 ? (
              <p style={{ color: '#64748b', fontSize: '0.8rem' }}>
                Resend code in <span style={{ color: '#94a3b8', fontWeight: 600 }}>{resendCountdown}s</span>
              </p>
            ) : (
              <button
                type="button"
                onClick={handleResend}
                disabled={loading}
                style={{ color: '#8b5cf6', fontSize: '0.8rem', fontWeight: 500, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px', background: 'none', border: 'none', padding: 0 }}
              >
                <RefreshCw size={13} /> Resend Code
              </button>
            )}
          </div>

          <div style={{ height: '1px', background: 'rgba(255,255,255,0.08)' }} />

          <div className="form-group">
            <label className="form-label" htmlFor="newPassword">New Password</label>
            <input
              id="newPassword"
              type="password"
              className="input-field"
              placeholder="Min. 8 characters"
              value={newPassword}
              onChange={(e) => { setNewPassword(e.target.value); setError(''); }}
              autoComplete="new-password"
              disabled={loading}
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="confirmPassword">Confirm New Password</label>
            <input
              id="confirmPassword"
              type="password"
              className="input-field"
              placeholder="Repeat new password"
              value={confirmPassword}
              onChange={(e) => { setConfirmPassword(e.target.value); setError(''); }}
              autoComplete="new-password"
              disabled={loading}
            />
          </div>

          <button type="submit" className="btn-primary w-full" disabled={loading || otp.length < 6}>
            {loading ? <><span className="spinner" /> Resetting…</> : <><CheckCircle2 size={18} /> Reset Password</>}
          </button>
        </form>
      )}

      {/* ── Step 4: Success ── */}
      {step === 4 && (
        <div className="fade-in" style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '20px' }}>
          <div style={{
            width: '72px',
            height: '72px',
            borderRadius: '50%',
            background: 'rgba(34, 197, 94, 0.15)',
            border: '2px solid rgba(34, 197, 94, 0.4)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            animation: 'pulse-glow 2s ease infinite',
          }}>
            <CheckCircle2 size={32} color="#22c55e" />
          </div>
          <div>
            <h3 style={{ fontSize: '1.1rem', fontWeight: 600, color: '#4ade80', marginBottom: '8px' }}>
              Password Updated!
            </h3>
            <p style={{ color: '#94a3b8', fontSize: '0.875rem' }}>
              Your password has been reset successfully. You can now sign in with your new password.
            </p>
          </div>
          <Link href="/login" className="btn-primary w-full">
            Back to Sign In
          </Link>
        </div>
      )}

      {step !== 4 && (
        <p style={{ textAlign: 'center', marginTop: '24px', color: '#94a3b8', fontSize: '0.875rem' }}>
          Remembered it?{' '}
          <Link href="/login" style={{ color: '#8b5cf6', fontWeight: 600 }}>Sign In</Link>
        </p>
      )}
    </>
  );
}
