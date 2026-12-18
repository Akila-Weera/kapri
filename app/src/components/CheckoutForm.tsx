import React, { useState, useEffect, useRef } from 'react';
import { IconUser, IconTruck, IconMail, IconClose, IconCheckCircle, IconXCircle } from './Icons';
import { useCart } from '../contexts/CartContext';
import { isDemo, fetchCities, checkDelivery, createOrder } from '../services/api';
import type { OrderConfirmation, DeliveryCity } from '../types';

interface CheckoutFormProps {
  onClose: () => void;
  onOrderComplete: (confirmation: OrderConfirmation) => void;
  onToast?: (msg: string, type?: 'success' | 'error') => void;
}

function localDeliveryDate(daysAhead = 0) {
  const instant = new Date(Date.now() + daysAhead * 86_400_000);
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Colombo' }).format(instant);
}

const SL_PHONE_REGEX = /^(\+94|0)[0-9]{9}$/;

const STEPS = ['Recipient', 'Delivery', 'Confirm'];

const DRAFT_KEY = import.meta.env.MODE + '-kapri-checkout-draft';

interface CheckoutDraft {
  step?: number;
  recipientName?: string;
  recipientPhone?: string;
  address?: string;
  cityInput?: string;
  selectedCity?: string;
  locationType?: string;
  deliveryDate?: string;
  instructions?: string;
  senderName?: string;
  anonymous?: boolean;
  giftMessage?: string;
}

function loadDraft(): CheckoutDraft {
  try {
    const raw = sessionStorage.getItem(DRAFT_KEY);
    return raw ? (JSON.parse(raw) as CheckoutDraft) : {};
  } catch {
    return {};
  }
}

