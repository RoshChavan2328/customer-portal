'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff, UserPlus, AlertCircle, CheckCircle2 } from 'lucide-react';
import { authApi, getApiError } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import PasswordStrength from '@/components/PasswordStrength';

interface FormData {
  firstName: string;
  lastName: string;
  companyName: string;
  email: string;
  phone: string;
  password: string;
  confirmPassword: string;
}

const INITIAL_FORM: FormData = {
  firstName: '',
  lastName: '',
  companyName: '',
  email: '',
  phone: '',
  password: '',
  confirmPassword: '',
};

export default function SignupPage() {
  const router = useRouter();
  const { login } = useAuth();

  const [form, setForm] = useState<FormData>(INITIAL_FORM);
  const [step, setStep] = useState<1 | 2>(1);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState('');
  const [conflictInfo, setConflictInfo] = useState<'exists' | 'conflict' | null>(null);
  const [loading, setLoading] = useState(false);

  const update = (field: keyof FormData) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }));
    setError('');
    setConflictInfo(null);
  };

  const validateStep1 = (): string | null => {
    if (!form.firstName.trim()) return 'First name is required';
    if (!form.lastName.trim()) return 'Last name is required';
    if (!form.companyName.trim()) return 'Company name is required';
    if (!form.email.trim() || !/\S+@\S+\.\S+/.test(form.email)) return 'Please enter a valid email address';
    if (!form.password || form.password.length < 8) return 'Password must be at least 8 characters';
    if (form.password !== form.confirmPassword) return 'Passwords do not match';
    return null;
  };

  const handleStep1 = async (e: React.FormEvent) => {
    e.preventDefault();
    const validErr = validateStep1();
    if (validErr) { setError(validErr); return; }

    setLoading(true);
    try {
      const result = await authApi.signupCheck(form.email, form.phone);

      if (result.status === 'already_exists') {
        setConflictInfo('exists');
        return;
      }

      if (result.status === 'conflict') {
        setConflictInfo('conflict');
        return;
      }

      // status === 'new' — proceed to step 2
      setStep(2);
    } catch (err) {
      setError(getApiError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleStep2 = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const result = await authApi.signup({
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        companyName: form.companyName.trim(),
        email: form.email.trim(),
        phone: form.phone.trim() || undefined,
        password: form.password,
      });

      if (result.user) {
        login(result.token ?? '', result.user);
        router.push('/orders');
      }
    } catch (err) {
      setError(getApiError(err));
      setStep(1); // Go back so user can adjust
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <div style={{ marginBottom: '28px' }}>
        <h2 style={{ fontSize: '1.5rem', fontWeight: 700, color: '#f8fafc', marginBottom: '6px' }}>
          Create Account
        </h2>
        <p style={{ color: '#94a3b8', fontSize: '0.875rem' }}>
          {step === 1 ? 'Fill in your details to get started.' : 'Reviewing your account details…'}
        </p>

        {/* Step dots */}
        <div className="step-dots" style={{ marginTop: '16px' }}>
          <div className={`step-dot ${step === 1 ? 'active' : 'completed'}`} />
          <div className={`step-dot ${step === 2 ? 'active' : ''}`} />
        </div>
      </div>

      {/* ── Conflict banners ── */}
      {conflictInfo === 'exists' && (
        <div className="alert alert-warning" style={{ marginBottom: '20px', flexDirection: 'column', gap: '12px' }}>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-start' }}>
            <AlertCircle size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
            <span>An account with this email already exists.</span>
          </div>
          <div style={{ display: 'flex', gap: '10px', paddingLeft: '24px' }}>
            <Link href="/login" className="btn-primary" style={{ padding: '8px 16px', fontSize: '0.82rem' }}>
              Sign In
            </Link>
            <Link href="/forgot-password" className="btn-secondary" style={{ padding: '8px 16px', fontSize: '0.82rem' }}>
              Forgot Password?
            </Link>
          </div>
        </div>
      )}

      {conflictInfo === 'conflict' && (
        <div className="alert alert-error" style={{ marginBottom: '20px' }}>
          <AlertCircle size={16} style={{ flexShrink: 0 }} />
          <span>
            There&apos;s a conflict with your details. Please{' '}
            <Link href="/support/case" style={{ color: '#f87171', textDecoration: 'underline' }}>
              contact support
            </Link>{' '}
            for assistance.
          </span>
        </div>
      )}

      {/* ── Step 1: Main form ── */}
      {step === 1 && (
        <form onSubmit={handleStep1} noValidate className="slide-in-left" style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
          {error && (
            <div className="alert alert-error">
              <AlertCircle size={16} style={{ flexShrink: 0 }} />
              <span>{error}</span>
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
            <div className="form-group">
              <label className="form-label" htmlFor="firstName">First Name *</label>
              <input id="firstName" type="text" className="input-field" placeholder="John" value={form.firstName} onChange={update('firstName')} autoFocus autoComplete="given-name" disabled={loading} />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="lastName">Last Name *</label>
              <input id="lastName" type="text" className="input-field" placeholder="Doe" value={form.lastName} onChange={update('lastName')} autoComplete="family-name" disabled={loading} />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="companyName">Company Name *</label>
            <input id="companyName" type="text" className="input-field" placeholder="Acme Corp" value={form.companyName} onChange={update('companyName')} autoComplete="organization" disabled={loading} />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="email">Email Address *</label>
            <input id="email" type="email" className="input-field" placeholder="you@example.com" value={form.email} onChange={update('email')} autoComplete="email" disabled={loading} />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="phone">Phone Number <span style={{ color: '#64748b', fontSize: '0.75rem' }}>(optional)</span></label>
            <input id="phone" type="tel" className="input-field" placeholder="+1 555 000 0000" value={form.phone} onChange={update('phone')} autoComplete="tel" disabled={loading} />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="password">Password *</label>
            <div className="input-wrapper">
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                className="input-field has-icon-right"
                placeholder="Min. 8 characters"
                value={form.password}
                onChange={update('password')}
                autoComplete="new-password"
                disabled={loading}
              />
              <button type="button" className="input-icon-right" onClick={() => setShowPassword((v) => !v)} tabIndex={-1}>
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
            {form.password && <PasswordStrength password={form.password} />}
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="confirmPassword">Confirm Password *</label>
            <div className="input-wrapper">
              <input
                id="confirmPassword"
                type={showConfirmPassword ? 'text' : 'password'}
                className="input-field has-icon-right"
                placeholder="Repeat your password"
                value={form.confirmPassword}
                onChange={update('confirmPassword')}
                autoComplete="new-password"
                disabled={loading}
              />
              <button type="button" className="input-icon-right" onClick={() => setShowConfirmPassword((v) => !v)} tabIndex={-1}>
                {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
            {form.confirmPassword && form.password !== form.confirmPassword && (
              <span className="error-text">Passwords do not match</span>
            )}
            {form.confirmPassword && form.password === form.confirmPassword && form.confirmPassword.length > 0 && (
              <span className="success-text" style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.8rem' }}>
                <CheckCircle2 size={14} /> Passwords match
              </span>
            )}
          </div>

          <button type="submit" className="btn-primary w-full" disabled={loading} style={{ marginTop: '4px' }}>
            {loading ? <><span className="spinner" /> Checking…</> : <><UserPlus size={18} /> Continue</>}
          </button>
        </form>
      )}

      {/* ── Step 2: Review & confirm ── */}
      {step === 2 && (
        <form onSubmit={handleStep2} noValidate className="slide-in-right" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {error && (
            <div className="alert alert-error">
              <AlertCircle size={16} style={{ flexShrink: 0 }} />
              <span>{error}</span>
            </div>
          )}

          <div className="glass-card" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <h3 style={{ fontSize: '0.875rem', fontWeight: 600, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
              Review Your Details
            </h3>
            {[
              { label: 'Name', value: `${form.firstName} ${form.lastName}` },
              { label: 'Company', value: form.companyName },
              { label: 'Email', value: form.email },
              form.phone ? { label: 'Phone', value: form.phone } : null,
            ].filter(Boolean).map((item) => (
              <div key={item!.label} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.875rem', color: '#94a3b8' }}>{item!.label}</span>
                <span style={{ fontSize: '0.875rem', fontWeight: 500, color: '#f8fafc' }}>{item!.value}</span>
              </div>
            ))}
          </div>

          <div style={{ display: 'flex', gap: '12px' }}>
            <button type="button" className="btn-secondary" onClick={() => setStep(1)} disabled={loading} style={{ flex: 1 }}>
              Edit
            </button>
            <button type="submit" className="btn-primary" disabled={loading} style={{ flex: 2 }}>
              {loading ? <><span className="spinner" /> Creating Account…</> : <><CheckCircle2 size={18} /> Create Account</>}
            </button>
          </div>
        </form>
      )}

      <p style={{ textAlign: 'center', marginTop: '24px', color: '#94a3b8', fontSize: '0.875rem' }}>
        Already have an account?{' '}
        <Link href="/login" style={{ color: '#8b5cf6', fontWeight: 600 }}>
          Sign in
        </Link>
      </p>
    </>
  );
}
