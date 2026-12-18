import { useState } from 'react';
import { useWishlist } from '../contexts/WishlistContext';
import { useCart } from '../contexts/CartContext';
import { IconClose, IconHeart, IconPlus, IconTrash } from './Icons';
import { sfx } from '../utils/sfx';

interface WishlistDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onToast?: (msg: string, type?: 'success' | 'error') => void;
}

function formatPrice(amount: number, currency: string): string {
  if (!amount) return 'Price unavailable';
  return new Intl.NumberFormat('en-LK', { style: 'currency', currency, maximumFractionDigits: 0 }).format(amount);
}

export function WishlistDrawer({ isOpen, onClose, onToast }: WishlistDrawerProps) {
  const { wishlists, createWishlist, deleteWishlist, removeFromWishlist } = useWishlist();
  const { addItem } = useCart();
  const [newName, setNewName] = useState('');

  if (!isOpen) return null;

  function handleCreate() {
    const name = newName.trim();
    if (!name) return;
    createWishlist(name);
    setNewName('');
    sfx.pop();
  }

  function addAllToCart(wishlistId: string) {
    const list = wishlists.find((w) => w.id === wishlistId);
    if (!list) return;
    const inStock = list.items.filter((i) => i.in_stock !== false);
    inStock.forEach((i) =>
      addItem({
        product_id: i.product_id,
        name: i.name,
        price: i.price,
        currency: i.currency,
        image_url: i.image_url,
        quantity: 1,
      }),
    );
    if (inStock.length > 0) {
      sfx.cute();
      onToast?.(`Added ${inStock.length} item${inStock.length > 1 ? 's' : ''} to cart`, 'success');
    } else {
      onToast?.('Nothing in stock to add', 'error');
    }
  }

  return (
    <>
      <div className="drawer-overlay" onClick={onClose} />
      <div className="wishlist-drawer" role="dialog" aria-modal="true" aria-label="Wishlists">
        <div className="cart-drawer-header">
          <h2 className="cart-drawer-title">
            <IconHeart size={17} /> My Wishlists
          </h2>
          <button className="modal-close-btn" onClick={onClose} aria-label="Close wishlists"><IconClose /></button>
        </div>

        <div className="wishlist-create-row">
          <input
            className="form-input"
            placeholder="Create a new wishlist…"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleCreate(); } }}
            maxLength={40}
          />
          <button className="wishlist-create-btn" onClick={handleCreate} disabled={!newName.trim()} aria-label="Create wishlist">
            <IconPlus size={16} /> New
          </button>
        </div>

        <div className="wishlist-drawer-body">
          {wishlists.length === 0 ? (
            <div className="wishlist-empty">
              <IconHeart size={40} />
              <p>No wishlists yet.</p>
              <span>Create one above, or tap the heart on any product to save it here.</span>
            </div>
          ) : (
            wishlists.map((w) => (
              <div key={w.id} className="wishlist-group">
                <div className="wishlist-group-head">
                  <div className="wishlist-group-title">
                    {w.name}
                    <span className="wishlist-group-count">{w.items.length}</span>
                  </div>
                  <button
                    className="wishlist-group-del"
                    onClick={() => deleteWishlist(w.id)}
                    aria-label={`Delete ${w.name}`}
                    title="Delete wishlist"
                  >
                    <IconTrash size={15} />
                  </button>
                </div>

                {w.items.length === 0 ? (
                  <div className="wishlist-group-empty">Empty for now. Save products here from the chat.</div>
                ) : (
                  <>
                    <div className="wishlist-items">
                      {w.items.map((i) => (
                        <div key={i.product_id} className="wishlist-item">
                          {i.image_url ? (
                            <img className="wishlist-item-img" src={i.image_url} alt={i.name} loading="lazy"
                              onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} />
                          ) : (
                            <div className="wishlist-item-img wishlist-item-img-ph">🛍️</div>
                          )}
                          <div className="wishlist-item-body">
                            <div className="wishlist-item-name" title={i.name}>{i.name}</div>
                            <div className="wishlist-item-price">{formatPrice(i.price, i.currency)}</div>
                          </div>
                          <button
                            className="wishlist-item-del"
                            onClick={() => removeFromWishlist(w.id, i.product_id)}
                            aria-label={`Remove ${i.name}`}
                            title="Remove"
                          >
                            <IconClose size={14} />
                          </button>
                        </div>
                      ))}
                    </div>
                    <button className="wishlist-addall-btn" onClick={() => addAllToCart(w.id)}>
                      Add all to cart
                    </button>
                  </>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </>
  );
}
