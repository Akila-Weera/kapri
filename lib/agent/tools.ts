// Anthropic tool definitions for all Kapruka MCP tools

import type { Tool } from '@anthropic-ai/sdk/resources/messages.js';

export const kaprukaTools: Tool[] = [
  {
    name: 'kapruka_list_categories',
    description:
      'List top-level Kapruka product categories. Use when the user wants to browse or when a search query is too vague.',
    input_schema: {
      type: 'object',
      properties: {
        depth: {
          type: 'integer',
          description: 'Sub-category levels to include: 1 or 2. Default 1.',
        },
        response_format: {
          type: 'string',
          description: "Always pass 'json'.",
        },
      },
      required: [],
    },
  },
  {
    name: 'kapruka_search_products',
    description:
      'Search Kapruka.com products by keyword with optional filters. Use this to find products matching user intent. Always pass response_format="json".',
    input_schema: {
      type: 'object',
      properties: {
        q: {
          type: 'string',
          description: 'Search query (e.g. "birthday cake", "roses", "chocolates"). Min 3 characters.',
        },
        category: {
          type: 'string',
          description: "Optional category filter (e.g. 'Birthday', 'Cakes', 'Flowers').",
        },
        limit: {
          type: 'integer',
          description: 'Number of results (1–50). Default 10.',
        },
        currency: {
          type: 'string',
          description: 'Price currency: LKR, USD, GBP, AUD, CAD, EUR. Default LKR.',
        },
        min_price: {
          type: 'number',
          description: 'Minimum price filter (inclusive).',
        },
        max_price: {
          type: 'number',
          description: 'Maximum price filter (inclusive).',
        },
        in_stock_only: {
          type: 'boolean',
          description: 'Restrict to in-stock items only.',
        },
        sort: {
          type: 'string',
          description: "Sort order: 'relevance', 'price_asc', 'price_desc', 'newest', 'bestseller'.",
        },
        response_format: {
          type: 'string',
          description: "Always pass 'json'.",
        },
      },
      required: ['q'],
    },
  },
  {
    name: 'kapruka_get_product',
    description:
      'Fetch full details for a single Kapruka product by ID. Use when the user selects a specific product.',
    input_schema: {
      type: 'object',
      properties: {
        product_id: {
          type: 'string',
          description: "Kapruka product ID (e.g. 'cake00ka002034').",
        },
        currency: {
          type: 'string',
          description: 'Price currency: LKR (default), USD, GBP, AUD, CAD, EUR.',
        },
        response_format: {
          type: 'string',
          description: "Always pass 'json'.",
        },
      },
      required: ['product_id'],
    },
  },
  {
    name: 'kapruka_list_delivery_cities',
    description:
      'List or search Sri Lankan cities Kapruka delivers to. Use for city autocomplete or to find canonical city names before checkout.',
    input_schema: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description: 'Partial city name (e.g. "colombo", "kandy").',
        },
        limit: {
          type: 'integer',
          description: 'Max cities to return (1–50). Default 25.',
        },
        response_format: {
          type: 'string',
          description: "Always pass 'json'.",
        },
      },
      required: [],
    },
  },
  {
    name: 'kapruka_check_delivery',
    description:
      'Check whether Kapruka can deliver to a city on a given date and at what rate. Also flags freshness warnings for cakes and flowers.',
    input_schema: {
      type: 'object',
      properties: {
        city: {
          type: 'string',
          description: "Canonical city name (e.g. 'Colombo 03', 'Galle', 'Kandy').",
        },
        delivery_date: {
          type: 'string',
          description: 'Target delivery date in YYYY-MM-DD format (Sri Lanka time).',
        },
        product_id: {
          type: 'string',
          description: 'Optional product ID — adds perishable warning for cake/flower/combo items.',
        },
        response_format: {
          type: 'string',
          description: "Always pass 'json'.",
        },
      },
      required: ['city'],
    },
  },
  {
    name: 'kapruka_track_order',
    description:
      "Look up status and delivery progress for a Kapruka order using the order number from the customer's confirmation email.",
    input_schema: {
      type: 'object',
      properties: {
        order_number: {
          type: 'string',
          description: "Kapruka order number (e.g. 'VIMP34456CB2'). NOT the order_ref from create_order.",
        },
        response_format: {
          type: 'string',
          description: "Always pass 'json'.",
        },
      },
      required: ['order_number'],
    },
  },
];
