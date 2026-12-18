import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useChat } from '../contexts/ChatContext';
import { useCart } from '../contexts/CartContext';
import { isDemo, streamChatMessage } from '../services/api';
import { StarterCards } from './StarterCards';
import { ProductGrid } from './ProductGrid';
import { ComboCard } from './ComboCard';
import { OrderTrackerCard } from './OrderTrackerCard';
import { useVoiceInput } from '../hooks/useVoiceInput';
import { sfx } from '../utils/sfx';
import { IconMic, IconMicOff, IconSend, IconRefresh } from './Icons';
import { EditOrderCard } from './EditOrderCard';
import { OccasionBanner } from './OccasionBanner';
import { addOccasion, dismissOccasion, getUpcomingOccasion, type Occasion } from '../utils/occasions';
import type {
  Product,
  SearchProductsResult,
  ListCategoriesResult,
  ToolResult,
} from '../types';

type MascotMood = 'idle' | 'thinking' | 'happy' | 'surprised';

interface ChatLayoutProps {
  onToast?: (msg: string, type?: 'success' | 'error') => void;
  language?: 'eng' | 'sin' | 'tam';
  onCheckout: () => void;
}

function extractProducts(toolResults: ToolResult[]): Product[] {
  for (const tr of toolResults) {
    if (tr.toolName === 'kapruka_search_products') {
      const data = tr.data as SearchProductsResult;
      if (data?.results?.length > 0) return data.results;
    }
    if (tr.toolName === 'kapruka_get_product') {
      const data = tr.data as Product;
      if (data?.id) return [data];
    }
  }
  return [];
}

// Collect products across ALL search/get tool results (combos span multiple searches)
function extractAllProducts(toolResults: ToolResult[]): Product[] {
  const byId = new Map<string, Product>();
  for (const tr of toolResults) {
    if (tr.toolName === 'kapruka_search_products') {
      const data = tr.data as SearchProductsResult;
      data?.results?.forEach((p) => { if (p?.id) byId.set(p.id, p); });
    }
    if (tr.toolName === 'kapruka_get_product') {
      const data = tr.data as Product;
      if (data?.id) byId.set(data.id, data);
    }
  }
  return [...byId.values()];
}

function hadEmptySearch(toolResults: ToolResult[]): boolean {
  return toolResults.some(
    (tr) => tr.toolName === 'kapruka_search_products' &&
      ((tr.data as SearchProductsResult)?.results?.length ?? 0) === 0
  );
}

function EmptySearchState() {
  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: 12,
      padding: '14px 18px',
      background: 'hsla(263, 50%, 22%, 0.45)',
      border: '1px solid hsla(263, 50%, 55%, 0.18)',
      borderRadius: 14, marginTop: 8, maxWidth: 420,
    }}>
      <span style={{ fontSize: 28 }}>🔍</span>
      <div>
        <div style={{ fontSize: 14, fontWeight: 600 }}>No products found</div>
        <div style={{ fontSize: 13, color: 'var(--color-text-muted)', marginTop: 2 }}>Try a different search or browse categories.</div>
      </div>
    </div>
  );
}

function getTrackerOrderNumber(toolResults: ToolResult[]): string | undefined {
  const tr = toolResults.find((t) => t.toolName === 'kapruka_track_order');
  if (!tr) return undefined;
  const data = tr.data as Record<string, unknown> | null;
  return typeof data?.order_number === 'string' ? data.order_number : undefined;
}

function hasCategories(toolResults: ToolResult[]): ListCategoriesResult | null {
  const tr = toolResults.find((t) => t.toolName === 'kapruka_list_categories');
  return tr ? (tr.data as ListCategoriesResult) : null;
}

function KapriAvatar() {
  return (
    <div className="message-avatar" aria-hidden="true">
      <img src="./img/kapri.png" alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
    </div>
  );
}

