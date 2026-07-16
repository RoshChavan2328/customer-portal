'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Package, AlertCircle } from 'lucide-react';
import { ordersApi, getApiError, type Order } from '@/lib/api';
import StatusBadge from '@/components/StatusBadge';
import { OrderDetailSkeleton } from '@/components/LoadingSkeleton';

function formatCurrency(amount: number, currency = 'USD') {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(amount);
}

function formatDate(dateStr: string) {
  return new Intl.DateTimeFormat('en-US', { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(dateStr));
}

export default function OrderDetailPage({ params }: { params: { id: string } }) {
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetch = async () => {
      setLoading(true);
      try {
        const data = await ordersApi.getById(params.id);
        setOrder(data);
      } catch (err) {
        setError(getApiError(err));
      } finally {
        setLoading(false);
      }
    };
    fetch();
  }, [params.id]);

  return (
    <div className="fade-in-up">
      {/* Back button */}
      <Link
        href="/orders"
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '6px',
          color: '#94a3b8',
          fontSize: '0.875rem',
          marginBottom: '24px',
          transition: 'color 200ms ease',
          textDecoration: 'none',
        }}
        onMouseEnter={(e) => (e.currentTarget.style.color = '#f8fafc')}
        onMouseLeave={(e) => (e.currentTarget.style.color = '#94a3b8')}
      >
        <ArrowLeft size={16} /> Back to Orders
      </Link>

      {/* Loading */}
      {loading && <OrderDetailSkeleton />}

      {/* Error */}
      {!loading && error && (
        <div style={{ textAlign: 'center', padding: '60px 24px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px' }}>
          <div style={{
            width: '64px',
            height: '64px',
            borderRadius: '50%',
            background: 'rgba(239, 68, 68, 0.1)',
            border: '1px solid rgba(239, 68, 68, 0.2)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}>
            <AlertCircle size={28} color="#ef4444" />
          </div>
          <div>
            <h3 style={{ color: '#f87171', fontWeight: 600, marginBottom: '8px' }}>Order Not Found</h3>
            <p style={{ color: '#64748b', fontSize: '0.875rem' }}>{error}</p>
          </div>
          <Link href="/orders" className="btn-secondary">Back to Orders</Link>
        </div>
      )}

      {/* Order detail */}
      {!loading && order && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          {/* Header */}
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                <div style={{
                  width: '44px',
                  height: '44px',
                  borderRadius: '12px',
                  background: 'linear-gradient(135deg, rgba(124,58,237,0.25), rgba(37,99,235,0.25))',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}>
                  <Package size={22} color="#8b5cf6" />
                </div>
                <div>
                  <h1 style={{ fontSize: '1.6rem', fontWeight: 800, color: '#f8fafc', letterSpacing: '-0.02em' }}>
                    Order <span className="gradient-text">#{order.orderNumber}</span>
                  </h1>
                  <p style={{ color: '#64748b', fontSize: '0.8rem', marginTop: '2px' }}>
                    {formatDate(order.createdAt)}
                  </p>
                </div>
              </div>
            </div>
            <StatusBadge status={order.status} />
          </div>

          {/* Summary card */}
          <div className="glass-card" style={{ padding: '24px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '20px' }}>
            {[
              { label: 'Status', value: <StatusBadge status={order.status} /> },
              { label: 'Total', value: <span style={{ fontWeight: 700, fontSize: '1.1rem', color: '#f8fafc' }}>{formatCurrency(order.totalAmount, order.currency)}</span> },
              { label: 'Order Date', value: <span style={{ fontSize: '0.875rem' }}>{new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(order.createdAt))}</span> },
              { label: 'Order ID', value: <span style={{ fontFamily: 'monospace', fontSize: '0.78rem', color: '#94a3b8' }}>{order.id}</span> },
            ].map((item) => (
              <div key={item.label} style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <span style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                  {item.label}
                </span>
                <span style={{ color: '#94a3b8' }}>{item.value}</span>
              </div>
            ))}
          </div>

          {/* Line items */}
          {order.lineItems && order.lineItems.length > 0 && (
            <div className="glass-card" style={{ padding: '0', overflow: 'hidden' }}>
              <div style={{ padding: '20px 24px', borderBottom: '1px solid rgba(255,255,255,0.07)' }}>
                <h2 style={{ fontSize: '1rem', fontWeight: 700, color: '#f8fafc' }}>Order Items</h2>
              </div>

              <div style={{ overflowX: 'auto' }}>
                <table className="data-table" style={{ minWidth: '500px' }}>
                  <thead>
                    <tr>
                      <th>Product</th>
                      <th style={{ textAlign: 'center' }}>Qty</th>
                      <th style={{ textAlign: 'right' }}>Unit Price</th>
                      <th style={{ textAlign: 'right' }}>Line Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {order.lineItems.map((item) => (
                      <tr key={item.id}>
                        <td style={{ fontWeight: 500 }}>{item.productName}</td>
                        <td style={{ textAlign: 'center', color: '#94a3b8' }}>{item.quantity}</td>
                        <td style={{ textAlign: 'right', color: '#94a3b8' }}>{formatCurrency(item.unitPrice, order.currency)}</td>
                        <td style={{ textAlign: 'right', fontWeight: 600 }}>{formatCurrency(item.lineTotal, order.currency)}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr>
                      <td colSpan={3} style={{ textAlign: 'right', fontWeight: 700, color: '#94a3b8', fontSize: '0.875rem', padding: '16px 16px', borderTop: '1px solid rgba(255,255,255,0.1)', borderBottom: 'none' }}>
                        Total
                      </td>
                      <td style={{ textAlign: 'right', fontWeight: 800, color: '#f8fafc', fontSize: '1.05rem', padding: '16px 16px', borderTop: '1px solid rgba(255,255,255,0.1)', borderBottom: 'none' }}>
                        {formatCurrency(order.totalAmount, order.currency)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          )}

          {/* Need help */}
          <div className="glass-card" style={{ padding: '20px 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px', flexWrap: 'wrap' }}>
            <div>
              <p style={{ fontWeight: 600, color: '#f8fafc', marginBottom: '4px' }}>Need Help With This Order?</p>
              <p style={{ color: '#64748b', fontSize: '0.8rem' }}>Our support team is ready to assist you.</p>
            </div>
            <Link href="/support/case" className="btn-secondary" style={{ padding: '10px 20px', fontSize: '0.875rem', flexShrink: 0 }}>
              Contact Support
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
