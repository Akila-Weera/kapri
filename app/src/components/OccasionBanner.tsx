import { IconClose } from './Icons';
import { daysUntil, type Occasion } from '../utils/occasions';

interface Props {
  occasion: Occasion;
  onShop: () => void;
  onDismiss: () => void;
}

function countdownText(date: string): string {
  const d = daysUntil(date);
  if (d === 0) return 'is today!';
  if (d === 1) return 'is tomorrow!';
  return `is in ${d} days!`;
}

export function OccasionBanner({ occasion, onShop, onDismiss }: Props) {
  return (
    <div className="occasion-banner">
      <div className="occasion-banner-icon">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M20 21v-8a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8" />
          <path d="M4 16s.5-1 2-1 2.5 2 4 2 2.5-2 4-2 2.5 2 4 2 2-1 2-1" />
          <path d="M2 21h20" />
          <path d="M7 8v2M12 8v2M17 8v2" />
          <path d="M7 4h.01M12 3h.01M17 4h.01" />
        </svg>
      </div>
      <div className="occasion-banner-text">
        <strong>{occasion.label}</strong> {countdownText(occasion.date)}
        <span className="occasion-banner-sub">Want to get something ready?</span>
      </div>
      <button className="occasion-banner-shop" onClick={onShop}>
        Let's shop
      </button>
      <button className="occasion-banner-close" onClick={onDismiss} aria-label="Dismiss reminder">
        <IconClose size={15} />
      </button>
    </div>
  );
}