function SkeletonProductGrid() {
  return (
    <div className="product-grid" style={{ marginTop: 8 }}>
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="product-card" style={{ pointerEvents: 'none' }}>
          <div className="skeleton" style={{ width: '100%', aspectRatio: '1', borderRadius: 0 }} />
          <div className="product-card-body" style={{ gap: 8 }}>
            <div className="skeleton" style={{ height: 14, borderRadius: 6, width: '85%' }} />
            <div className="skeleton" style={{ height: 14, borderRadius: 6, width: '55%' }} />
            <div className="skeleton" style={{ height: 20, borderRadius: 6, width: '40%', marginTop: 2 }} />
            <div className="skeleton" style={{ height: 34, borderRadius: 8, marginTop: 6 }} />
          </div>
        </div>
      ))}
    </div>
  );
}

function TypingIndicator() {
  return (
    <div className="message-group assistant">
      <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end' }}>
        <KapriAvatar />
        <div className="typing-indicator">
          <span className="typing-dot" />
          <span className="typing-dot" />
          <span className="typing-dot" />
        </div>
      </div>
    </div>
  );
}

const SUGGEST_RE = /<!--suggest:\s*(.+?)-->/i;
const ACTION_RE  = /<!--action:([\w-]+)-->/i;
const REMIND_RE  = /<!--remind:\s*(.+?)\s*\|\s*(\d{4}-\d{2}-\d{2})\s*-->/i;
const COMBO_RE   = /<!--combo:\s*(.+?)\s*-->/gi;

interface ReminderData { label: string; date: string; }

function parseResponse(text: string): {
  clean: string;
  suggestions: string[];
  action?: 'checkout' | 'edit-order';
  reminder?: ReminderData;
  combos: string[][];
} {
  let clean = text;
  let suggestions: string[] = [];
  let action: 'checkout' | 'edit-order' | undefined;
  let reminder: ReminderData | undefined;
  const combos: string[][] = [];

  const suggestMatch = clean.match(SUGGEST_RE);
  if (suggestMatch) {
    suggestions = suggestMatch[1].split('|').map((s) => s.trim()).filter(Boolean);
    clean = clean.replace(SUGGEST_RE, '');
  }

  const actionMatch = clean.match(ACTION_RE);
  if (actionMatch && (actionMatch[1] === 'checkout' || actionMatch[1] === 'edit-order')) {
    action = actionMatch[1] as 'checkout' | 'edit-order';
    clean = clean.replace(ACTION_RE, '');
  }

  const remindMatch = clean.match(REMIND_RE);
  if (remindMatch) {
    reminder = { label: remindMatch[1].trim(), date: remindMatch[2] };
    clean = clean.replace(REMIND_RE, '');
  }

  for (const m of clean.matchAll(COMBO_RE)) {
    const ids = m[1].split('|').map((s) => s.trim()).filter(Boolean);
    if (ids.length >= 2) combos.push(ids);
  }
  clean = clean.replace(COMBO_RE, '');

  return { clean: clean.trim(), suggestions, action, reminder, combos };
}

