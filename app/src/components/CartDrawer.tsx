import { isDemo } from '../services/api';
import React from 'react';
import { sfx } from '../utils/sfx';
import { IconCart, IconClose, IconCreditCard, IconClock, IconCheck, IconHourglass, IconShoppingBag, IconArrowRight, IconTrash } from './Icons';
import { useCart } from '../contexts/CartContext';
import { CheckoutForm } from './CheckoutForm';
import type { OrderConfirmation } from '../types';

function formatPrice(amount: number, currency: string): string {
  return new Intl.NumberFormat('en-LK', { style: 'currency', currency, maximumFractionDigits: 0 }).format(amount);
}

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onToast?: (msg: string, type?: 'success' | 'error') => void;
  startAtCheckout?: boolean;
}

export function CartDrawer({ isOpen, onClose, onToast, startAtCheckout }: CartDrawerProps) {
  const { items, itemCount, subtotal, currency, removeItem, updateQuantity } = useCart();
  const [showCheckout, setShowCheckout] = React.useState(false);

  // Jump straight to checkout when triggered from chat
  React.useEffect(() => {
    if (!isOpen) { setShowCheckout(false); setOrderConfirmation(null); setPayClicked(false); }
    if (isOpen && startAtCheckout && items.length > 0) setShowCheckout(true);
  }, [isOpen, startAtCheckout, items.length]);
  const [orderConfirmation, setOrderConfirmation] = React.useState<OrderConfirmation | null>(null);
  const [payClicked, setPayClicked] = React.useState(false);

  if (!isOpen) return null;

  function handleOrderComplete(confirmation: OrderConfirmation) {
    setOrderConfirmation(confirmation);
    setShowCheckout(false);
    sfx.cute();
    if (isDemo) return;
    // Save to reorder history
    try {
      const existing = JSON.parse(localStorage.getItem('kapri-orders') || '[]');
      const entry = {
        ref: confirmation.order_ref,
        date: new Date().toISOString(),
        items: items.map((i) => ({ name: i.name, image_url: i.image_url, product_id: i.product_id })),
        total: confirmation.summary.grand_total,
        currency: confirmation.summary.currency,
      };
      localStorage.setItem('kapri-orders', JSON.stringify([entry, ...existing].slice(0, 3)));
    } catch { /* ignore */ }
  }

  return (
    <>
      <div className="drawer-overlay" onClick={onClose} />
      <div className="cart-drawer" role="dialog" aria-modal="true" aria-label="Shopping Cart">
        {/* Header */}
        <div className="cart-drawer-header">
          <h2 className="cart-drawer-title">
            <IconCart size={17} /> My Cart {itemCount > 0 && <span style={{ fontWeight: 800 }}>({itemCount})</span>}
          </h2>
          <button className="modal-close-btn" onClick={onClose} aria-label="Close cart"><IconClose /></button>
        </div>

        {/* Order Success State */}
        {orderConfirmation ? (
          <div className="order-success">
            {isDemo ? (
              <>
                <div className="order-success-icon"><IconCheck /></div>
                <h3>Demo checkout complete</h3>
                <p>Sample total including delivery</p>
                <strong>{formatPrice(orderConfirmation.summary.grand_total, orderConfirmation.summary.currency)}</strong>
                <p>This was a simulation. No order or payment was sent.</p>
                <button className="btn-primary" onClick={() => { setOrderConfirmation(null); onClose(); }}>Done</button>
              </>
            ) : payClicked ? (
              <>
                <div className="order-success-icon" style={{ background: 'hsla(145, 65%, 40%, 0.15)', color: 'var(--color-success)' }}><IconHourglass /></div>
                <div>
                  <h3 style={{ fontFamily: 'var(--font-display)', fontSize: '22px', marginBottom: 8 }}>Payment in progress</h3>
                  <p style={{ color: 'var(--color-text-secondary)', fontSize: 14, lineHeight: 1.6 }}>
                    Complete payment on the Kapruka page that just opened. Once paid, you'll get a confirmation email at the address you provided.
                  </p>
                </div>
                <div className="order-ref">{orderConfirmation.order_ref}</div>
                <div className="order-next-steps">
                  <div className="order-next-step"><span>1</span> Pay on Kapruka's secure page</div>
                  <div className="order-next-step"><span>2</span> Confirmation email sent instantly</div>
                  <div className="order-next-step"><span>3</span> Delivery on your chosen date</div>
                </div>
                <a
                  href={orderConfirmation.checkout_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-secondary"
                  style={{ width: '100%', textAlign: 'center', textDecoration: 'none', display: 'block' }}
                >
                  Open payment page again
                </a>
                <button className="btn-ghost" onClick={() => { setOrderConfirmation(null); setPayClicked(false); onClose(); }}>
                  Done
                </button>
              </>
            ) : (
              <>
                <div className="order-success-icon"><IconCheck /></div>
                <div>
                  <h3 style={{ fontFamily: 'var(--font-display)', fontSize: '22px', marginBottom: 8 }}>Order Created!</h3>
                  <p style={{ color: 'var(--color-text-secondary)', fontSize: 14 }}>Pay now to confirm your delivery.</p>
                </div>
                <div className="order-ref">{orderConfirmation.order_ref}</div>
                <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, color: 'var(--color-text-secondary)' }}>
                    <span>Items Total</span>
                    <span>{formatPrice(orderConfirmation.summary.items_total, orderConfirmation.summary.currency)}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, color: 'var(--color-text-secondary)' }}>
                    <span>Delivery Fee</span>
                    <span>{formatPrice(orderConfirmation.summary.delivery_fee, orderConfirmation.summary.currency)}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: 'var(--font-display)', fontSize: 20, fontWeight: 800, color: 'var(--color-brand-primary)', borderTop: 'var(--border-subtle)', paddingTop: 8, marginTop: 4 }}>
                    <span>Grand Total</span>
                    <span>{formatPrice(orderConfirmation.summary.grand_total, orderConfirmation.summary.currency)}</span>
                  </div>
                </div>
                <a
                  href={orderConfirmation.checkout_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="pay-now-btn"
                  id="pay-now-btn"
                  onClick={() => setPayClicked(true)}
                >
                  <IconCreditCard size={17} /> Pay Now
                </a>
                <p className="order-expires"><IconClock size={13} /> Link expires in 60 minutes</p>
                <p style={{ fontSize: 12, color: 'var(--color-text-muted)', textAlign: 'center' }}>
                  After payment, you'll receive a confirmation email.
                </p>
                <button className="btn-ghost" onClick={() => { setOrderConfirmation(null); onClose(); }}>
                  Close
                </button>
              </>
            )}
          </div>
        ) : (
          <>
            {/* Cart Items */}
            <div className="cart-drawer-body">
              {items.length === 0 ? (
                <div className="cart-empty">
                  <div className="cart-empty-icon"><IconShoppingBag size={32} /></div>
                  <p style={{ fontWeight: 600 }}>Your cart is empty</p>
                  <p style={{ fontSize: 14 }}>Start shopping to add items here.</p>
                </div>
              ) : (
                items.map((item) => (
                  <div key={item.product_id} className="cart-item">
                    {item.image_url ? (
                      <img
                        className="cart-item-img"
                        src={item.image_url}
                        alt={item.name}
                        onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                      />
                    ) : (
                      <div className="cart-item-img" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 24, background: 'var(--color-bg-elevated)' }}>🛍️</div>
                    )}

                    <div className="cart-item-details">
                      <div className="cart-item-name" title={item.name}>{item.name}</div>
                      <div className="cart-item-price">{formatPrice(item.price * item.quantity, item.currency)}</div>
                      {item.icing_text && <div className="cart-item-icing">Icing: "{item.icing_text}"</div>}

                      <div className="cart-item-qty">
                        <button className="qty-btn" onClick={() => { sfx.pop(); updateQuantity(item.product_id, item.quantity - 1); }} aria-label="Decrease">−</button>
                        <span className="qty-value">{item.quantity}</span>
                        <button className="qty-btn" onClick={() => { sfx.pop(); updateQuantity(item.product_id, item.quantity + 1); }} aria-label="Increase">+</button>
                      </div>
                    </div>

                    <button
                      className="cart-item-remove"
                      onClick={() => { sfx.pop(); removeItem(item.product_id); }}
                      aria-label={`Remove ${item.name}`}
                    >
                      <IconTrash size={15} />
                    </button>
                  </div>
                ))
              )}
            </div>

            {/* Footer */}
            {items.length > 0 && (
              <div className="cart-drawer-footer">
                <div className="cart-subtotal">
                  <span className="cart-subtotal-label">Subtotal</span>
                  <span className="cart-subtotal-value">{formatPrice(subtotal, currency)}</span>
                </div>
                <button
                  id="checkout-btn"
                  className="btn-primary"
                  onClick={() => setShowCheckout(true)}
                >
                  Proceed to Delivery <IconArrowRight size={15} />
                </button>
                <p style={{ fontSize: 12, color: 'var(--color-text-muted)', textAlign: 'center' }}>
                  Delivery fee calculated at checkout
                </p>
              </div>
            )}
          </>
        )}
      </div>

      {/* Checkout Form */}
      {showCheckout && (
        <CheckoutForm
          onClose={() => setShowCheckout(false)}
          onOrderComplete={handleOrderComplete}
          onToast={onToast}
        />
      )}
    </>
  );
}
