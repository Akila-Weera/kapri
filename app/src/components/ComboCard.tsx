import type { Product } from '../types';
import { useCart } from '../contexts/CartContext';
import { sfx } from '../utils/sfx';

function formatPrice(amount: number, currency: string): string {
  return new Intl.NumberFormat('en-LK', { style: 'currency', currency, maximumFractionDigits: 0 }).format(amount);
}

interface ComboCardProps {
  products: Product[];
  onToast?: (msg: string, type?: 'success' | 'error') => void;
}

export function ComboCard({ products, onToast }: ComboCardProps) {
  const { addItem } = useCart();

  if (products.length < 2) return null;

  const currency = products[0].price.currency;
  const total = products.reduce((sum, p) => sum + (p.price.amount || 0), 0);
  const allInStock = products.every((p) => p.in_stock);

  function addBoth() {
    if (!allInStock) return;
    products.forEach((p) =>
      addItem({
        product_id: p.id,
        name: p.name,
        price: p.price.amount,
        currency: p.price.currency,
        image_url: p.image_url || p.images?.[0],
        quantity: 1,
      }),
    );
    sfx.cute();
    onToast?.(`Combo added! ${products.length} items in your cart`, 'success');
  }

  return (
    <div className="combo-card">
      <div className="combo-card-header">
        <span className="combo-badge">Perfect Combo</span>
        <span className="combo-save-hint">Goes great together</span>
      </div>

      <div className="combo-card-items">
        {products.map((product, i) => (
          <div key={product.id} className="combo-item-wrap">
            <div className="combo-item">
              {product.image_url || product.images?.[0] ? (
                <img
                  className="combo-item-img"
                  src={product.image_url || product.images?.[0]}
                  alt={product.name}
                  loading="lazy"
                  onError={(e) => {
                    const wrap = (e.target as HTMLImageElement).parentElement;
                    if (wrap) wrap.innerHTML = '<div class="combo-item-img-ph">🛍️</div>';
                  }}
                />
              ) : (
                <div className="combo-item-img-ph">🛍️</div>
              )}
              <div className="combo-item-name" title={product.name}>{product.name}</div>
              <div className="combo-item-price">{formatPrice(product.price.amount, product.price.currency)}</div>
            </div>
            {i < products.length - 1 && <div className="combo-plus">+</div>}
          </div>
        ))}
      </div>

      <div className="combo-card-footer">
        <div className="combo-total">
          <span className="combo-total-label">Combo total</span>
          <span className="combo-total-value">{formatPrice(total, currency)}</span>
        </div>
        <button className="combo-add-btn" onClick={addBoth} disabled={!allInStock}>
          {allInStock ? `Add All ${products.length}` : 'Out of Stock'}
        </button>
      </div>
    </div>
  );
}
