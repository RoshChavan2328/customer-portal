'use client';

import React, { useMemo } from 'react';

interface PasswordStrengthProps {
  password: string;
}

type StrengthLevel = 0 | 1 | 2 | 3 | 4;

interface StrengthInfo {
  level: StrengthLevel;
  label: string;
  color: string;
  bg: string;
}

function getStrength(password: string): StrengthLevel {
  if (!password) return 0;
  let score = 0;
  if (password.length >= 8) score++;
  if (password.length >= 12) score++;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score++;
  if (/[0-9]/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password)) score++;

  if (score <= 1) return 1;
  if (score === 2) return 2;
  if (score === 3) return 3;
  return 4;
}

const STRENGTH_MAP: Record<StrengthLevel, StrengthInfo> = {
  0: { level: 0, label: '',            color: 'transparent',                         bg: 'rgba(255,255,255,0.06)' },
  1: { level: 1, label: 'Weak',        color: '#ef4444',                             bg: 'rgba(239,68,68,0.15)' },
  2: { level: 2, label: 'Fair',        color: '#f59e0b',                             bg: 'rgba(245,158,11,0.15)' },
  3: { level: 3, label: 'Strong',      color: '#84cc16',                             bg: 'rgba(132,204,22,0.15)' },
  4: { level: 4, label: 'Very Strong', color: '#22c55e',                             bg: 'rgba(34,197,94,0.15)' },
};

export default function PasswordStrength({ password }: PasswordStrengthProps) {
  const level = useMemo(() => getStrength(password), [password]);
  const info = STRENGTH_MAP[level];

  if (!password) return null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', animation: 'fadeIn 0.3s ease' }}>
      {/* 4-segment bar */}
      <div style={{ display: 'flex', gap: '4px' }}>
        {([1, 2, 3, 4] as StrengthLevel[]).map((seg) => (
          <div
            key={seg}
            style={{
              flex: 1,
              height: '4px',
              borderRadius: '99px',
              background: level >= seg ? info.color : 'rgba(255,255,255,0.08)',
              transition: 'background 300ms ease',
            }}
          />
        ))}
      </div>

      {/* Label */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
        <span style={{
          fontSize: '0.75rem',
          fontWeight: 600,
          color: info.color,
          transition: 'color 300ms ease',
        }}>
          {info.label}
        </span>
        {level >= 3 && (
          <span style={{
            fontSize: '0.7rem',
            color: '#64748b',
          }}>
            {level === 4 ? '· Excellent password!' : '· Could be stronger'}
          </span>
        )}
        {level === 1 && (
          <span style={{ fontSize: '0.7rem', color: '#64748b' }}>
            · Add numbers, symbols, or more characters
          </span>
        )}
        {level === 2 && (
          <span style={{ fontSize: '0.7rem', color: '#64748b' }}>
            · Add uppercase letters or symbols
          </span>
        )}
      </div>
    </div>
  );
}
