import type { Product, TrackingStatus, OrderDraft, OrderConfirmation } from '../types';
import type { ChatApiRequest, StreamEvent } from './api';

const gifts = [
  ['cake-ganache', 'Chocolate Raspberry Cake', 4200, 'Chocolate sponge, dark ganache and fresh raspberries. Serves six.'],
  ['roses', 'Pink Garden Roses', 3600, 'Pink roses and eucalyptus wrapped in blush paper with a satin bow.'],
  ['pralines', 'Artisan Chocolate Box', 2800, 'Sixteen filled chocolates with fruit, nut and caramel centres. Contains nuts.'],
  ['cake-strawberry', 'Strawberry Cream Cake', 4800, 'Vanilla sponge, strawberries and piped buttercream. Serves eight.'],
] as const;

export const catalogue: Product[] = gifts.map(([id, name, amount, description]) => ({
  id, name, description, price: { amount, currency: 'LKR' },
  image_url: import.meta.env.BASE_URL + 'img/' + id.replace('cake-', '') + '.jpg',
  in_stock: true, stock_level: 'high',
}));

function category(text: string) {
  if (/chocolate (raspberry )?cake/i.test(text)) return 'cake-ganache';
  if (/strawberry/i.test(text)) return 'cake-strawberry';
  if (/cake|කේක්|கேக்/i.test(text)) return 'cake';
  if (/flower|rose|bouquet|mal pethi|මල්|பூ/i.test(text)) return 'roses';
  if (/choc|praline/i.test(text)) return 'pralines';
  return '';
}

export function findGifts({ message, history }: ChatApiRequest) {
  const match = message.match(/(?:under|below|less than|up to|budget|max|lkr|rs\.?)\s*(?:lkr|rs\.?)?\s*([\d,]+)\s*(k\b)?/i);
  const limit = match ? Number(match[1].replaceAll(',', '')) * (match[2] ? 1000 : 1) : Infinity;
  const previous = history.filter(m => m.role === 'user').at(-1);
  const kind = category(message) || (match && !/gift|all/i.test(message) ? category(previous?.content ?? '') : '');
  const strict = /under|below|less than/i.test(message);
  return catalogue.filter(p => p.id.startsWith(kind) && (strict ? p.price.amount < limit : p.price.amount <= limit));
}

export function* sampleChat(payload: ChatApiRequest): Generator<StreamEvent> {
  if (/track|where.s my order|DEMO-1001/i.test(payload.message)) {
    yield { type: 'text', delta: 'Here’s the delivery timeline for our example order.' };
    yield { type: 'tool_done', toolName: 'kapruka_track_order', data: { order_number: 'DEMO-1001' } };
  } else if (/categor/i.test(payload.message)) {
    yield { type: 'text', delta: 'Which collection would you like to see?' };
    yield { type: 'tool_done', toolName: 'kapruka_list_categories', data: {
      categories: ['Cakes', 'Flowers', 'Chocolates'].map(name => ({ name, url: '' })),
    } };
  } else {
    const results = findGifts(payload);
    const picks = /surprise me/i.test(payload.message) ? results.slice(0, 1) : results;
    const line = picks.length === 0 ? 'Try a higher budget or browse all gifts.'
      : picks.length === 1 ? 'This would make a lovely surprise. Open the details to take a closer look.'
      : 'Here are a few ideas. Open a gift to explore the details.';
    yield { type: 'tool_start', toolName: 'kapruka_search_products' };
    yield { type: 'tool_done', toolName: 'kapruka_search_products', data: { results: picks } };
    yield { type: 'text', delta: line + '<!--suggest:Show cakes|Flowers|Under LKR 4,000|All gifts-->' };
  }
  yield { type: 'done' };
}

const deliveryFees = new Map([['Colombo', 350], ['Kandy', 550], ['Galle', 500], ['Jaffna', 750]]);

export function sampleCities(query = '') {
  const cities = [...deliveryFees.keys()].filter(name => name.toLowerCase().includes(query.trim().toLowerCase()))
    .map(name => ({ name, aliases: [] as string[] }));
  return { cities, total_matched: cities.length, showing: cities.length };
}

export function sampleDelivery(city: string, date = '') {
  return { city, checked_date: date, now: new Date().toISOString(), currency: 'LKR',
    available: deliveryFees.has(city), rate: deliveryFees.get(city) ?? 0 };
}

export function sampleOrder(draft: OrderDraft): OrderConfirmation {
  const fee = deliveryFees.get(draft.delivery.city);
  if (fee === undefined || !draft.cart.length) throw new Error('Choose a demo city and a gift.');
  const total = draft.cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  return { order_ref: 'DEMO-1001', checkout_url: '', expires_at: '',
    summary: { items_total: total, delivery_fee: fee, addons_total: 0, grand_total: total + fee, currency: 'LKR' } };
}

export function sampleTracking(number: string): TrackingStatus {
  if (number.toUpperCase() !== 'DEMO-1001') throw new Error('Use DEMO-1001 for sample tracking.');
  return { order_number: 'DEMO-1001', status: 'dispatched', status_display: 'Out for delivery',
    order_date: '2026-06-23', delivery_date: '', amount: '4550', payment_method: 'Demo',
    progress: [{ step: 'Order received', timestamp: '2026-06-23T09:00:00+05:30' },
      { step: 'Dispatched', timestamp: '2026-06-23T11:00:00+05:30' }],
    live_tracking_available: false, has_delivery_photo: false, has_delivery_video: false };
}
