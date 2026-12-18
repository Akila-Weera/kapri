# How a shopping request becomes a product card

The React app has two data sources behind [the same service interface](../app/src/services/api.ts). A standard Vite build selects the browser demo. Starting Vite in live mode selects the Express API.

## A live turn

1. The browser sends a message and recent text history to `POST /api/chat`. The API validates message roles and limits the size of the conversation.
2. [The orchestrator](../lib/agent/orchestrator.ts) supplies Claude with the shopping prompt and six tool definitions. It streams text as it arrives.
3. When Claude requests tools, the server checks each name against the allowed tools. The [MCP client](../lib/kapruka/client.ts) acquires a session on demand and sends JSON-RPC requests. Parallel calls share initialization.
4. Tool results return to Claude with the matching tool-use IDs. The loop stops when the model finishes, the client disconnects or the eight-round limit is reached.
5. The UI consumes server-sent events. A search result creates product cards, while a tracking result can open the tracking panel. Model text renders as plain text. Structured markers identify follow-up suggestions, combinations and occasion reminders.

## Boundaries

| Operation | Entry point |
| --- | --- |
| Categories, search, product details | Read tools in [tools.ts](../lib/agent/tools.ts) |
| City lookup and delivery quote | Read tools and `GET /api/cities`, `POST /api/delivery/check` |
| Order status | Tracking tool and `GET /api/track/:order_number` |
| Order creation | `POST /api/order` after form confirmation, only when explicitly enabled |
| Health | `GET /health` on the local API server |

The checkout route forwards product IDs and quantities to the provider. Client prices do not determine the charge. Payment links must use HTTPS on a Kapruka domain. In the demo, the service computes a sample total in the browser and returns a fictional confirmation. The tracking example is a fixed illustration independent of the demo cart.

## Browser storage and privacy

Chats, tool results, wishlists, cart contents, theme and reminders can persist in browser storage. Checkout drafts use session storage. In live mode, chat text goes to the model provider, tool arguments go to the configured MCP endpoint and confirmed order details can go to Kapruka. Browser speech recognition may use an external speech service. Clear site data to remove saved local sessions.

The public demo uses fixtures. The optional server binds to loopback for individual development. Before operating a shared service, add authentication, per-customer authorization for tracking, isolation of provider sessions, and reliable handling of uncertain order outcomes. Never retry a real checkout blindly after a connection failure.

## Test coverage

The browser walkthrough checks the production demo under `/kapri/`. The automated suite uses mocked Claude streams and MCP calls to exercise tool dispatch, the chat write boundary, repeated tool requests, cart arithmetic and API validation. It does not verify provider availability, live inventory, fulfillment, payment or multilingual response quality.
