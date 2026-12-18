import { isDemo } from './services/api';
import { useState, useEffect } from 'react';
import { CartProvider } from './contexts/CartContext';
import { ChatProvider } from './contexts/ChatContext';
import { WishlistProvider } from './contexts/WishlistContext';
import { CartDrawer } from './components/CartDrawer';
import { ChatLayout } from './components/ChatLayout';
import { ChatSidebar } from './components/ChatSidebar';
import { WishlistDrawer } from './components/WishlistDrawer';
import { useCart } from './contexts/CartContext';
import { useWishlist } from './contexts/WishlistContext';
import { IconSun, IconMoon, IconCart, IconMenu, IconHeart } from './components/Icons';

// ── Theme ─────────────────────────────────────────────────────
type Theme = 'dark' | 'light';

function getInitialTheme(): Theme {
  try {
    const saved = localStorage.getItem('kapri-theme');
    if (saved === 'light' || saved === 'dark') return saved;
  } catch { /* ignore */ }
  return 'dark';
}

function applyTheme(theme: Theme) {
  document.documentElement.setAttribute('data-theme', theme);
  try { localStorage.setItem('kapri-theme', theme); } catch { /* ignore */ }
}

// ── Toast Component ───────────────────────────────────────────
interface ToastState {
  message: string;
  type: 'success' | 'error';
  id: number;
}

let toastIdCounter = 0;

function Toast({ toast, onDone }: { toast: ToastState; onDone: () => void }) {
  useEffect(() => {
    const timer = setTimeout(onDone, 3000);
    return () => clearTimeout(timer);
  }, [onDone]);

  return (
    <div className={`toast ${toast.type}`} role="alert" aria-live="assertive">
      {toast.type === 'success' ? '✓ ' : '⚠ '}{toast.message}
    </div>
  );
}

// ── App Inner (accesses contexts) ─────────────────────────────
function AppInner({ theme, onToggleTheme }: { theme: Theme; onToggleTheme: () => void }) {
  const { itemCount } = useCart();
  const { savedCount } = useWishlist();
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutDirect, setCheckoutDirect] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [wishlistOpen, setWishlistOpen] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  function openCheckout() {
    setCheckoutDirect(true);
    setCartOpen(true);
  }
  function closeCart() {
    setCartOpen(false);
    setCheckoutDirect(false);
  }

  function showToast(message: string, type: 'success' | 'error' = 'success') {
    setToast({ message, type, id: ++toastIdCounter });
  }

  return (
    <div className="app">
      {/* Chat history sidebar */}
      <ChatSidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      {/* Header */}
      <header className="app-header">
        <div className="header-brand">
          <button
            className="sidebar-toggle-btn"
            onClick={() => setSidebarOpen(true)}
            aria-label="Open chat history"
            title="Chat history"
          >
            <IconMenu />
          </button>
          <div className="header-logo" aria-hidden="true">
            <img
              src={theme === 'light' ? './img/icon-dark.png' : './img/icon.png'}
              alt="Kapri"
              className="header-logo-img"
              onError={(e) => {
                const el = e.currentTarget;
                el.style.display = 'none';
                (el.nextElementSibling as HTMLElement | null)?.removeAttribute('hidden');
              }}
            />
            <span hidden>K</span>
          </div>
          <div>
            <div className="header-title">Kapri</div>
            <div className="header-subtitle">{isDemo ? 'Demo · Sample catalog' : 'Kapruka AI Shopping Companion'}</div>
          </div>
        </div>

        <div className="header-actions">
<button
            className="theme-toggle-btn"
            onClick={onToggleTheme}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
            title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
          >
            {theme === 'dark' ? <IconSun /> : <IconMoon />}
          </button>

          <button
            id="wishlist-toggle-btn"
            className="wishlist-btn"
            onClick={() => setWishlistOpen(true)}
            aria-label={`Open wishlists, ${savedCount} saved`}
            title="Wishlists"
          >
            <IconHeart />
            {savedCount > 0 && (
              <span className="cart-badge" aria-label={`${savedCount} saved`}>{savedCount}</span>
            )}
          </button>

          <button
            id="cart-toggle-btn"
            className="cart-btn"
            onClick={() => { setCheckoutDirect(false); setCartOpen(true); }}
            aria-label={`Open cart, ${itemCount} items`}
          >
            <IconCart /> Cart
            {itemCount > 0 && (
              <span className="cart-badge" aria-label={`${itemCount} items`}>{itemCount}</span>
            )}
          </button>
        </div>
      </header>

      {/* Chat */}
      <ChatLayout onToast={showToast} onCheckout={openCheckout} />

      {/* Cart Drawer */}
      <CartDrawer isOpen={cartOpen} onClose={closeCart} onToast={showToast} startAtCheckout={checkoutDirect} />

      {/* Wishlist Drawer */}
      <WishlistDrawer isOpen={wishlistOpen} onClose={() => setWishlistOpen(false)} onToast={showToast} />

      {/* Toast */}
      {toast && (
        <Toast
          key={toast.id}
          toast={toast}
          onDone={() => setToast(null)}
        />
      )}
    </div>
  );
}

// ── App Root with Providers ───────────────────────────────────
export default function App() {
  const [theme, setTheme] = useState<Theme>(getInitialTheme);

  // Apply theme on mount and on change
  useEffect(() => { applyTheme(theme); }, [theme]);

  // Enable smooth transitions only after first paint (avoids flash on load)
  useEffect(() => {
    const t = setTimeout(() => document.documentElement.classList.add('theme-ready'), 100);
    return () => clearTimeout(t);
  }, []);

  function toggleTheme() {
    setTheme((t) => (t === 'dark' ? 'light' : 'dark'));
  }

  return (
    <ChatProvider>
      <CartProvider>
        <WishlistProvider>
          <AppInner theme={theme} onToggleTheme={toggleTheme} />
        </WishlistProvider>
      </CartProvider>
    </ChatProvider>
  );
}