export function CheckoutForm({ onClose, onOrderComplete, onToast }: CheckoutFormProps) {
  const { items, subtotal, currency, clearCart } = useCart();
  // Restore any in-progress checkout so closing the popup doesn't lose everything
  const draftRef = useRef<CheckoutDraft>(loadDraft());
  const draft = isDemo ? {
    recipientName: 'Sample Recipient', recipientPhone: '0000000000', address: '12 Example Street',
    cityInput: 'Colombo', selectedCity: 'Colombo', senderName: 'Sample Sender', ...draftRef.current,
  } : draftRef.current;
  const [step, setStep] = useState(draft.step ?? 0);

  // Step 1 — Recipient
  const [recipientName, setRecipientName] = useState(draft.recipientName ?? '');
  const [recipientPhone, setRecipientPhone] = useState(draft.recipientPhone ?? '');

  // Step 2 — Delivery
  const [address, setAddress] = useState(draft.address ?? '');
  const [cityInput, setCityInput] = useState(draft.cityInput ?? '');
  const [selectedCity, setSelectedCity] = useState(draft.selectedCity ?? '');
  const [locationType, setLocationType] = useState(draft.locationType ?? 'house');
  const [deliveryDate, setDeliveryDate] = useState(
    draft.deliveryDate && draft.deliveryDate >= localDeliveryDate() ? draft.deliveryDate : localDeliveryDate(1),
  );
  const [instructions, setInstructions] = useState(draft.instructions ?? '');
  const [cities, setCities] = useState<DeliveryCity[]>([]);
  const [showCitySuggestions, setShowCitySuggestions] = useState(false);
  const [deliveryCheck, setDeliveryCheck] = useState<{ available: boolean; rate: number } | null>(null);
  const [isCheckingDelivery, setIsCheckingDelivery] = useState(false);
  const cityRef = useRef<HTMLDivElement>(null);

  // Step 3 — Sender + Gift
  const [senderName, setSenderName] = useState(draft.senderName ?? '');
  const [anonymous, setAnonymous] = useState(draft.anonymous ?? false);
  const [giftMessage, setGiftMessage] = useState(draft.giftMessage ?? '');

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [retryCount, setRetryCount] = useState(0);

  // Persist the whole form as a draft so an accidental close doesn't wipe it
  useEffect(() => {
    const d: CheckoutDraft = {
      step, recipientName, recipientPhone, address, cityInput, selectedCity,
      locationType, deliveryDate, instructions, senderName, anonymous, giftMessage,
    };
    try { sessionStorage.setItem(DRAFT_KEY, JSON.stringify(d)); } catch { /* ignore */ }
  }, [step, recipientName, recipientPhone, address, cityInput, selectedCity, locationType, deliveryDate, instructions, senderName, anonymous, giftMessage]);

  // City autocomplete
  useEffect(() => {
    const q = cityInput.trim();
    // Don't re-query / re-open once the user has picked a city
    if (q.length < 2 || q === selectedCity) { setCities([]); return; }
    const timer = setTimeout(async () => {
      try {
        const result = await fetchCities(q);
        setCities(result.cities || []);
        setShowCitySuggestions(true);
      } catch { setCities([]); }
    }, 250);
    return () => clearTimeout(timer);
  }, [cityInput, selectedCity]);

  // Close city suggestions on outside click
  useEffect(() => {
    function handler(e: MouseEvent) {
      if (cityRef.current && !cityRef.current.contains(e.target as Node)) {
        setShowCitySuggestions(false);
      }
    }
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // Check delivery when city + date change
  useEffect(() => {
    let current = true;
    setDeliveryCheck(null);
    if (!selectedCity || !deliveryDate) { setIsCheckingDelivery(false); return; }
    setIsCheckingDelivery(true);
    checkDelivery(selectedCity, deliveryDate)
      .then((res) => current && setDeliveryCheck({ available: res.available, rate: res.rate }))
      .catch(() => current && setDeliveryCheck(null))
      .finally(() => current && setIsCheckingDelivery(false));
    return () => { current = false; };
  }, [selectedCity, deliveryDate]);

  function validateStep(s: number): boolean {
    const errs: Record<string, string> = {};
    if (s === 0) {
      if (!recipientName.trim()) errs.recipientName = 'Required';
      if (!recipientPhone.trim()) errs.recipientPhone = 'Required';
      else if (!SL_PHONE_REGEX.test(recipientPhone.trim())) errs.recipientPhone = 'e.g. 0771234567';
    }
    if (s === 1) {
      if (!address.trim()) errs.address = 'Required';
      if (!selectedCity) errs.city = 'Please select a city from the list';
      if (!deliveryDate) errs.deliveryDate = 'Required';
      if (deliveryDate < localDeliveryDate()) errs.deliveryDate = 'Must be today or later';
      if (selectedCity && !deliveryCheck) errs.city = 'Wait for a delivery quote or select another city';
      if (deliveryCheck && !deliveryCheck.available) errs.city = 'Kapruka does not deliver to this city on this date';
    }
    if (s === 2) {
      if (!anonymous && !senderName.trim()) errs.senderName = 'Required';
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  }

  function next() {
    if (validateStep(step)) setStep((s) => s + 1);
  }
  function back() {
    setErrors({});
    setStep((s) => s - 1);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (step !== 2) { next(); return; }
    if (!validateStep(2) || isSubmitting) return;
    setIsSubmitting(true);
    try {
      const confirmation = await createOrder({
        cart: items.map((i) => ({
          product_id: i.product_id, name: i.name, price: i.price,
          currency: i.currency, image_url: i.image_url,
          quantity: i.quantity, icing_text: i.icing_text,
        })),
        recipient: { name: recipientName.trim(), phone: recipientPhone.trim() },
        delivery: {
          address: address.trim(), city: selectedCity,
          location_type: locationType, date: deliveryDate,
          instructions: instructions.trim() || undefined,
        },
        sender: { name: senderName.trim(), anonymous },
        gift_message: giftMessage.trim() || undefined,
        currency,
      });
      clearCart();
      try { sessionStorage.removeItem(DRAFT_KEY); } catch { /* ignore */ }
      onOrderComplete(confirmation);
      onToast?.(isDemo ? 'Demo checkout complete' : 'Order created. Continue to payment.', 'success');
    } catch (err) {
      const msg = (err as Error).message;
      setRetryCount((c) => c + 1);
      onToast?.(msg || 'Something went wrong', 'error');
    } finally {
      setIsSubmitting(false);
    }
  }

  const totalEstimate = subtotal + (deliveryCheck?.rate || 0);

  return (
    <div className="checkout-overlay" onClick={!isSubmitting ? onClose : undefined}>
      <div className="checkout-modal" role="dialog" aria-modal="true" aria-label="Checkout" onClick={(e) => e.stopPropagation()}>

        {/* Header */}
        <div className="checkout-header">
          <div>
            <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 18, fontWeight: 700 }}>{isDemo ? 'Demo checkout' : 'Checkout'}</h2>
            <div style={{ fontSize: 12, color: 'var(--color-text-muted)', marginTop: 2 }}>
              Step {step + 1} of {STEPS.length} — {STEPS[step]}
            </div>
          </div>
          <button className="modal-close-btn" onClick={onClose} disabled={isSubmitting} aria-label="Close"><IconClose /></button>
        </div>

        {/* Step indicator */}
        <div className="checkout-steps">
          {STEPS.map((label, i) => (
            <div key={label} className={`checkout-step${i === step ? ' active' : i < step ? ' done' : ''}`}>
              <div className="checkout-step-circle">
                {i < step ? (
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                ) : (
                  <span>{i + 1}</span>
                )}
              </div>
              <span className="checkout-step-label">{label}</span>
              {i < STEPS.length - 1 && <div className="checkout-step-line" />}
            </div>
          ))}
        </div>

        <form className="checkout-body" onSubmit={handleSubmit} noValidate>

          {/* ── Step 1: Recipient ── */}
          {step === 0 && (
            <div className="form-section">
              <div className="form-section-title"><IconUser size={15} /> Who is this for?</div>
              <div className="form-group">
                <label className="form-label" htmlFor="recipient-name">Recipient's Full Name</label>
                <input id="recipient-name" className={`form-input ${errors.recipientName ? 'error' : ''}`}
                  type="text" placeholder="Their name" value={recipientName}
                  onChange={(e) => setRecipientName(e.target.value)} autoFocus />
                {errors.recipientName && <span className="form-error">{errors.recipientName}</span>}
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="recipient-phone">Phone Number</label>
                <input id="recipient-phone" className={`form-input ${errors.recipientPhone ? 'error' : ''}`}
                  type="tel" placeholder="0771234567" value={recipientPhone}
                  onChange={(e) => setRecipientPhone(e.target.value)} />
                {errors.recipientPhone && <span className="form-error">{errors.recipientPhone}</span>}
              </div>
            </div>
          )}

          {/* ── Step 2: Delivery ── */}
          {step === 1 && (
            <div className="form-section">
              <div className="form-section-title"><IconTruck size={15} /> Where and when?</div>

              <div className="form-group">
                <label className="form-label" htmlFor="delivery-address">Street Address</label>
                <input id="delivery-address" className={`form-input ${errors.address ? 'error' : ''}`}
                  type="text" placeholder="House number, street, area" value={address}
                  onChange={(e) => setAddress(e.target.value)} autoFocus />
                {errors.address && <span className="form-error">{errors.address}</span>}
              </div>

              <div className="form-row">
                <div className="form-group" ref={cityRef}>
                  <label className="form-label" htmlFor="delivery-city">Delivery City</label>
                  <div className="city-autocomplete-wrapper">
                    <input id="delivery-city" className={`form-input ${errors.city ? 'error' : ''}`}
                      type="text" placeholder="Type to search..." value={cityInput}
                      onChange={(e) => { setCityInput(e.target.value); setSelectedCity(''); setDeliveryCheck(null); }}
                      onFocus={() => cities.length > 0 && setShowCitySuggestions(true)}
                      autoComplete="off" />
                    {showCitySuggestions && cities.length > 0 && (
                      <div className="city-suggestions">
                        {cities.map((city) => (
                          <div key={city.name} className="city-suggestion-item"
                            onMouseDown={(e) => { e.preventDefault(); setSelectedCity(city.name); setCityInput(city.name); setCities([]); setShowCitySuggestions(false); }}>
                            {city.name}
                            {city.aliases?.length > 0 && <div className="city-suggestion-alias">{city.aliases.join(', ')}</div>}
                          </div>
                        ))}
                      </div>
                    )}
                    {cityInput.length >= 2 && !selectedCity && cities.length === 0 && (
                      <div className="city-suggestions">
                        <div style={{ padding: '12px 16px', color: 'var(--color-text-muted)', fontSize: 14 }}>No matching city found</div>
                      </div>
                    )}
                  </div>
                  {errors.city && <span className="form-error">{errors.city}</span>}
                  {isCheckingDelivery && <span style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>Checking delivery...</span>}
                  {deliveryCheck && !isCheckingDelivery && (
                    <div className={`delivery-badge ${deliveryCheck.available ? 'available' : 'unavailable'}`} style={{ marginTop: 6 }}>
                      {deliveryCheck.available ? <IconCheckCircle size={14} /> : <IconXCircle size={14} />}
                      {deliveryCheck.available
                        ? ` Deliverable, LKR ${deliveryCheck.rate.toLocaleString()} fee`
                        : ' Not available on this date'}
                    </div>
                  )}
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="delivery-date">Delivery Date</label>
                  <input id="delivery-date" className={`form-input ${errors.deliveryDate ? 'error' : ''}`}
                    type="date" min={localDeliveryDate()} value={deliveryDate}
                    onChange={(e) => setDeliveryDate(e.target.value)} />
                  {errors.deliveryDate && <span className="form-error">{errors.deliveryDate}</span>}
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label" htmlFor="location-type">Location Type</label>
                  <select id="location-type" className="form-input" value={locationType} onChange={(e) => setLocationType(e.target.value)}>
                    <option value="house">House</option>
                    <option value="apartment">Apartment</option>
                    <option value="office">Office</option>
                    <option value="other">Other</option>
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="delivery-instructions">Instructions (optional)</label>
                  <input id="delivery-instructions" className="form-input"
                    type="text" placeholder="Call on arrival, leave at door..." value={instructions}
                    onChange={(e) => setInstructions(e.target.value)} />
                </div>
              </div>
            </div>
          )}

          {/* ── Step 3: Sender + Review ── */}
          {step === 2 && (
            <>
              <div className="form-section">
                <div className="form-section-title"><IconMail size={15} /> From</div>
                <div className="form-group">
                  <label className="form-label" htmlFor="sender-name">Your Name</label>
                  <input id="sender-name" className={`form-input ${errors.senderName ? 'error' : ''}`}
                    type="text" placeholder="Your name on the gift card" value={senderName}
                    onChange={(e) => setSenderName(e.target.value)} autoFocus />
                  {errors.senderName && <span className="form-error">{errors.senderName}</span>}
                </div>
                <label className="form-checkbox-row">
                  <input type="checkbox" className="form-checkbox" checked={anonymous}
                    onChange={(e) => setAnonymous(e.target.checked)} />
                  Send anonymously
                </label>
                <div className="form-group">
                  <label className="form-label" htmlFor="gift-message">Gift Message (optional)</label>
                  <textarea id="gift-message" className="form-input"
                    placeholder="Write something personal..." maxLength={300}
                    value={giftMessage} onChange={(e) => setGiftMessage(e.target.value)} />
                  <span style={{ fontSize: 12, color: 'var(--color-text-muted)', textAlign: 'right', display: 'block' }}>{giftMessage.length}/300</span>
                </div>
              </div>

              {/* Order summary */}
              <div className="checkout-summary">
                <div style={{ fontFamily: 'var(--font-display)', fontSize: 13, fontWeight: 700, marginBottom: 8, color: 'var(--color-text-secondary)' }}>
                  ORDER SUMMARY
                </div>

                {/* Recipient + delivery info */}
                <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginBottom: 10, lineHeight: 1.7 }}>
                  <span style={{ fontWeight: 600, color: 'var(--color-text-primary)' }}>{recipientName}</span> · {selectedCity} · {deliveryDate}
                </div>

                {items.map((item) => (
                  <div key={item.product_id} className="checkout-summary-row">
                    <span>{item.name.slice(0, 28)}{item.name.length > 28 ? '…' : ''} ×{item.quantity}</span>
                    <span>LKR {(item.price * item.quantity).toLocaleString()}</span>
                  </div>
                ))}
                {deliveryCheck && (
                  <div className="checkout-summary-row">
                    <span>Delivery fee</span>
                    <span>LKR {deliveryCheck.rate.toLocaleString()}</span>
                  </div>
                )}
                <div className="checkout-summary-row total">
                  <span>Total</span>
                  <span>LKR {totalEstimate.toLocaleString()}</span>
                </div>
              </div>

              {/* Error recovery */}
              {retryCount > 0 && (
                <div style={{
                  padding: '12px 16px', borderRadius: 10,
                  background: 'hsla(0, 75%, 58%, 0.08)',
                  border: '1px solid hsla(0, 75%, 58%, 0.25)',
                  fontSize: 13, color: 'var(--color-error)',
                }}>
                  Something went wrong on our end. Your order hasn't been placed yet. Check your connection and try again.
                </div>
              )}
            </>
          )}

          {/* Navigation */}
          <div style={{ display: 'flex', gap: 10, marginTop: 4 }}>
            {step > 0 && (
              <button type="button" className="btn-secondary" style={{ flex: 1 }} onClick={back}>
                Back
              </button>
            )}
            {step < STEPS.length - 1 ? (
              <button key="continue" type="button" className="btn-primary" style={{ flex: 2 }} onClick={next}>
                Continue
              </button>
            ) : (
              <button key="confirm" type="submit" id="confirm-order-btn" className="btn-primary"
                style={{ flex: 2 }} disabled={isSubmitting}>
                {isSubmitting ? 'Creating order...' : retryCount > 0 ? 'Try again' : isDemo ? 'Complete demo checkout' : 'Confirm order'}
              </button>
            )}
          </div>

          <p style={{ fontSize: 12, color: 'var(--color-text-muted)', textAlign: 'center', marginTop: 4 }}>
            {isDemo ? 'Use fictional details. This preview stays in your browser.' : 'You’ll receive a secure payment link.'}
          </p>
        </form>
      </div>
    </div>
  );
}
