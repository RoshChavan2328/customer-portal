'use client';

import React, { useRef, useState, useCallback } from 'react';

interface OTPInputProps {
  onChange: (otp: string) => void;
  length?: number;
}

export default function OTPInput({ onChange, length = 6 }: OTPInputProps) {
  const [values, setValues] = useState<string[]>(Array(length).fill(''));
  const inputs = useRef<(HTMLInputElement | null)[]>([]);

  const notifyChange = useCallback((newValues: string[]) => {
    onChange(newValues.join(''));
  }, [onChange]);

  const focusAt = (index: number) => {
    if (index >= 0 && index < length) {
      inputs.current[index]?.focus();
      inputs.current[index]?.select();
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>, index: number) => {
    const raw = e.target.value.replace(/\D/g, '');
    if (!raw) return;

    // Handle paste of multiple chars
    if (raw.length > 1) {
      const chars = raw.slice(0, length - index).split('');
      const newValues = [...values];
      chars.forEach((ch, i) => {
        if (index + i < length) newValues[index + i] = ch;
      });
      setValues(newValues);
      notifyChange(newValues);
      focusAt(Math.min(index + chars.length, length - 1));
      return;
    }

    const newValues = [...values];
    newValues[index] = raw.charAt(0);
    setValues(newValues);
    notifyChange(newValues);
    focusAt(index + 1);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>, index: number) => {
    if (e.key === 'Backspace') {
      e.preventDefault();
      const newValues = [...values];
      if (values[index]) {
        newValues[index] = '';
        setValues(newValues);
        notifyChange(newValues);
      } else {
        focusAt(index - 1);
      }
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      focusAt(index - 1);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      focusAt(index + 1);
    } else if (e.key === 'Delete') {
      e.preventDefault();
      const newValues = [...values];
      newValues[index] = '';
      setValues(newValues);
      notifyChange(newValues);
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>, index: number) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, length);
    if (!pasted) return;

    const newValues = [...values];
    pasted.split('').forEach((ch, i) => {
      if (index + i < length) newValues[index + i] = ch;
    });
    setValues(newValues);
    notifyChange(newValues);
    focusAt(Math.min(index + pasted.length, length - 1));
  };

  const handleFocus = (e: React.FocusEvent<HTMLInputElement>) => {
    e.target.select();
  };

  return (
    <div style={{ display: 'flex', justifyContent: 'center', gap: '10px' }}>
      {values.map((val, index) => (
        <input
          key={index}
          ref={(el) => { inputs.current[index] = el; }}
          type="text"
          inputMode="numeric"
          maxLength={1}
          value={val}
          onChange={(e) => handleChange(e, index)}
          onKeyDown={(e) => handleKeyDown(e, index)}
          onPaste={(e) => handlePaste(e, index)}
          onFocus={handleFocus}
          autoComplete="one-time-code"
          style={{
            width: '48px',
            height: '56px',
            textAlign: 'center',
            fontSize: '1.4rem',
            fontWeight: 700,
            color: '#f8fafc',
            background: 'rgba(255,255,255,0.05)',
            border: `2px solid ${val ? 'rgba(139,92,246,0.6)' : 'rgba(255,255,255,0.12)'}`,
            borderRadius: '12px',
            outline: 'none',
            transition: 'border-color 200ms ease, background 200ms ease, box-shadow 200ms ease',
            caretColor: '#8b5cf6',
            fontFamily: 'Inter, monospace',
          }}
          onMouseEnter={(e) => {
            if (!val) e.currentTarget.style.borderColor = 'rgba(255,255,255,0.25)';
          }}
          onMouseLeave={(e) => {
            if (!val && document.activeElement !== e.currentTarget) {
              e.currentTarget.style.borderColor = 'rgba(255,255,255,0.12)';
            }
          }}
        />
      ))}

      <style>{`
        input:focus {
          border-color: #8b5cf6 !important;
          background: rgba(139,92,246,0.08) !important;
          box-shadow: 0 0 0 3px rgba(139,92,246,0.2) !important;
        }
        @media (max-width: 400px) {
          /* Compact OTP on very small screens */
        }
      `}</style>
    </div>
  );
}
