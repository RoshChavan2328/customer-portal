import React from 'react';

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="page-bg" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', padding: '24px' }}>
      <div className="page-content" style={{ width: '100%', maxWidth: '440px' }}>
        {/* Brand / Logo */}
        <div style={{ textAlign: 'center', marginBottom: '40px', animation: 'fadeInUp 0.5s ease' }}>
          <div style={{
            width: '56px',
            height: '56px',
            borderRadius: '16px',
            background: 'linear-gradient(135deg, #7c3aed, #2563eb)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto 16px',
            boxShadow: '0 8px 32px rgba(124, 58, 237, 0.4)',
          }}>
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20 7H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2z"/>
              <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>
            </svg>
          </div>
          <h1 style={{ fontSize: '1.6rem', fontWeight: 700, color: '#f8fafc', letterSpacing: '-0.02em' }}>
            Customer <span className="gradient-text">Portal</span>
          </h1>
          <p style={{ color: '#94a3b8', fontSize: '0.875rem', marginTop: '6px' }}>
            Your account, orders, and more
          </p>
        </div>

        {/* Auth card */}
        <div className="glass-card-glow" style={{ padding: '36px 32px', animation: 'fadeInUp 0.5s ease 0.1s both' }}>
          {children}
        </div>

        {/* Footer */}
        <p style={{ textAlign: 'center', color: '#475569', fontSize: '0.78rem', marginTop: '24px' }}>
          © {new Date().getFullYear()} Customer Portal. All rights reserved.
        </p>
      </div>
    </div>
  );
}
