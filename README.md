# Kapri

A conversational gift shopping assistant for Kapruka, built by [Akila Kavinda Weerathunga](https://github.com/Akila-Weera) for the **Kapruka Agent Challenge 2026**.

Ask for a birthday gift within a budget, compare the results, personalize a cake and review delivery costs in one conversation. Kapri uses Claude to interpret requests and the Model Context Protocol (MCP) to retrieve catalog and delivery information.

**[Try the browser demo](https://akila-weera.github.io/kapri/)** · [Run locally](#run-locally) · [Screenshots](#screenshots) · [Agent design](docs/architecture.md) · [Contributing](CONTRIBUTING.md)

![Kapri displaying four sample birthday gifts priced below LKR 5,000 with wishlist and cart controls](docs/screenshots/discovery.png)

## Try a shopping conversation

The default demo uses a small, fictional catalog and rule-based replies. It runs entirely in the browser with simulated delivery, checkout and tracking. No API keys are needed.

1. Enter **Show me birthday gifts under LKR 5,000**. Compare four options and save a favorite using the heart icon.
2. Ask for **cakes**, then **under 4,500**. Open the raspberry cake and add an icing message.
3. Add a gift to the cart. Choose **Proceed to Delivery** and use the prefilled fictional details. Try Colombo, Kandy, Galle or Jaffna.
4. Review the total and complete the simulated checkout. Ask **Where’s my order?** to see the fixed tracking example `DEMO-1001`.

Prices, product images, delivery fees and tracking events in this walkthrough are illustrative. The sample catalog recognizes a limited set of categories, budgets and follow-ups. Live mode uses the original Claude and Kapruka integration.

## Screenshots

These captures come from the demo build. Select any image to see it at full resolution.

| Start a conversation | Personalize a gift |
| --- | --- |
| [![Welcome screen with six prompts](docs/screenshots/welcome.png)](docs/screenshots/welcome.png) | [![Chocolate cake details with icing text and quantity controls](docs/screenshots/cake.png)](docs/screenshots/cake.png) |
| **Review the cart** | **Check delivery and total** |
| [![Roses and chocolates in the cart](docs/screenshots/cart.png)](docs/screenshots/cart.png) | [![Demo checkout with fictional details and a gift message](docs/screenshots/checkout.png)](docs/screenshots/checkout.png) |

<details>
<summary>Mobile layout in light mode</summary>

<img src="docs/screenshots/mobile.png" alt="Two-column product results in light mode on a phone" width="320">

</details>

## Run locally

Use Node.js 22.12 or newer and npm. The API and React app have separate lockfiles.

```sh
git clone https://github.com/Akila-Weera/kapri.git
cd kapri
npm ci
npm ci --prefix app
npm run dev
```

Open [localhost:5173](http://localhost:5173). The demo supports dark and light themes, saved chats, wishlists, cart quantities and cake inscriptions. Voice input depends on browser support and microphone permission.

## Run the live agent locally

Copy `.env.example` to `.env` at the repository root. Set `ANTHROPIC_API_KEY` there, then run these commands in separate terminals.

```sh
npm run dev:api
```

```sh
npm run dev:live
```

Open the URL printed by Vite. The development proxy forwards `/api` to the local Express server on port 3000. The live agent needs an accessible Kapruka MCP service and a Claude model available to your account. Provider usage may incur charges. The live integration depends on the challenge API contract and has been tested here with mocked providers.

| Server setting | Purpose |
| --- | --- |
| `ANTHROPIC_API_KEY` | Required for live chat. Keep it in the root environment. |
| `ANTHROPIC_MODEL` | Defaults to `claude-sonnet-4-6`. |
| `KAPRUKA_MCP_URL` | Defaults to the challenge endpoint at `https://mcp.kapruka.com/mcp`. |
| `ENABLE_LIVE_ORDERS` | Defaults to disabled. Setting this to `true` allows the checkout API to create a real order. |

The model can request six read operations. The separate checkout route validates a submitted order and requires the server switch above. The live server is designed for local development. It has no user authentication or customer ownership checks for tracking.

## How Kapri works

```mermaid
flowchart LR
  UI[React chat and cart] -->|Demo| Sample[Local sample catalog]
  UI -->|Live chat| API[Express]
  API --> Agent[Claude tool loop]
  Agent -->|Read tools| MCP[Kapruka MCP]
  MCP -->|Product and delivery data| Agent
  Agent -->|Server-sent events| UI
  UI -->|Confirmed checkout| Guard[Order validation and server switch]
  Guard -->|When enabled| MCP
```

The chat streams text and structured tool results separately. React builds product cards from the returned data. Shoppers can compare options and edit a cart while the conversation stays visible. The live prompt includes guidance for English, Sinhala, Tamil and mixed-language requests. See the [architecture and data flow](docs/architecture.md) for tool boundaries and storage details.

## Verification

| Command | What it checks |
| --- | --- |
| `npm run typecheck` | Server and React TypeScript |
| `npm test` | Catalog filters, cart arithmetic, tool dispatch, API validation and order safeguards |
| `npm run build` | Static demo in `app/dist` |
| `npm run screenshots` | Browser walkthrough and six PNG captures in `docs/screenshots` |

Run `npx playwright install chromium` once before the screenshot script, or use `CHROME_CHANNEL=chrome npm run screenshots` with installed Chrome. Build first. The script serves the demo at a project subpath and checks for unexpected API calls.

## Project history and credits

I built the original challenge entry in June and July 2026. This December 2026 edition adds a self-contained sample catalog, reproducible screenshots, tests and a local development guide.

Kapri is an independent challenge project. Kapruka branding belongs to its respective owners. The mascot, icons and sound effects come from the original challenge build. The four sample product images were generated for this edition. See [credits](docs/credits.md) for media details.
