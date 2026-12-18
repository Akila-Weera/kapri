import type {
  OrderDraft,
  OrderConfirmation,
  TrackingStatus,
  DeliveryCheckResult,
  ListDeliveryCitiesResult,
} from '../types';

import { sampleChat, sampleCities, sampleDelivery, sampleOrder, sampleTracking } from './demo';

export const isDemo = import.meta.env.MODE !== 'live';
const BASE = import.meta.env.VITE_API_URL || '';

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) },
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || `Request failed: ${res.status}`);
  return data as T;
}

// ─── Chat (SSE streaming) ─────────────────────────────────────────────────────

export interface ChatApiRequest {
  message: string;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
  language?: 'eng' | 'sin' | 'tam';
}

export interface StreamEvent {
  type: 'text' | 'tool_start' | 'tool_done' | 'done' | 'error';
  delta?: string;
  toolName?: string;
  data?: unknown;
  message?: string;
}

export async function* streamChatMessage(payload: ChatApiRequest): AsyncGenerator<StreamEvent> {
  if (isDemo) {
    yield* sampleChat(payload);
    return;
  }
  const res = await fetch(`${BASE}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error((data as { error?: string }).error || `Request failed: ${res.status}`);
  }

  const reader = res.body!.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith('data:')) continue;
      const jsonStr = trimmed.slice(5).trim();
      if (!jsonStr) continue;
      try {
        yield JSON.parse(jsonStr) as StreamEvent;
      } catch {
        // skip malformed events
      }
    }
  }
}

// ─── Cities ──────────────────────────────────────────────────────────────────

export async function fetchCities(query?: string): Promise<ListDeliveryCitiesResult> {
  if (isDemo) return sampleCities(query);
  const params = new URLSearchParams();
  if (query) params.set('q', query);
  params.set('limit', '15');
  return request<ListDeliveryCitiesResult>(`/api/cities?${params}`);
}

// ─── Delivery Check ───────────────────────────────────────────────────────────

export async function checkDelivery(
  city: string,
  deliveryDate?: string,
  productId?: string,
): Promise<DeliveryCheckResult> {
  if (isDemo) return sampleDelivery(city, deliveryDate);
  return request<DeliveryCheckResult>('/api/delivery/check', {
    method: 'POST',
    body: JSON.stringify({ city, delivery_date: deliveryDate, product_id: productId }),
  });
}

// ─── Order Creation ───────────────────────────────────────────────────────────

export async function createOrder(draft: OrderDraft): Promise<OrderConfirmation> {
  if (isDemo) return sampleOrder(draft);
  return request<OrderConfirmation>('/api/order', {
    method: 'POST',
    body: JSON.stringify(draft),
  });
}

// ─── Order Tracking ───────────────────────────────────────────────────────────

export async function trackOrder(orderNumber: string): Promise<TrackingStatus> {
  if (isDemo) return sampleTracking(orderNumber);
  return request<TrackingStatus>(`/api/track/${encodeURIComponent(orderNumber)}`);
}
