// Shared TypeScript types for the Kapruka AI Shopping Agent

export interface Product {
  id: string;
  name: string;
  summary?: string;
  description?: string;
  price: { amount: number; currency: string };
  compare_at_price?: { amount: number; currency: string } | null;
  in_stock: boolean;
  stock_level: 'low' | 'medium' | 'high' | string;
  image_url?: string | null;
  images?: string[];
  category?: { id: string; name: string; slug: string; path?: string };
  variants?: ProductVariant[];
  attributes?: Record<string, string>;
  shipping?: { ships_from: string; ships_internationally: boolean };
  url?: string;
}

export interface ProductVariant {
  id: string;
  name: string;
  sku: string;
  price: { amount: number; currency: string };
  in_stock: boolean;
  stock_level: string;
  attributes?: Record<string, string>;
}

export interface CartItem {
  product_id: string;
  name: string;
  price: number;
  currency: string;
  image_url?: string;
  quantity: number;
  icing_text?: string;
}

export interface CartState {
  items: CartItem[];
  subtotal: number;
  currency: string;
}

export interface WishlistItem {
  product_id: string;
  name: string;
  price: number;
  currency: string;
  image_url?: string;
  in_stock?: boolean;
  addedAt: number;
}

export interface Wishlist {
  id: string;
  name: string;
  items: WishlistItem[];
  createdAt: number;
  updatedAt: number;
}

export interface DeliveryCity {
  name: string;
  aliases: string[];
}

export interface DeliveryCheckResult {
  city: string;
  now: string;
  checked_date: string;
  available: boolean;
  rate: number;
  currency: string;
  reason?: string;
  next_available_date?: string;
  perishable_warning?: string;
}

export interface OrderDraft {
  cart: CartItem[];
  recipient: { name: string; phone: string };
  delivery: {
    address: string;
    city: string;
    location_type: string;
    date: string;
    instructions?: string;
  };
  sender: { name: string; anonymous: boolean };
  gift_message?: string;
  currency: string;
}

export interface OrderConfirmation {
  checkout_url: string;
  order_ref: string;
  summary: {
    items_total: number;
    delivery_fee: number;
    addons_total: number;
    grand_total: number;
    currency: string;
  };
  expires_at: string;
}

export interface TrackingStatus {
  order_number: string;
  status: string;
  status_display: string;
  order_date: string;
  delivery_date: string;
  shipped_date?: string;
  amount: { value: string; currency: string } | string;
  payment_method?: string;
  comments?: string;
  greeting_message?: string;
  special_instructions?: string;
  recipient?: { name: string; phone: string; address: string; city: string };
  progress: Array<{ step: string; timestamp: string }>;
  live_tracking_available: boolean;
  has_delivery_photo: boolean;
  has_delivery_video: boolean;
  items?: Array<{ product_id: string; name: string; quantity: number; selling_price: number }>;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  toolResults?: ToolResult[];
  suggestions?: string[];
  action?: 'checkout' | 'edit-order';
  combos?: string[][]; // each inner array = product IDs that form one combo
}

export interface ToolResult {
  toolName: string;
  data: unknown;
}

export interface SearchProductsResult {
  results: Product[];
  next_cursor?: string | null;
  applied_filters?: Record<string, unknown>;
}

export interface ListCategoriesResult {
  categories: Array<{ name: string; url: string; children?: Array<{ name: string; url: string }> }>;
}

export interface ListDeliveryCitiesResult {
  cities: DeliveryCity[];
  total_matched: number;
  showing: number;
}
