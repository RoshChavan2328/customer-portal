'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff, LogIn, AlertCircle } from 'lucide-react';
import { authApi, getApiError } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';

export default function LoginPage() {
  const router = useRouter();
  const { login } = useAuth();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [lockInfo, setLockInfo] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLockInfo(null);

    if (!identifier.trim()) { setError('Please enter your email or phone number'); return; }
    if (!password) { setError('Please enter your password'); return; }

    setLoading(true);
    try {
      const result = await authApi.login(identifier.trim(), password);

      if (result.status === 'success' && result.user) {
        login(result.token ?? '', result.user);
        router.push('/orders');
        return;
      }

      if (result.status === 'needs_password_setup') {
        router.push('/forgot-password?mode=setup');
        return;
      }

      if (result.status === 'locked') {
        const minutes = result.retryAfter ? Math.ceil(result.retryAfter / 60) : 15;
        setLockInfo(`Your account is temporarily locked. Please try again in ${minutes} minute${minutes !== 1 ? 's' : ''}.`);
        return;
      }

      setError('Login failed. Please try again.');
    } catch (err) {
      setError(getApiError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <div style={{ marginBottom: '28px' }}>
        <h2 style={{ fontSize: '1.5rem', fontWeight: 700, color: '#f8fafc', marginBottom: '6px' }}>
          Sign In
        </h2>
        <p style={{ color: '#94a3b8', fontSize: '0.875rem' }}>
          Welcome back! Enter your credentials to continue.
        </p>
      </div>

      <form onSubmit={handleSubmit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
        {/* Error / Lock alert */}
        {(error || lockInfo) && (
          <div className={`alert ${lockInfo ? 'alert-warning' : 'alert-error'}`}>
            <AlertCircle size={16} style={{ flexShrink: 0, marginTop: '1px' }} />
            <span>{lockInfo ?? error}</span>
          </div>
        )}

        {/* Identifier */}
        <div className="form-group">
          <label className="form-label" htmlFor="identifier">Email or Phone</label>
          <input
            id="identifier"
            type="text"
            className={`input-field${error ? ' error' : ''}`}
            placeholder="you@example.com or +1 555 000 0000"
            value={identifier}
            onChange={(e) => { setIdentifier(e.target.value); setError(''); }}
            autoComplete="username"
            autoFocus
            disabled={loading}
          />
        </div>

        {/* Password */}
        <div className="form-group">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <label className="form-label" htmlFor="password">Password</label>
            <Link
              href="/forgot-password"
              style={{ fontSize: '0.8rem', color: '#8b5cf6', fontWeight: 500 }}
            >
              Forgot Password?
            </Link>
          </div>
          <div className="input-wrapper">
            <input
              id="password"
              type={showPassword ? 'text' : 'password'}
              className={`input-field has-icon-right${error ? ' error' : ''}`}
              placeholder="••••••••"
              value={password}
              onChange={(e) => { setPassword(e.target.value); setError(''); }}
              autoComplete="current-password"
              disabled={loading}
            />
            <button
              type="button"
              className="input-icon-right"
              onClick={() => setShowPassword((v) => !v)}
              tabIndex={-1}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
        </div>

        {/* Submit */}
        <button
          type="submit"
          className="btn-primary w-full"
          disabled={loading}
          style={{ marginTop: '4px' }}
        >
          {loading ? (
            <>
              <span className="spinner" />
              Signing in…
            </>
          ) : (
            <>
              <LogIn size={18} />
              Sign In
            </>
          )}
        </button>
      </form>

      {/* Footer link */}
      <p style={{ textAlign: 'center', marginTop: '24px', color: '#94a3b8', fontSize: '0.875rem' }}>
        Don&apos;t have an account?{' '}
        <Link href="/signup" style={{ color: '#8b5cf6', fontWeight: 600 }}>
          Create account
        </Link>
      </p>
    </>
  );
}
