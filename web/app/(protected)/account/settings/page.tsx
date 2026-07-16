'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { User, Shield, Mail, CheckCircle2, AlertCircle, ChevronDown, ChevronUp } from 'lucide-react';
import { accountApi, getApiError } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import OTPInput from '@/components/OTPInput';

interface AccountData {
  email: string;
  name?: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
  alternateEmail?: string | null;
  pendingAlternateEmail?: string | null;
}

function maskEmail(email: string): string {
  const [user, domain] = email.split('@');
  if (!user || !domain) return email;
  return user.charAt(0) + '***@' + domain;
}

export default function AccountSettingsPage() {
  const { user } = useAuth();
  const [accountData, setAccountData] = useState<AccountData | null>(null);
  const [loading, setLoading] = useState(true);

  // Recovery email state
  const [addEmailOpen, setAddEmailOpen] = useState(false);
  const [newAltEmail, setNewAltEmail] = useState('');
  const [addEmailLoading, setAddEmailLoading] = useState(false);
  const [addEmailError, setAddEmailError] = useState('');
  const [addEmailSuccess, setAddEmailSuccess] = useState('');

  // OTP confirmation state
  const [confirmOtp, setConfirmOtp] = useState('');
  const [confirmLoading, setConfirmLoading] = useState(false);
  const [confirmError, setConfirmError] = useState('');
  const [confirmSuccess, setConfirmSuccess] = useState('');

  const fetchAccount = useCallback(async () => {
    setLoading(true);
    try {
      const data = await accountApi.getMe();
      setAccountData(data);
    } catch {
      // Silent
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAccount();
  }, [fetchAccount]);

  const handleAddEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAltEmail.trim() || !/\S+@\S+\.\S+/.test(newAltEmail)) {
      setAddEmailError('Please enter a valid email address');
      return;
    }
    setAddEmailLoading(true);
    setAddEmailError('');
    setAddEmailSuccess('');
    try {
      await accountApi.addAlternateEmail(newAltEmail.trim());
      setAddEmailSuccess(`A confirmation email has been sent to ${newAltEmail.trim()}. Please check your inbox.`);
      setNewAltEmail('');
      fetchAccount();
    } catch (err) {
      setAddEmailError(getApiError(err));
    } finally {
      setAddEmailLoading(false);
    }
  };

  const handleConfirmOtp = async () => {
    if (confirmOtp.length < 6) { setConfirmError('Please enter all 6 digits'); return; }
    setConfirmLoading(true);
    setConfirmError('');
    setConfirmSuccess('');
    try {
      const res = await accountApi.confirmAlternateEmail(confirmOtp);
      setConfirmSuccess(res.message ?? 'Recovery email confirmed successfully!');
      setConfirmOtp('');
      fetchAccount();
    } catch (err) {
      setConfirmError(getApiError(err));
    } finally {
      setConfirmLoading(false);
    }
  };

  const displayName = accountData?.name ?? (accountData?.firstName && accountData?.lastName ? `${accountData.firstName} ${accountData.lastName}` : user?.name ?? '');

  return (
    <div className="fade-in-up" style={{ maxWidth: '680px' }}>
      {/* Page header */}
      <div style={{ marginBottom: '32px' }}>
        <h1 style={{ fontSize: '1.8rem', fontWeight: 800, color: '#f8fafc', letterSpacing: '-0.02em' }}>
          Account <span className="gradient-text">Settings</span>
        </h1>
        <p style={{ color: '#94a3b8', marginTop: '4px', fontSize: '0.9rem' }}>
          Manage your profile and security preferences
        </p>
      </div>

      {/* ── Profile Section ── */}
      <section style={{ marginBottom: '20px' }}>
        <div className="glass-card" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', borderBottom: '1px solid rgba(255,255,255,0.07)', paddingBottom: '16px' }}>
            <div style={{
              width: '36px', height: '36px', borderRadius: '10px',
              background: 'linear-gradient(135deg, rgba(124,58,237,0.2), rgba(37,99,235,0.2))',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
              <User size={18} color="#8b5cf6" />
            </div>
            <h2 style={{ fontWeight: 700, color: '#f8fafc', fontSize: '1rem' }}>Profile</h2>
          </div>

          {loading ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {[1, 2, 3].map((i) => (
                <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <div className="skeleton" style={{ height: '12px', width: '80px' }} />
                  <div className="skeleton" style={{ height: '20px', width: '200px' }} />
                </div>
              ))}
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '20px' }}>
              {[
                { label: 'Full Name', value: displayName || '—' },
                { label: 'Email Address', value: accountData?.email ?? user?.email ?? '—' },
                accountData?.phone ? { label: 'Phone', value: accountData.phone } : null,
              ].filter(Boolean).map((item) => (
                <div key={item!.label}>
                  <p style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '4px' }}>
                    {item!.label}
                  </p>
                  <p style={{ color: '#f8fafc', fontWeight: 500, fontSize: '0.925rem' }}>{item!.value}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* ── Recovery Email Section ── */}
      <section style={{ marginBottom: '20px' }}>
        <div className="glass-card" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', borderBottom: '1px solid rgba(255,255,255,0.07)', paddingBottom: '16px' }}>
            <div style={{
              width: '36px', height: '36px', borderRadius: '10px',
              background: 'linear-gradient(135deg, rgba(34,197,94,0.15), rgba(16,185,129,0.15))',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
              <Mail size={18} color="#22c55e" />
            </div>
            <h2 style={{ fontWeight: 700, color: '#f8fafc', fontSize: '1rem' }}>Recovery Email</h2>
          </div>

          {/* Current state */}
          {!loading && (
            <div>
              {accountData?.alternateEmail ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '12px 16px', background: 'rgba(34,197,94,0.08)', border: '1px solid rgba(34,197,94,0.25)', borderRadius: '10px' }}>
                  <CheckCircle2 size={18} color="#22c55e" style={{ flexShrink: 0 }} />
                  <span style={{ color: '#4ade80', fontSize: '0.875rem', fontWeight: 500 }}>
                    {maskEmail(accountData.alternateEmail)}
                  </span>
                  <span style={{ marginLeft: 'auto', fontSize: '0.72rem', color: '#22c55e', background: 'rgba(34,197,94,0.15)', padding: '2px 8px', borderRadius: '999px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    Confirmed
                  </span>
                </div>
              ) : (
                <p style={{ color: '#64748b', fontSize: '0.875rem' }}>
                  No recovery email configured. Add one to help recover your account if you lose access.
                </p>
              )}
            </div>
          )}

          {/* Add / Change button */}
          {!loading && (
            <button
              onClick={() => setAddEmailOpen((v) => !v)}
              className="btn-secondary"
              style={{ alignSelf: 'flex-start', padding: '9px 18px', fontSize: '0.875rem', display: 'flex', alignItems: 'center', gap: '8px' }}
            >
              {addEmailOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
              {accountData?.alternateEmail ? 'Change Recovery Email' : 'Add Recovery Email'}
            </button>
          )}

          {/* Expand: add email form */}
          {addEmailOpen && (
            <form onSubmit={handleAddEmail} noValidate className="fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '14px', padding: '16px', background: 'rgba(255,255,255,0.03)', borderRadius: '10px', border: '1px solid rgba(255,255,255,0.07)' }}>
              {addEmailError && (
                <div className="alert alert-error">
                  <AlertCircle size={15} style={{ flexShrink: 0 }} />
                  <span>{addEmailError}</span>
                </div>
              )}
              {addEmailSuccess && (
                <div className="alert alert-success">
                  <CheckCircle2 size={15} style={{ flexShrink: 0 }} />
                  <span>{addEmailSuccess}</span>
                </div>
              )}

              <div className="form-group">
                <label className="form-label" htmlFor="altEmail">New Recovery Email</label>
                <input
                  id="altEmail"
                  type="email"
                  className="input-field"
                  placeholder="recovery@example.com"
                  value={newAltEmail}
                  onChange={(e) => { setNewAltEmail(e.target.value); setAddEmailError(''); }}
                  disabled={addEmailLoading}
                  autoComplete="email"
                />
              </div>
              <button type="submit" className="btn-primary" style={{ alignSelf: 'flex-start', padding: '10px 20px', fontSize: '0.875rem' }} disabled={addEmailLoading}>
                {addEmailLoading ? <><span className="spinner" /> Sending…</> : <><Mail size={16} /> Send Confirmation</>}
              </button>
            </form>
          )}

          {/* Pending confirmation */}
          {!loading && accountData?.pendingAlternateEmail && (
            <div className="fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '14px', padding: '16px', background: 'rgba(245,158,11,0.06)', borderRadius: '10px', border: '1px solid rgba(245,158,11,0.2)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <AlertCircle size={16} color="#f59e0b" />
                <p style={{ color: '#fbbf24', fontSize: '0.875rem', fontWeight: 500 }}>
                  Pending confirmation: <strong>{maskEmail(accountData.pendingAlternateEmail)}</strong>
                </p>
              </div>
              <p style={{ color: '#94a3b8', fontSize: '0.8rem' }}>
                Enter the 6-digit code sent to this email to confirm it.
              </p>

              {confirmError && (
                <div className="alert alert-error">
                  <AlertCircle size={15} style={{ flexShrink: 0 }} />
                  <span>{confirmError}</span>
                </div>
              )}
              {confirmSuccess && (
                <div className="alert alert-success">
                  <CheckCircle2 size={15} style={{ flexShrink: 0 }} />
                  <span>{confirmSuccess}</span>
                </div>
              )}

              <OTPInput onChange={setConfirmOtp} />

              <button
                type="button"
                className="btn-primary"
                onClick={handleConfirmOtp}
                disabled={confirmLoading || confirmOtp.length < 6}
                style={{ alignSelf: 'flex-start', padding: '10px 20px', fontSize: '0.875rem' }}
              >
                {confirmLoading ? <><span className="spinner" /> Confirming…</> : <><CheckCircle2 size={16} /> Confirm Email</>}
              </button>
            </div>
          )}
        </div>
      </section>

      {/* ── Security Section ── */}
      <section style={{ marginBottom: '20px' }}>
        <div className="glass-card" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', borderBottom: '1px solid rgba(255,255,255,0.07)', paddingBottom: '16px' }}>
            <div style={{
              width: '36px', height: '36px', borderRadius: '10px',
              background: 'linear-gradient(135deg, rgba(59,130,246,0.2), rgba(37,99,235,0.15))',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
              <Shield size={18} color="#60a5fa" />
            </div>
            <h2 style={{ fontWeight: 700, color: '#f8fafc', fontSize: '1rem' }}>Security</h2>
          </div>

          <div style={{ padding: '14px 16px', background: 'rgba(59,130,246,0.06)', borderRadius: '10px', border: '1px solid rgba(59,130,246,0.15)' }}>
            <p style={{ color: '#93c5fd', fontSize: '0.875rem', fontWeight: 500, marginBottom: '6px' }}>Password Management</p>
            <p style={{ color: '#64748b', fontSize: '0.8rem', lineHeight: '1.6' }}>
              To change your password, use the{' '}
              <a href="/forgot-password" style={{ color: '#8b5cf6', fontWeight: 500 }}>Forgot Password</a>{' '}
              flow on the login page. Enter your email or phone, choose a delivery method, and follow the steps to set a new password.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
