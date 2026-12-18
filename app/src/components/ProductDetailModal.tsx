import { useState } from 'react';
import type { Product } from '../types';
import { useCart } from '../contexts/CartContext';

function formatPrice(amount: number, currency: string): string {
  if (!amount) return '—';
  return new Intl.NumberFormat('en-LK', { style: 'currency', currency, maximumFractionDigits: 0 }).format(amount);
}

function isCake(productId: string): boolean {
  return /^cake/i.test(productId);
}

interface ProductDetailModalProps {
  product: Product;
  onClose: () => void;
  onToast?: (msg: string, type?: 'success' | 'error') => void;
}

export function ProductDetailModal({ product, onClose, onToast }: ProductDetailModalProps) {
  const [icingText, setIcingText] = useState('');
  const [qty, setQty] = useState(1);
  const { addItem } = useCart();
  const showCake = isCake(product.id);

  function handleAddToCart() {
    if (!product.in_stock) return;
    addItem({
      product_id: product.id,
      name: product.name,
      price: product.price.amount,
      currency: product.price.currency,
      image_url: product.image_url || product.images?.[0],
      quantity: qty,
      icing_text: showCake && icingText ? icingText : undefined,
    });
    onToast?.('Added to cart! 🛒', 'success');
    onClose();
  }

  const images = product.images?.length ? product.images : product.image_url ? [product.image_url] : [];
  const [activeImg, setActiveImg] = useState(0);

  return (
    <div className="modal-overlay" onClick={onClose} role="dialog" aria-modal="true" aria-label={product.name}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="modal-header">
          <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '18px', fontWeight: 700 }}>Product Details</h2>
          <button className="modal-close-btn" onClick={onClose} aria-label="Close modal">✕</button>
        </div>

        {/* Body */}
        <div className="modal-body">
          {/* Images */}
          {images.length > 0 && (
            <div>
              <img
                className="modal-img"
                src={images[activeImg]}
                alt={product.name}
                onError={(e) => { (e.target as HTMLImageElement).src = ''; }}
              />
              {images.length > 1 && (
                <div style={{ display: 'flex', gap: '8px', marginTop: '8px', overflowX: 'auto' }}>
                  {images.map((img, i) => (
                    <img
                      key={i}
                      src={img}
                      alt={`View ${i + 1}`}
                      style={{
                        width: 56, height: 56, objectFit: 'cover', borderRadius: 8,
                        cursor: 'pointer', opacity: activeImg === i ? 1 : 0.5,
                        border: activeImg === i ? '2px solid var(--color-brand-primary)' : '2px solid transparent',
                        transition: 'all 0.15s ease',
                        flexShrink: 0,
                      }}
                      onClick={() => setActiveImg(i)}
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          {images.length === 0 && (
            <div className="product-card-img-placeholder" style={{ borderRadius: 12 }}>🛍️</div>
          )}

          {/* Details */}
          <div>
            <h3 style={{ fontFamily: 'var(--font-display)', fontSize: '22px', fontWeight: 700, marginBottom: '8px' }}>
              {product.name}
            </h3>
            <div className="modal-price">
              {formatPrice(product.price.amount, product.price.currency)}
            </div>
            {product.compare_at_price && product.compare_at_price.amount > product.price.amount && (
              <span style={{ textDecoration: 'line-through', color: 'var(--color-text-muted)', marginLeft: 8, fontSize: 14 }}>
                {formatPrice(product.compare_at_price.amount, product.compare_at_price.currency)}
              </span>
            )}
          </div>

          {product.description && (
            <p className="modal-description">{product.description}</p>
          )}
          {!product.description && product.summary && (
            <p className="modal-description">{product.summary}</p>
          )}

          {/* Cake icing text input */}
          {showCake && product.in_stock && (
            <div className="form-group">
              <label className="form-label">🎂 Cake Icing Text (optional)</label>
              <input
                id="icing-text-input"
                className="icing-input"
                type="text"
                placeholder='e.g. "Happy Birthday Nimasha!"'
                maxLength={120}
                value={icingText}
                onChange={(e) => setIcingText(e.target.value)}
              />
            </div>
          )}

          {/* Quantity + Add */}
          {product.in_stock && (
            <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
              <div className="cart-item-qty">
                <button className="qty-btn" onClick={() => setQty(Math.max(1, qty - 1))} aria-label="Decrease quantity">−</button>
                <span className="qty-value">{qty}</span>
                <button className="qty-btn" onClick={() => setQty(Math.min(99, qty + 1))} aria-label="Increase quantity">+</button>
              </div>
              <button className="btn-primary" style={{ flex: 1 }} onClick={handleAddToCart} id="modal-add-to-cart-btn">
                Add {qty > 1 ? `${qty}×` : ''} to Cart
              </button>
            </div>
          )}

          {!product.in_stock && (
            <div style={{ textAlign: 'center', padding: '12px', background: 'var(--color-bg-elevated)', borderRadius: 12, color: 'var(--color-text-muted)' }}>
              This item is currently out of stock.
            </div>
          )}

          {product.url?.startsWith('https://') && (
            <a href={product.url} target="_blank" rel="noopener noreferrer" className="btn-ghost" style={{ textAlign: 'center', display: 'block' }}>
              View on Kapruka.com ↗
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
