import React, { useState, useEffect } from 'react';
import { trackOrder } from '../services/api';
import type { TrackingStatus } from '../types';

function formatAmount(amount: TrackingStatus['amount']): string {
  if (!amount) return '';
  if (typeof amount === 'string') return `LKR ${Number(amount).toLocaleString()}`;
  const val = Number(amount.value);
  return `${amount.currency} ${val.toLocaleString()}`;
}

interface OrderTrackerCardProps {
  initialOrderNumber?: string;
  onToast?: (msg: string, type?: 'success' | 'error') => void;
}

export function OrderTrackerCard({ initialOrderNumber, onToast }: OrderTrackerCardProps) {
  const [orderNumber, setOrderNumber] = useState(initialOrderNumber || '');
  const [tracking, setTracking] = useState<TrackingStatus | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (initialOrderNumber) handleTrack();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleTrack(e?: React.FormEvent) {
    e?.preventDefault();
    if (!orderNumber.trim()) return;
    setIsLoading(true);
    setError('');
    setTracking(null);
    try {
      const result = await trackOrder(orderNumber.trim());
      setTracking(result);
    } catch (err) {
      const msg = (err as Error).message;
      setError(msg || 'Order not found');
      onToast?.(msg, 'error');
    } finally {
      setIsLoading(false);
    }
  }

  const isDelivered = tracking?.status === 'delivered';

  return (
    <div className="tracker-card" id="order-tracker-card">
      <h3 className="tracker-title">Track Your Order</h3>

      <form onSubmit={handleTrack} className="tracker-form">
        <input
          id="order-number-input"
          className="form-input"
          type="text"
          placeholder="e.g. VPAY827982BA"
          value={orderNumber}
          onChange={(e) => setOrderNumber(e.target.value)}
        />
        <button type="submit" className="btn-primary tracker-btn" disabled={isLoading}>
          {isLoading ? '…' : 'Track'}
        </button>
      </form>

      {error && <div className="tracker-error">⚠ {error}</div>}

      {tracking && (
        <div className="tracker-result">

          {/* Status badge */}
          <div className={`tracker-status-badge ${isDelivered ? 'delivered' : 'in-progress'}`}>
            {isDelivered ? '✓ Delivered' : tracking.status_display}
          </div>

          {/* Summary row */}
          <div className="tracker-summary">
            <div className="tracker-summary-item">
              <span className="tracker-label">Order</span>
              <span className="tracker-value mono">{tracking.order_number}</span>
            </div>
            {tracking.delivery_date && (
              <div className="tracker-summary-item">
                <span className="tracker-label">Delivered on</span>
                <span className="tracker-value">{tracking.delivery_date}</span>
              </div>
            )}
            {tracking.amount && (
              <div className="tracker-summary-item">
                <span className="tracker-label">Amount</span>
                <span className="tracker-value">{formatAmount(tracking.amount)}</span>
              </div>
            )}
            {tracking.recipient?.city && (
              <div className="tracker-summary-item">
                <span className="tracker-label">Delivered to</span>
                <span className="tracker-value">{tracking.recipient.city}</span>
              </div>
            )}
          </div>

          {/* Recipient */}
          {tracking.recipient?.name && (
            <div className="tracker-recipient">
              <span className="tracker-label">Recipient</span>
              <span className="tracker-recipient-name">{tracking.recipient.name}</span>
              {tracking.recipient.address && (
                <span className="tracker-recipient-addr">{tracking.recipient.address}</span>
              )}
            </div>
          )}

          {/* Greeting message */}
          {tracking.greeting_message && tracking.greeting_message.trim() && (
            <div className="tracker-greeting">
              <span className="tracker-label">Gift message</span>
              <p className="tracker-greeting-text">"{tracking.greeting_message.trim()}"</p>
            </div>
          )}

          {/* Comments */}
          {tracking.comments && tracking.comments !== 'null' && (
            <div className="tracker-comments">{tracking.comments}</div>
          )}

          {/* Progress timeline */}
          {tracking.progress && tracking.progress.length > 0 && (
            <div className="tracker-progress">
              <span className="tracker-label" style={{ marginBottom: 10, display: 'block' }}>Delivery timeline</span>
              {tracking.progress.map((step, i) => {
                const isLast = i === tracking.progress.length - 1;
                return (
                  <div key={i} className="tracker-step">
                    <div className="tracker-step-line">
                      <div className={`tracker-dot ${isDelivered || !isLast ? 'done' : 'active'}`} />
                      {!isLast && <div className="tracker-connector done" />}
                    </div>
                    <div className="tracker-step-content">
                      <div className="tracker-step-name">{step.step}</div>
                      {step.timestamp && <div className="tracker-step-time">{step.timestamp}</div>}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Media */}
          {(tracking.has_delivery_photo || tracking.has_delivery_video) && (
            <div className="tracker-media-note">
              📷 Delivery media available — check your email or Kapruka.com
            </div>
          )}

          {/* Items */}
          {tracking.items && tracking.items.length > 0 && (
            <div className="tracker-items">
              <span className="tracker-label">Items</span>
              {tracking.items.map((item, i) => (
                <div key={i} className="tracker-item-row">
                  <span>{item.name} ×{item.quantity}</span>
                  <span className="tracker-item-price">LKR {item.selling_price?.toLocaleString()}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
