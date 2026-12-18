import 'dotenv/config';
import express, { Request, Response, NextFunction } from 'express';
import { rateLimit } from 'express-rate-limit';
import { runTurnStreaming, ChatMessage } from './agent/orchestrator.js';
import { callTool } from './kapruka/client.js';

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '128kb' }));
app.use('/api', (req, res, next) => {
  if (req.method === 'POST' && !req.is('application/json')) {
    res.status(415).json({ error: 'JSON required' });
    return;
  }
  next();
});

// ─── Rate Limiting ────────────────────────────────────────────────────────────
// Protects Claude API from abuse — 60 chat requests per IP per hour

const chatRateLimit = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests. Please try again later.' },
  skip: () => process.env.NODE_ENV === 'development',
});

// ─── Health Check ─────────────────────────────────────────────────────────────

app.get('/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// ─── POST /api/chat  (SSE streaming) ─────────────────────────────────────────

interface ChatRequest {
  message: string;
  history?: ChatMessage[];
  language?: 'eng' | 'sin' | 'tam';
}

function sendSseEvent(res: Response, event: object): void {
  res.write(`data: ${JSON.stringify(event)}\n\n`);
}

app.post('/api/chat', chatRateLimit, async (req: Request, res: Response) => {
  const { message, history = [], language = 'eng' } = (req.body || {}) as ChatRequest;

  if (!message || typeof message !== 'string' || message.trim().length === 0) {
    res.status(400).json({ error: 'message is required' });
    return;
  }

  if (!Array.isArray(history) || history.some(m => !m || !['user', 'assistant'].includes(m.role) || typeof m.content !== 'string')) {
    res.status(400).json({ error: 'Invalid chat history' });
    return;
  }
  if (!process.env.ANTHROPIC_API_KEY) {
    res.status(503).json({ error: 'Configure the server API key or start the demo.' });
    return;
  }
  const sanitizedMessage = message.trim().slice(0, 2000);
  const sanitizedHistory: ChatMessage[] = history.slice(-30).map((m) => ({
    role: m.role,
    content: String(m.content).slice(0, 2000),
  }));

  // Switch to SSE
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  const abortController = new AbortController();
  res.on('close', () => abortController.abort());

  try {
    const safeLanguage = ['eng', 'sin', 'tam'].includes(language) ? language as 'eng' | 'sin' | 'tam' : 'eng';
    await runTurnStreaming(sanitizedMessage, sanitizedHistory, (event) => {
      if (!res.writableEnded) sendSseEvent(res, event);
    }, abortController.signal, safeLanguage);
  } catch (err) {
    if (!abortController.signal.aborted) {
      console.error('[POST /api/chat] Error:');
      if (!res.writableEnded) sendSseEvent(res, { type: 'error', message: 'Something went wrong. Please try again.' });
    }
  } finally {
    if (!res.writableEnded) res.end();
  }
});

// ─── GET /api/cities ─────────────────────────────────────────────────────────

app.get('/api/cities', async (req: Request, res: Response) => {
  try {
    const query = String(req.query.q || '').slice(0, 50);
    const limit = Math.min(parseInt(String(req.query.limit || '25')), 50);
    const result = await callTool('kapruka_list_delivery_cities', {
      query: query || undefined,
      limit,
      response_format: 'json',
    });
    res.json(JSON.parse(result));
  } catch (err) {
    console.error('[GET /api/cities] Error:');
    res.status(502).json({ error: 'Failed to fetch delivery cities' });
  }
});

// ─── POST /api/delivery/check ─────────────────────────────────────────────────

app.post('/api/delivery/check', async (req: Request, res: Response) => {
  try {
    const { city, delivery_date, product_id } = req.body as {
      city: string;
      delivery_date?: string;
      product_id?: string;
    };
    if (!city || typeof city !== 'string') {
      res.status(400).json({ error: 'city is required' });
      return;
    }
    const result = await callTool('kapruka_check_delivery', {
      city: city.trim(),
      delivery_date: delivery_date || undefined,
      product_id: product_id || undefined,
      response_format: 'json',
    });
    res.json(JSON.parse(result));
  } catch (err) {
    console.error('[POST /api/delivery/check] Error:');
    res.status(502).json({ error: 'Failed to check delivery' });
  }
});

// ─── POST /api/order ─────────────────────────────────────────────────────────

interface CartItem {
  product_id: string;
  quantity: number;
  icing_text?: string;
}

interface OrderRequest {
  cart: CartItem[];
  recipient: { name: string; phone: string };
  delivery: { address: string; city: string; location_type?: string; date: string; instructions?: string };
  sender: { name: string; anonymous?: boolean };
  gift_message?: string;
  currency?: string;
}

const SL_PHONE_REGEX = /^(\+94|0)[0-9]{9}$/;

app.post('/api/order', async (req: Request, res: Response) => {
  try {
    if (process.env.ENABLE_LIVE_ORDERS !== 'true') {
      res.status(403).json({ error: 'Live orders are disabled on this server.' });
      return;
    }
    const body = (req.body || {}) as OrderRequest;

    if (!body.cart || !Array.isArray(body.cart) || body.cart.length === 0) {
      res.status(400).json({ error: 'Cart is required and must not be empty' });
      return;
    }
    if (body.cart.length > 30) {
      res.status(400).json({ error: 'Cart exceeds maximum 30 items' });
      return;
    }
    if (body.cart.some(item => !item || typeof item.product_id !== 'string' || !item.product_id.trim()
        || !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 99)) {
      res.status(400).json({ error: 'Invalid cart item' });
      return;
    }
    if (!body.recipient?.name || typeof body.recipient?.phone !== 'string') {
      res.status(400).json({ error: 'Recipient name and phone are required' });
      return;
    }
    if (!SL_PHONE_REGEX.test(body.recipient.phone.replace(/\s+/g, ''))) {
      res.status(400).json({ error: 'Invalid Sri Lankan phone number format' });
      return;
    }
    if (!body.delivery?.address || !body.delivery?.city || !body.delivery?.date) {
      res.status(400).json({ error: 'Delivery address, city, and date are required' });
      return;
    }
    if (!body.sender?.name && body.sender?.anonymous !== true) {
      res.status(400).json({ error: 'Sender name is required' });
      return;
    }

    const date = body.delivery.date;
    const parsed = new Date(date + 'T00:00:00Z');
    const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Colombo' }).format(new Date());
    if (!Number.isFinite(parsed.valueOf()) || parsed.toISOString().slice(0, 10) !== date || date < today) {
      res.status(400).json({ error: 'Delivery date must be today or in the future' });
      return;
    }

    const result = await callTool('kapruka_create_order', {
      cart: body.cart.map((item) => ({
        product_id: item.product_id,
        quantity: Math.max(1, Math.min(99, item.quantity || 1)),
        icing_text: item.icing_text || undefined,
      })),
      recipient: {
        name: String(body.recipient.name).slice(0, 80),
        phone: body.recipient.phone.trim(),
      },
      delivery: {
        address: String(body.delivery.address).slice(0, 250),
        city: String(body.delivery.city).slice(0, 100),
        location_type: body.delivery.location_type || 'house',
        date: body.delivery.date,
        instructions: body.delivery.instructions
          ? String(body.delivery.instructions).slice(0, 250)
          : undefined,
      },
      sender: {
        name: body.sender.anonymous ? 'Anonymous' : String(body.sender.name).slice(0, 80),
        anonymous: body.sender.anonymous || false,
      },
      gift_message: body.gift_message ? String(body.gift_message).slice(0, 300) : undefined,
      currency: body.currency || 'LKR',
      response_format: 'json',
    });

    const order = JSON.parse(result);
    const payment = new URL(order.checkout_url);
    if (payment.protocol !== 'https:' || !/(^|\.)kapruka\.com$/i.test(payment.hostname)) {
      throw new Error('Unexpected payment destination');
    }
    res.json(order);
  } catch (err) {
    res.status(502).json({ error: 'Could not confirm the order. Check its status before retrying.' });
  }
});

// ─── GET /api/track/:order_number ─────────────────────────────────────────────

app.get('/api/track/:order_number', async (req: Request, res: Response) => {
  try {
    const orderNumber = String(req.params.order_number || '').trim().slice(0, 40);
    if (!orderNumber || orderNumber.length < 4) {
      res.status(400).json({ error: 'Valid order number is required' });
      return;
    }
    const result = await callTool('kapruka_track_order', {
      order_number: orderNumber,
      response_format: 'json',
    });
    res.json(JSON.parse(result));
  } catch (err) {
    console.error('[GET /api/track] Error:');
    res.status(502).json({ error: 'Order not found or tracking unavailable.' });
  }
});

// ─── Error Handler ─────────────────────────────────────────────────────────────

app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof SyntaxError) {
    res.status(400).json({ error: 'Invalid JSON' });
    return;
  }
  console.error('[Server] Unhandled error');
  res.status(500).json({ error: 'Internal server error' });
});

export default app;
