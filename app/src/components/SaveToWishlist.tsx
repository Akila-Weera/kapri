import { useState, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import type { Product } from '../types';
import { useWishlist } from '../contexts/WishlistContext';
import { IconHeart, IconPlus, IconCheck } from './Icons';
import { sfx } from '../utils/sfx';

interface SaveToWishlistProps {
  product: Product;
  onToast?: (msg: string, type?: 'success' | 'error') => void;
}

const POP_WIDTH = 232;

export function SaveToWishlist({ product, onToast }: SaveToWishlistProps) {
  const { wishlists, createWishlist, addToWishlist, removeFromWishlist, wishlistIdsFor, isProductSaved } = useWishlist();
  const [open, setOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [coords, setCoords] = useState({ top: 0, left: 0 });
  const btnRef = useRef<HTMLButtonElement>(null);
  const popRef = useRef<HTMLDivElement>(null);

  const saved = isProductSaved(product.id);
  const savedIds = new Set(wishlistIdsFor(product.id));

  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    if (!open) return;
    function onDown(e: MouseEvent) {
      const t = e.target as Node;
      if (btnRef.current?.contains(t) || popRef.current?.contains(t)) return;
      close();
    }
    document.addEventListener('mousedown', onDown);
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    return () => {
      document.removeEventListener('mousedown', onDown);
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
    };
  }, [open, close]);

  function openPop(e: React.MouseEvent) {
    e.stopPropagation();
    const r = btnRef.current?.getBoundingClientRect();
    if (r) {
      const left = Math.max(8, Math.min(r.right - POP_WIDTH, window.innerWidth - POP_WIDTH - 8));
      setCoords({ top: r.bottom + 6, left });
    }
    setOpen((o) => !o);
  }

  const item = {
    product_id: product.id,
    name: product.name,
    price: product.price.amount,
    currency: product.price.currency,
    image_url: product.image_url || product.images?.[0] || undefined,
    in_stock: product.in_stock,
  };

  function toggle(wishlistId: string, wishlistName: string) {
    if (savedIds.has(wishlistId)) {
      removeFromWishlist(wishlistId, product.id);
    } else {
      addToWishlist(wishlistId, item);
      sfx.pop();
      onToast?.(`Saved to "${wishlistName}"`, 'success');
    }
  }

  function handleCreate() {
    const name = newName.trim();
    if (!name) return;
    const list = createWishlist(name);
    addToWishlist(list.id, item);
    setNewName('');
    sfx.cute();
    onToast?.(`Saved to "${name}"`, 'success');
    close();
  }

  return (
    <>
      <button
        ref={btnRef}
        className={`save-wishlist-btn ${saved ? 'saved' : ''}`}
        onClick={openPop}
        aria-label="Save to wishlist"
        title="Save to wishlist"
      >
        <IconHeart size={16} filled={saved} />
      </button>

      {open && createPortal(
        <div
          ref={popRef}
          className="save-wishlist-pop"
          style={{ top: coords.top, left: coords.left, width: POP_WIDTH }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="swp-title">Save to wishlist</div>
          <div className="swp-list">
            {wishlists.length === 0 && <div className="swp-empty">No wishlists yet. Create your first below.</div>}
            {wishlists.map((w) => (
              <button key={w.id} className={`swp-item ${savedIds.has(w.id) ? 'active' : ''}`} onClick={() => toggle(w.id, w.name)}>
                <span className="swp-check">{savedIds.has(w.id) && <IconCheck size={13} />}</span>
                <span className="swp-name">{w.name}</span>
                <span className="swp-count">{w.items.length}</span>
              </button>
            ))}
          </div>
          <div className="swp-create">
            <input
              className="form-input"
              placeholder="New wishlist…"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleCreate(); } }}
              maxLength={40}
            />
            <button className="swp-create-btn" onClick={handleCreate} disabled={!newName.trim()} aria-label="Create wishlist">
              <IconPlus size={15} />
            </button>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
