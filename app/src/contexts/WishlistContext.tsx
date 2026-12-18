import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import type { Wishlist, WishlistItem } from '../types';

interface WishlistContextValue {
  wishlists: Wishlist[];
  savedCount: number;
  createWishlist: (name: string) => Wishlist;
  renameWishlist: (id: string, name: string) => void;
  deleteWishlist: (id: string) => void;
  addToWishlist: (wishlistId: string, item: Omit<WishlistItem, 'addedAt'>) => void;
  removeFromWishlist: (wishlistId: string, productId: string) => void;
  isProductSaved: (productId: string) => boolean;
  wishlistIdsFor: (productId: string) => string[];
}

const WishlistContext = createContext<WishlistContextValue | null>(null);

const STORAGE_KEY = import.meta.env.MODE + '-kapri-wishlists';

function uid(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

function loadWishlists(): Wishlist[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((w) => w && Array.isArray(w.items));
  } catch {
    return [];
  }
}

export function WishlistProvider({ children }: { children: React.ReactNode }) {
  const [wishlists, setWishlists] = useState<Wishlist[]>(() => loadWishlists());

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(wishlists)); } catch { /* ignore */ }
  }, [wishlists]);

  const createWishlist = useCallback((name: string): Wishlist => {
    const now = Date.now();
    const list: Wishlist = { id: uid(), name: name.trim() || 'Untitled', items: [], createdAt: now, updatedAt: now };
    setWishlists((prev) => [list, ...prev]);
    return list;
  }, []);

  const renameWishlist = useCallback((id: string, name: string) => {
    setWishlists((prev) => prev.map((w) => (w.id === id ? { ...w, name: name.trim() || w.name, updatedAt: Date.now() } : w)));
  }, []);

  const deleteWishlist = useCallback((id: string) => {
    setWishlists((prev) => prev.filter((w) => w.id !== id));
  }, []);

  const addToWishlist = useCallback((wishlistId: string, item: Omit<WishlistItem, 'addedAt'>) => {
    setWishlists((prev) =>
      prev.map((w) => {
        if (w.id !== wishlistId) return w;
        if (w.items.some((i) => i.product_id === item.product_id)) return w; // dedupe
        return { ...w, items: [{ ...item, addedAt: Date.now() }, ...w.items], updatedAt: Date.now() };
      }),
    );
  }, []);

  const removeFromWishlist = useCallback((wishlistId: string, productId: string) => {
    setWishlists((prev) =>
      prev.map((w) =>
        w.id === wishlistId ? { ...w, items: w.items.filter((i) => i.product_id !== productId), updatedAt: Date.now() } : w,
      ),
    );
  }, []);

  const isProductSaved = useCallback(
    (productId: string) => wishlists.some((w) => w.items.some((i) => i.product_id === productId)),
    [wishlists],
  );

  const wishlistIdsFor = useCallback(
    (productId: string) => wishlists.filter((w) => w.items.some((i) => i.product_id === productId)).map((w) => w.id),
    [wishlists],
  );

  const savedCount = wishlists.reduce((sum, w) => sum + w.items.length, 0);

  return (
    <WishlistContext.Provider
      value={{
        wishlists,
        savedCount,
        createWishlist,
        renameWishlist,
        deleteWishlist,
        addToWishlist,
        removeFromWishlist,
        isProductSaved,
        wishlistIdsFor,
      }}
    >
      {children}
    </WishlistContext.Provider>
  );
}

export function useWishlist(): WishlistContextValue {
  const ctx = useContext(WishlistContext);
  if (!ctx) throw new Error('useWishlist must be used within WishlistProvider');
  return ctx;
}