export function ChatLayout({ onToast, language = 'eng', onCheckout }: ChatLayoutProps) {
  const { messages, isLoading, addMessage, updateMessage, setLoading } = useChat();
  const { itemCount } = useCart();
  const [inputValue, setInputValue] = useState('');
  const [mascotMood, setMascotMood] = useState<MascotMood>('idle');
  const [showContactCard, setShowContactCard] = useState(false);
  const [occasion, setOccasion] = useState<Occasion | null>(() => getUpcomingOccasion());
  const chatAreaRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);


  const voice = useVoiceInput((transcript) => {
    setInputValue(transcript);
    setTimeout(() => inputRef.current?.focus(), 50);
  });

  useEffect(() => {
    const el = chatAreaRef.current;
    if (!el) return;
    // On the welcome screen (no messages) keep the view at the top so users
    // see the hero first, not the bottom of the starter cards.
    if (messages.length === 0) {
      el.scrollTo({ top: 0 });
    } else {
      el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
    }
  }, [messages, isLoading]);

  const handleSend = useCallback(
    async (messageText?: string) => {
      const text = (messageText ?? inputValue).trim();
      if (!text || isLoading) return;

      setInputValue('');
      setShowContactCard(false);
      addMessage({ role: 'user', content: text });
      setLoading(true);

      // Create a placeholder assistant message immediately
      const assistantMsg = addMessage({ role: 'assistant', content: '' });
      const msgId = assistantMsg.id;

      let accText = '';
      let toolResults: ToolResult[] = [];
      setMascotMood('thinking');

      try {
        const history = messages.slice(-20).map((m) => ({
          role: m.role,
          content: m.content,
        }));

        for await (const event of streamChatMessage({ message: text, history, language })) {
          if (event.type === 'tool_start') {
            updateMessage(msgId, { toolResults: [] }); // triggers skeleton
          } else if (event.type === 'text' && event.delta) {
            accText += event.delta;
            // Strip markers from live display
            updateMessage(msgId, { content: parseResponse(accText).clean });
          } else if (event.type === 'tool_done' && event.toolName) {
            toolResults = [...toolResults, { toolName: event.toolName, data: event.data }];
            updateMessage(msgId, { toolResults });
            // Mascot reacts when products arrive
            const hasProds = toolResults.some(
              (tr) => tr.toolName === 'kapruka_search_products' &&
                ((tr.data as SearchProductsResult)?.results?.length ?? 0) > 0
            );
            if (hasProds) { setMascotMood('happy'); sfx.cute(); }
          } else if (event.type === 'error') {
            const errText = event.message || 'Something went wrong.';
            accText = errText;
            updateMessage(msgId, { content: errText });
            onToast?.(errText, 'error');
            setMascotMood('surprised');
          }
        }

        // Parse all markers out of final text
        const { clean: finalContent, suggestions, action, reminder, combos } = parseResponse(accText);
        if (accText) updateMessage(msgId, { content: finalContent, suggestions, action, combos });

        // Save reminder if the agent set one
        if (reminder) {
          addOccasion(reminder.label, reminder.date);
          setOccasion(getUpcomingOccasion());
          onToast?.(`Saved! I'll remind you about ${reminder.label}.`, 'success');
        }

        // If nothing streamed back, show a fallback
        if (!accText && toolResults.length === 0) {
          updateMessage(msgId, { content: "I'm here! What can I help you find today?" });
        }
      } catch (err) {
        const msg = (err as Error).message;
        const isConnErr = msg.toLowerCase().includes('fetch') || msg.toLowerCase().includes('network') || msg.toLowerCase().includes('500');
        updateMessage(msgId, {
          content: isConnErr
            ? "Something went wrong on my end. Give it a moment and try again."
            : `Something went wrong: ${msg}`,
        });
        onToast?.(isConnErr ? 'Connection issue — please retry' : msg, 'error');
      } finally {
        setLoading(false);
        // Return mascot to idle after a short celebration
        setTimeout(() => setMascotMood('idle'), 2500);
        setTimeout(() => inputRef.current?.focus(), 100);
      }
    },
    [inputValue, isLoading, messages, addMessage, updateMessage, setLoading, onToast],
  );

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  }

  function handleInputChange(e: React.ChangeEvent<HTMLTextAreaElement>) {
    setInputValue(e.target.value);
    const el = e.target;
    el.style.height = 'auto';
    el.style.height = Math.min(el.scrollHeight, 140) + 'px';
  }

  const showWelcome = messages.length === 0;

  // Reorder history
  const lastOrder = (() => {
    try {
      const orders = JSON.parse(localStorage.getItem('kapri-orders') || '[]');
      return orders[0] ?? null;
    } catch { return null; }
  })();

  return (
    <>
      {occasion && (
        <div className="occasion-banner-wrap">
          <OccasionBanner
            occasion={occasion}
            onShop={() => {
              const occ = occasion;
              setOccasion(null);
              handleSend(`Help me find a gift for ${occ.label}.`);
            }}
            onDismiss={() => {
              dismissOccasion(occasion.id);
              setOccasion(null);
            }}
          />
        </div>
      )}
      <div className="chat-area" ref={chatAreaRef} role="log" aria-live="polite" aria-label="Conversation">
        {showWelcome ? (
          <div className="welcome-screen">
            <div className="welcome-hero">
              <div className="welcome-icon" data-mood={mascotMood}>
                <img src="./img/kapri.png" alt="Kapri" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
              </div>
              <h1 className="welcome-title">Hi, I'm <span>Kapri!</span></h1>
              <p className="welcome-subtitle">
                Tell me who you’re shopping for and what you’d like to spend. I can help you choose a gift for delivery in Sri Lanka.
              </p>
            </div>
            <button
              className="surprise-btn"
              onClick={() => {
                setMascotMood('surprised');
                handleSend("Kapri, surprise me. Pick something for someone special — you choose the category, you choose the gift. I trust you.");
              }}
            >
              ✨ Surprise me, Kapri picks
            </button>

            {lastOrder && (
              <button
                className="reorder-banner"
                onClick={() => handleSend(`I want to reorder from my last order ${lastOrder.ref}. The items were: ${lastOrder.items.map((i: {name: string}) => i.name).join(', ')}`)}
              >
                <IconRefresh size={20} />
                <div style={{ textAlign: 'left' }}>
                  <div style={{ fontWeight: 600, fontSize: 14 }}>Order again from last time</div>
                  <div style={{ fontSize: 12, color: 'var(--color-text-muted)', marginTop: 2 }}>
                    {lastOrder.items.slice(0, 2).map((i: {name: string}) => i.name).join(', ')}
                    {lastOrder.items.length > 2 ? ` +${lastOrder.items.length - 2} more` : ''}
                  </div>
                </div>
                <span style={{ marginLeft: 'auto', fontSize: 12, color: 'var(--color-text-muted)' }}>→</span>
              </button>
            )}
            <div><StarterCards onSelect={handleSend} /></div>
          </div>
        ) : (
          <>
            {messages.map((message) => {
              const toolResults = message.toolResults ?? [];
              const isStreaming = isLoading && message === messages[messages.length - 1] && message.role === 'assistant';
              const isSearchingNow = isStreaming && message.toolResults !== undefined && toolResults.length === 0;
              const products = extractProducts(toolResults);
              // Resolve combo product-ID groups to actual products across all searches
              const allProducts = extractAllProducts(toolResults);
              const combos = (message.combos ?? [])
                .map((ids) => ids.map((id) => allProducts.find((p) => p.id === id)).filter((p): p is Product => !!p))
                .filter((group) => group.length >= 2);
              const hasCombos = combos.length > 0;
              const hasProducts = products.length > 0;
              const categories = hasCategories(toolResults);
              const trackerOrderNumber = getTrackerOrderNumber(toolResults);
              const showEmptySearch = hadEmptySearch(toolResults) && !hasProducts;
              // When products follow, float the text as a caption (no bubble)
              const textAsCaption = hasProducts && !!message.content;

              return (
                <div key={message.id}>
                  <div className={`message-group ${message.role}`}>
                    {message.role === 'assistant' && (
                      <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                        <KapriAvatar />
                        {textAsCaption ? (
                          <p className="message-caption">{message.content}</p>
                        ) : (
                          <div className="message-bubble assistant">
                            {message.content ? (
                              <div style={{ whiteSpace: "pre-wrap" }}>{message.content}</div>
                            ) : isStreaming && !isSearchingNow ? (
                              <div className="typing-indicator" style={{ padding: '4px 0' }}>
                                <span className="typing-dot" />
                                <span className="typing-dot" />
                                <span className="typing-dot" />
                              </div>
                            ) : null}
                          </div>
                        )}
                      </div>
                    )}
                    {message.role === 'user' && (
                      <div className="message-bubble user">{message.content}</div>
                    )}
                  </div>

                  {message.role === 'assistant' && (
                    <>
                      {isSearchingNow && (
                        <div style={{ marginLeft: 44 }}>
                          <SkeletonProductGrid />
                        </div>
                      )}

                      {hasCombos && (
                        <div style={{ marginTop: 6, marginLeft: 44, display: 'flex', flexDirection: 'column', gap: 12 }}>
                          {combos.map((group, i) => (
                            <ComboCard key={i} products={group} onToast={onToast} />
                          ))}
                        </div>
                      )}

                      {hasProducts && !hasCombos && (
                        <div style={{ marginTop: 6, marginLeft: 44 }}>
                          <ProductGrid products={products} onToast={onToast} />
                        </div>
                      )}

                      {showEmptySearch && (
                        <div style={{ marginLeft: 44 }}>
                          <EmptySearchState />
                        </div>
                      )}

                      {categories && categories.categories?.length > 0 && (
                        <div style={{ marginTop: 8, marginLeft: 44, display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                          {categories.categories.map((cat) => (
                            <button
                              key={cat.name}
                              className="starter-card"
                              style={{ padding: '8px 14px', minWidth: 0 }}
                              onClick={() => handleSend(`Show me products in the ${cat.name} category`)}
                            >
                              <span className="starter-card-text">{cat.name}</span>
                            </button>
                          ))}
                        </div>
                      )}

                      {trackerOrderNumber !== undefined && (
                        <div style={{ marginTop: 8, marginLeft: 44 }}>
                          <OrderTrackerCard initialOrderNumber={trackerOrderNumber} onToast={onToast} />
                        </div>
                      )}

                      {/* Checkout CTA — opens cart drawer checkout */}
                      {!isStreaming && itemCount > 0 && message === messages[messages.length - 1] && (
                        <div style={{ marginLeft: 44, marginTop: 10 }}>
                          <button className="checkout-cta-btn" onClick={onCheckout}>
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M12 5l7 7-7 7"/></svg>
                            {isDemo ? 'Try demo checkout' : 'Review delivery details'}
                          </button>
                        </div>
                      )}

                      {/* Contact Kapruka — for order edits / cancellations */}
                      {!isStreaming && message.action === 'edit-order' && message === messages[messages.length - 1] && (
                        <div style={{ marginLeft: 44, marginTop: 10, display: 'flex', flexDirection: 'column', gap: 10 }}>
                          {!showContactCard ? (
                            <button className="checkout-cta-btn" onClick={() => setShowContactCard(true)}>
                              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.69 12 19.79 19.79 0 0 1 1.61 3.4 2 2 0 0 1 3.6 1.22h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L7.91 8.8a16 16 0 0 0 6.29 6.29l.96-.96a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/>
                              </svg>
                              Contact Kapruka Now
                            </button>
                          ) : (
                            <EditOrderCard />
                          )}
                        </div>
                      )}

                      {/* Quick reply suggestions — only on last assistant message when not loading */}
                      {!isStreaming && message.suggestions && message.suggestions.length > 0 && message === messages[messages.length - 1] && (
                        <div className="suggestions-row" style={{ marginLeft: 44 }}>
                          {message.suggestions.map((s, i) => (
                            <button key={i} className="suggestion-chip" onClick={() => handleSend(s)}>
                              {s}
                            </button>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </div>
              );
            })}

            {/* Only show typing indicator if last message is NOT already an assistant placeholder */}
            {isLoading && messages[messages.length - 1]?.role !== 'assistant' && <TypingIndicator />}
          </>
        )}
      </div>

      <div className="chat-input-area">
        <div className="chat-input-row">
          {voice.isSupported && (
            <button
              className={`mic-btn ${voice.isListening ? 'listening' : ''}`}
              onClick={voice.toggle}
              disabled={isLoading}
              aria-label={voice.isListening ? 'Stop listening' : 'Voice input'}
              title={voice.isListening ? 'Tap to stop' : 'Speak your request'}
            >
              {voice.isListening ? <IconMicOff /> : <IconMic />}
            </button>
          )}
          <textarea
            ref={inputRef}
            id="chat-input"
            className="chat-input"
            rows={1}
            placeholder={voice.isListening ? 'Listening...' : 'Ask about gifts…'}
            value={inputValue}
            onChange={handleInputChange}
            onKeyDown={handleKeyDown}
            disabled={isLoading}
            aria-label="Chat message input"
          />
          <button
            id="send-btn"
            className="send-btn"
            onClick={() => handleSend()}
            disabled={!inputValue.trim() || isLoading}
            aria-label="Send message"
          >
            {isLoading ? (
              <span style={{ width: 18, height: 18, border: '2px solid rgba(255,255,255,0.3)', borderTopColor: 'white', borderRadius: '50%', display: 'inline-block', animation: 'spin 0.8s linear infinite' }} />
            ) : <IconSend />}
          </button>
        </div>
      </div>
    </>
  );
}
