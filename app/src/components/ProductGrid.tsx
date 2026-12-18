import { createPortal } from 'react-dom';
import { useState } from 'react';
import type { Product } from '../types';
import { ProductDetailModal } from './ProductDetailModal';
import { SaveToWishlist } from './SaveToWishlist';
import { useCart } from '../contexts/CartContext';
import { sfx } from '../utils/sfx';

function formatPrice(amount: number, currency: string): string {
  if (!amount) return 'Price unavailable';
  return new Intl.NumberFormat('en-LK', { style: 'currency', currency, maximumFractionDigits: 0 }).format(amount);
}

function StockBadge({ level, inStock }: { level: string; inStock: boolean }) {
  if (!inStock) {
    return (
      <div className="product-card-stock">
        <span className="stock-dot out" />
        <span style={{ color: 'var(--color-text-muted)' }}>Out of Stock</span>
      </div>
    );
  }
  const cls = level === 'low' ? 'low' : level === 'medium' ? 'medium' : 'high';
  const label = level === 'low' ? 'Low Stock' : level === 'medium' ? 'In Stock' : 'Available';
  return (
    <div className="product-card-stock">
      <span className={`stock-dot ${cls}`} />
      <span style={{ color: cls === 'low' ? 'var(--color-warning)' : 'var(--color-text-muted)' }}>{label}</span>
    </div>
  );
}

interface ProductGridProps {
  products: Product[];
  onToast?: (msg: string, type?: 'success' | 'error') => void;
}

const PAGE_SIZE = 4;

export function ProductGrid({ products, onToast }: ProductGridProps) {
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [visible, setVisible] = useState(PAGE_SIZE);
  const { addItem } = useCart();

  if (!products || products.length === 0) return null;

  const shown = products.slice(0, visible);
  const remaining = products.length - visible;

  function handleAddToCart(product: Product) {
    if (!product.in_stock) return;
    addItem({
      product_id: product.id,
      name: product.name,
      price: product.price.amount,
      currency: product.price.currency,
      image_url: product.image_url || product.images?.[0],
      quantity: 1,
    });
    sfx.pop();
    onToast?.(`${product.name.slice(0, 24)}… added to cart`, 'success');
  }

  return (
    <>
      <div className="product-grid">
        {shown.map((product) => (
          <div
            key={product.id}
            className="product-card"
            id={`product-${product.id}`}
            role="article"
            aria-label={product.name}
          >
            <SaveToWishlist product={product} onToast={onToast} />

            {/* Image */}
            {product.image_url || product.images?.[0] ? (
              <div className="product-card-img-wrap">
                <img
                  className="product-card-img"
                  src={product.image_url || product.images?.[0]}
                  alt={product.name}
                  loading="lazy"
                  onError={(e) => {
                    const wrap = (e.target as HTMLImageElement).parentElement;
                    if (wrap) wrap.innerHTML = '<div class="product-card-img-placeholder">🛍️</div>';
                  }}
                />
              </div>
            ) : (
              <div className="product-card-img-placeholder">🛍️</div>
            )}

            {/* Body */}
            <div className="product-card-body">
              <div className="product-card-name" title={product.name}>
                {product.name}
              </div>
              <div className="product-card-price">
                {formatPrice(product.price.amount, product.price.currency)}
              </div>
              <StockBadge level={product.stock_level} inStock={product.in_stock} />

              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginTop: 'auto' }}>
                <button
                  className="product-card-add-btn"
                  onClick={() => handleAddToCart(product)}
                  disabled={!product.in_stock}
                  aria-label={`Add ${product.name} to cart`}
                >
                  {product.in_stock ? 'Add to Cart' : 'Out of Stock'}
                </button>
                <button
                  className="btn-ghost"
                  style={{ fontSize: '12px', padding: '5px 8px' }}
                  onClick={() => setSelectedProduct(product)}
                  aria-label={`View details for ${product.name}`}
                >
                  View Details
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {remaining > 0 && (
        <button
          className="show-more-btn"
          onClick={() => setVisible((v) => v + PAGE_SIZE)}
        >
          Show me more
          <span className="show-more-count">+{remaining}</span>
        </button>
      )}

      {selectedProduct && createPortal(
        <ProductDetailModal
          product={selectedProduct}
          onClose={() => setSelectedProduct(null)}
          onToast={onToast}
        />, document.body
      )}
    </>
  );
}
