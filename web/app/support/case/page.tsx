'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Send, CheckCircle2, AlertCircle, MessageSquare } from 'lucide-react';
import { supportApi, getApiError } from '@/lib/api';

const SUBCATEGORIES = [
  { value: '', label: 'Select a topic…' },
  { value: 'account_access', label: 'Cannot access my account' },
  { value: 'billing', label: 'Billing & Payments' },
  { value: 'order_issue', label: 'Order Issue' },
  { value: 'password_reset', label: 'Password Reset Assistance' },
  { value: 'other', label: 'Other' },
];

export default function SupportCasePage() {
  const [identifier, setIdentifier] = useState('');
  const [subcategory, setSubcategory] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [caseNumber, setCaseNumber] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{ identifier?: string; subcategory?: string; description?: string }>({});

  const validate = (): boolean => {
    const errs: typeof fieldErrors = {};
    if (!identifier.trim()) errs.identifier = 'Please provide your email or phone number';
    if (!subcategory) errs.subcategory = 'Please select a topic';
    if (!description.trim() || description.trim().length < 10) errs.description = 'Description must be at least 10 characters';
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    setError('');
    setLoading(true);
    try {
      const res = await supportApi.createCase({
        identifier: identifier.trim(),
        subcategory,
        description: description.trim(),
      });
      setCaseNumber(res.caseNumber);
    } catch (err) {
      setError(getApiError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="page-bg" style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '24px' }}>
      <div className="page-content" style={{ width: '100%', maxWidth: '520px' }}>
        {/* Back link */}
        <Link
          href="/login"
          style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', color: '#94a3b8', fontSize: '0.875rem', marginBottom: '24px', textDecoration: 'none', transition: 'color 200ms ease' }}
          onMouseEnter={(e) => (e.currentTarget.style.color = '#f8fafc')}
          onMouseLeave={(e) => (e.currentTarget.style.color = '#94a3b8')}
        >
          <ArrowLeft size={16} /> Back to Login
        </Link>

        {/* Logo */}
        <div style={{ textAlign: 'center', marginBottom: '32px' }}>
          <div style={{
            width: '56px', height: '56px', borderRadius: '16px',
            background: 'linear-gradient(135deg, #7c3aed, #2563eb)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            margin: '0 auto 14px',
            boxShadow: '0 8px 32px rgba(124,58,237,0.4)',
          }}>
            <MessageSquare size={26} color="white" />
          </div>
          <h1 style={{ fontSize: '1.6rem', fontWeight: 800, color: '#f8fafc', marginBottom: '8px', letterSpacing: '-0.02em' }}>
            Contact <span className="gradient-text">Support</span>
          </h1>
          <p style={{ color: '#94a3b8', fontSize: '0.875rem', maxWidth: '360px', margin: '0 auto', lineHeight: '1.6' }}>
            Unable to access your account? Fill out this form and an agent will contact you within 24 hours.
          </p>
        </div>

        {/* Success state */}
        {caseNumber ? (
          <div className="glass-card-glow" style={{ padding: '36px 32px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '20px', animation: 'fadeInUp 0.5s ease' }}>
            <div style={{
              width: '72px', height: '72px', borderRadius: '50%',
              background: 'rgba(34,197,94,0.12)',
              border: '2px solid rgba(34,197,94,0.35)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
              <CheckCircle2 size={34} color="#22c55e" />
            </div>
            <div>
              <h2 style={{ fontSize: '1.25rem', fontWeight: 700, color: '#4ade80', marginBottom: '10px' }}>
                Case Submitted!
              </h2>
              <p style={{ color: '#94a3b8', fontSize: '0.875rem', marginBottom: '16px' }}>
                Your support case has been created. Our team will reach out to you shortly.
              </p>
              <div style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '10px',
                padding: '12px 20px',
                background: 'rgba(124,58,237,0.1)',
                border: '1px solid rgba(124,58,237,0.3)',
                borderRadius: '12px',
              }}>
                <span style={{ color: '#94a3b8', fontSize: '0.8rem' }}>Case Number:</span>
                <span style={{ color: '#f8fafc', fontWeight: 700, fontFamily: 'monospace', fontSize: '1rem', letterSpacing: '0.05em' }}>
                  #{caseNumber}
                </span>
              </div>
            </div>
            <p style={{ color: '#64748b', fontSize: '0.78rem' }}>
              Please save your case number for future reference.
            </p>
            <Link href="/login" className="btn-secondary" style={{ width: '100%', justifyContent: 'center', padding: '11px 20px' }}>
              Back to Login
            </Link>
          </div>
        ) : (
          <div className="glass-card-glow" style={{ padding: '36px 32px', animation: 'fadeInUp 0.5s ease' }}>
            <form onSubmit={handleSubmit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              {error && (
                <div className="alert alert-error">
                  <AlertCircle size={16} style={{ flexShrink: 0 }} />
                  <span>{error}</span>
                </div>
              )}

              {/* Identifier */}
              <div className="form-group">
                <label className="form-label" htmlFor="identifier">Your Email or Phone *</label>
                <input
                  id="identifier"
                  type="text"
                  className={`input-field${fieldErrors.identifier ? ' error' : ''}`}
                  placeholder="you@example.com or +1 555 000 0000"
                  value={identifier}
                  onChange={(e) => { setIdentifier(e.target.value); setFieldErrors((f) => ({ ...f, identifier: undefined })); }}
                  disabled={loading}
                  autoFocus
                />
                {fieldErrors.identifier && <span className="error-text">{fieldErrors.identifier}</span>}
              </div>

              {/* Subcategory */}
              <div className="form-group">
                <label className="form-label" htmlFor="subcategory">Topic *</label>
                <select
                  id="subcategory"
                  className={`input-field${fieldErrors.subcategory ? ' error' : ''}`}
                  value={subcategory}
                  onChange={(e) => { setSubcategory(e.target.value); setFieldErrors((f) => ({ ...f, subcategory: undefined })); }}
                  disabled={loading}
                >
                  {SUBCATEGORIES.map((opt) => (
                    <option key={opt.value} value={opt.value} disabled={opt.value === ''}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                {fieldErrors.subcategory && <span className="error-text">{fieldErrors.subcategory}</span>}
              </div>

              {/* Description */}
              <div className="form-group">
                <label className="form-label" htmlFor="description">
                  Description *
                  <span style={{ color: '#64748b', fontWeight: 400, marginLeft: '6px' }}>({description.trim().length}/10 min)</span>
                </label>
                <textarea
                  id="description"
                  className={`input-field${fieldErrors.description ? ' error' : ''}`}
                  placeholder="Describe your issue in detail so we can help you faster…"
                  value={description}
                  onChange={(e) => { setDescription(e.target.value); setFieldErrors((f) => ({ ...f, description: undefined })); }}
                  disabled={loading}
                  rows={5}
                  style={{ resize: 'vertical', minHeight: '100px' }}
                />
                {fieldErrors.description && <span className="error-text">{fieldErrors.description}</span>}
              </div>

              <button type="submit" className="btn-primary w-full" disabled={loading} style={{ marginTop: '4px' }}>
                {loading ? <><span className="spinner" /> Submitting…</> : <><Send size={17} /> Submit Support Case</>}
              </button>
            </form>
          </div>
        )}

        <p style={{ textAlign: 'center', marginTop: '20px', color: '#475569', fontSize: '0.78rem' }}>
          © {new Date().getFullYear()} Customer Portal. All rights reserved.
        </p>
      </div>
    </div>
  );
}
