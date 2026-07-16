'use client';

import React from 'react';

// ── Base skeleton block ──────────────────────────────────────────────────────
interface SkeletonProps {
  width?: string | number;
  height?: string | number;
  borderRadius?: string | number;
  style?: React.CSSProperties;
}

export function Skeleton({ width = '100%', height = '16px', borderRadius = '8px', style }: SkeletonProps) {
  return (
    <div
      className="skeleton"
      style={{
        width: typeof width === 'number' ? `${width}px` : width,
        height: typeof height === 'number' ? `${height}px` : height,
        borderRadius: typeof borderRadius === 'number' ? `${borderRadius}px` : borderRadius,
        flexShrink: 0,
        ...style,
      }}
    />
  );
}

// ── Order card skeleton ──────────────────────────────────────────────────────
export function OrderCardSkeleton() {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '16px',
        padding: '20px 24px',
        background: 'rgba(255,255,255,0.03)',
        border: '1px solid rgba(255,255,255,0.06)',
        borderRadius: '16px',
      }}
    >
      {/* Icon placeholder */}
      <Skeleton width={44} height={44} borderRadius={12} />

      {/* Text block */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <Skeleton width={120} height={16} />
          <Skeleton width={72} height={22} borderRadius={99} />
        </div>
        <Skeleton width={80} height={12} />
      </div>

      {/* Amount */}
      <Skeleton width={80} height={18} />

      {/* Chevron */}
      <Skeleton width={18} height={18} borderRadius={4} />
    </div>
  );
}

// ── Order detail skeleton ────────────────────────────────────────────────────
export function OrderDetailSkeleton() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        <Skeleton width={44} height={44} borderRadius={12} />
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <Skeleton width={220} height={22} />
          <Skeleton width={140} height={13} />
        </div>
      </div>

      {/* Summary card */}
      <div
        style={{
          padding: '24px',
          background: 'rgba(255,255,255,0.03)',
          border: '1px solid rgba(255,255,255,0.07)',
          borderRadius: '16px',
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
          gap: '20px',
        }}
      >
        {[1, 2, 3, 4].map((i) => (
          <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <Skeleton width={60} height={11} />
            <Skeleton width={100} height={18} />
          </div>
        ))}
      </div>

      {/* Line items card */}
      <div
        style={{
          background: 'rgba(255,255,255,0.03)',
          border: '1px solid rgba(255,255,255,0.07)',
          borderRadius: '16px',
          overflow: 'hidden',
        }}
      >
        <div style={{ padding: '20px 24px', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
          <Skeleton width={120} height={16} />
        </div>
        <div style={{ padding: '16px 24px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {[1, 2, 3].map((i) => (
            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
              <Skeleton width="40%" height={14} />
              <Skeleton width={30} height={14} />
              <Skeleton width={70} height={14} style={{ marginLeft: 'auto' }} />
              <Skeleton width={80} height={14} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// Default export (base)
export default Skeleton;
