'use client';

import React from 'react';

type OrderStatus = 'Draft' | 'Activated' | 'Delivered' | 'Cancelled' | 'Suspended';

interface StatusBadgeProps {
  status: string;
}

const STATUS_CONFIG: Record<string, { className: string; label: string }> = {
  Draft:      { className: 'badge badge-draft',     label: 'Draft' },
  Activated:  { className: 'badge badge-activated', label: 'Activated' },
  Delivered:  { className: 'badge badge-delivered', label: 'Delivered' },
  Cancelled:  { className: 'badge badge-cancelled', label: 'Cancelled' },
  Suspended:  { className: 'badge badge-suspended', label: 'Suspended' },
};

export default function StatusBadge({ status }: StatusBadgeProps) {
  const normalized = status?.charAt(0).toUpperCase() + status?.slice(1).toLowerCase() as OrderStatus;
  const config = STATUS_CONFIG[normalized] ?? STATUS_CONFIG[status] ?? {
    className: 'badge badge-draft',
    label: status ?? 'Unknown',
  };

  return (
    <span className={config.className}>
      <span className="badge-dot" />
      {config.label}
    </span>
  );
}
