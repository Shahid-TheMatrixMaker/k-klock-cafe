# K-Klock Cafe — Website & Online Ordering (Portfolio Demo)

A mobile-first cafe website, searchable digital menu, guest online ordering flow, and staff operations dashboard built for **K-Klock Cafe** (Uttara, Dhaka, Bangladesh).

This repository is maintained strictly as a **free portfolio / GitHub showcase**. It runs with **no payment gateway secrets, no API keys, and no billing required**.

---

## Features

- **Editorial Mobile-First Storefront**: Calm, cafe-inspired typography and responsive layout designed to avoid sideways scrolling on phones, with 44px+ touch targets.
- **46-Item Priced Menu (BDT)**:
  - Organized by category (Soup, Starters & Snacks, Salads, Breakfast, Pasta, Rice Bowl, Chicken & Mains, Fish & Seafood, Desserts, Coffee, Mocktails & Water).
  - Real menu pricing in Bangladeshi Taka (`৳`) matching the attached reference menu.
  - Non-orderable in-cafe items (e.g., **Water — As Per MRP**) are clearly labelled and blocked on both client and server.
  - Supports bilingual **English / Bangla (`EN / BN`)** labels.
- **Dhaka Time-of-Day Experience**: Uses `Asia/Dhaka` time for live cafe context and editable opening hours (shown as *"Hours to be confirmed"* until confirmed by staff).
- **Table QR Support**: Supports URLs such as `/menu?table=5` to prefill dine-in table numbers at checkout.
- **Guest Ordering (No Login Required)**:
  - Persistent mobile cart bar, slide-over cart drawer, and full checkout page for **Dine-in**, **Pickup**, and **Delivery**.
  - **5% VAT** calculated automatically on the server and rounded to the nearest taka.
  - Verified example: **Espresso (`৳130`) + Club Sandwich (`৳360`) = Subtotal `৳490`, VAT (5%) `৳24.50`, Total `৳515` (Pickup)**.
- **Private Order Tracking (Zero PII)**:
  - Generates an unguessable 32-character hex tracking token (`/order/:token`).
  - Public tracking documents contain order items, status, and totals only—never customer phone numbers, full names, or street addresses.
- **Table Reservations**: Simple guest reservation form persisted to Firestore.
- **Staff Dashboard (`/admin`)**:
  - Protected by **Google Sign-In** (Firebase Auth) and an owner-managed email allowlist in Firestore (`staffUsers`).
  - Live order queue with optional audio chime, demo manual payment verification buttons, kitchen status updates, printable thermal receipts, menu/price editing, reservation management, sales summary reports, and store settings.

---

## Demo Payment Notice

> **Demo checkout — do not send real money.**

- All checkout payment methods (**bKash (Demo)**, **Nagad (Demo)**, **Bank Transfer (Demo)**, and **Pay at Counter / Cash on Delivery (Demo)**) are shown strictly for **demonstration**.
- **No live payment gateways** are connected. All `BKASH_*` and `NAGAD_*` environment variable checks have been permanently removed/disabled in `src/server/paymentProviders.ts`.
- **No real payment account numbers** are displayed.
- **No PIN, OTP, or password** is ever requested.
- Demo online transfer orders accept any sample Bangladeshi mobile number and demo reference ID (4+ characters, e.g., `DEMO-TRX-001`), reject duplicate demo references, and are labelled **`Payment checking / demo`**.

---

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide React
- **Backend**: Express 4 running on Node.js (with `tsx` in dev), server-side authoritative menu pricing, 5% VAT calculation, rate limiting, and Firestore REST commits
- **Database & Auth**: Firebase Firestore (Spark free tier compatible) & Firebase Authentication (Google Sign-In for staff `/admin`)

---

## How to Run Locally for Free

### Prerequisites
- Node.js 20+ (22 recommended)
- npm

### Steps
1. **Install dependencies**
   ```bash
   npm install
   ```
2. **Environment variables (optional)**
   Copy `.env.example` to `.env` only if you want to set a custom `PORT` or `APP_URL`:
   ```bash
   cp .env.example .env
   ```
   **No secrets, API keys, `BKASH_*`, `NAGAD_*`, or billing setup are required.**
3. **Start the development server**
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000` in your browser.
4. **Type-check and build for production**
   ```bash
   npm run lint
   npm run build
   ```
5. **Run the production server**
   ```bash
   npm start
   ```

## Deploy for Free on Netlify (Static Hosting)

This project includes a preconfigured **`netlify.toml`** so the Vite production build (`dist/`) can be hosted on Netlify's free static tier with **no backend server, no environment variables, no secrets, and no billing required**.

### Netlify Settings
| Setting | Value |
| --- | --- |
| **Build command** | `npm run build` |
| **Publish directory** | `dist` |
| **Node version** | `22` (set in `netlify.toml`) |
| **SPA redirect** | `/*` → `/index.html` (`200`) |
| **Environment variables** | None required |

### Deploy Steps
1. Push this repository to a public GitHub repository (confirm no `.env` file or real secrets are committed).
2. In Netlify, choose **Add new site → Import an existing project → GitHub** and select the repo.
3. Netlify reads `netlify.toml` automatically (`npm run build`, publish `dist`, Node `22`, SPA redirect). Leave environment variables empty.
4. Click **Deploy site**.

### Live-Demo Note (Static Mode)
Because Netlify static hosting does **not** run `server.ts` / Express API routes:
- The **menu and BDT prices** load automatically from bundled local data (`src/data/initialMenu.ts`).
- **Cart, 5% VAT math, demo checkout, order confirmation, order tracking (`/order/:token`), and reservation requests** automatically fall back to **client-side demo mode (`localStorage`)** whenever `/api/*` is unavailable (including Netlify's `404`/`405` or SPA HTML response).
- Demo orders placed on the static site stay **private to that browser** and are clearly labelled **"Local browser demo order — no real money charged"**. Duplicate demo Transaction IDs are also rejected locally.
- On environments where `server.ts` **is** running (such as AI Studio / local `npm run dev` or `npm start`), the existing Express `/api/*` + Firebase Firestore flow continues to work unchanged.

> **Note on Firebase**: This repository includes `firebase-applet-config.json`, which contains standard client-side Firebase Web SDK config (public project/database identifiers, not a server secret). Guest demo browsing, cart, checkout, and tracking on Netlify work even without Firestore writes or authentication. Always review `firestore.rules` before connecting your own Firebase project for live staff `/admin` usage.

---

## Security Highlights

- All order totals, line-item prices, non-orderable checks (`Water`), and 5% VAT rounding are recomputed on the server (`POST /api/orders`).
- Duplicate demo Transaction IDs are rejected via `usedTransactionIds`.
- Guest order tracking (`orderTracking/{token}`) stores zero customer PII.
- Staff routes and database mutations require authenticated Google Sign-In matched against the owner-managed `staffUsers` allowlist in `firestore.rules`.
- No private keys, server secrets, or payment credentials are stored in the repository.

---

## Screenshots

*Placeholder — add screenshots captured from your phone and desktop browser here:*

| View | Screenshot |
| --- | --- |
| Home & Hours | `<!-- docs/screenshots/home.png -->` |
| Mobile Menu & Cart Bar | `<!-- docs/screenshots/menu-mobile.png -->` |
| Demo Checkout | `<!-- docs/screenshots/checkout-demo.png -->` |
| Order Tracking | `<!-- docs/screenshots/order-tracking.png -->` |
| Staff Dashboard (`/admin`) | `<!-- docs/screenshots/admin.png -->` |

---

## Placeholder / Unconfirmed Business Data

Because this is a showcase awaiting final cafe confirmation, the following items are clearly editable in `/admin`:
- Cafe **opening hours** (*"Hours to be confirmed"* until confirmed)
- Cafe **address** confirmation flag
- **Delivery areas & fees** (empty until configured by staff)
- **Payment numbers** (not shown in demo mode)

---

## Future Work

- **Live Payment Gateway Integration (Merchant Credentials Required)**: Official bKash Tokenized Checkout or Nagad Checkout should only be wired up on the backend once the business holds verified merchant agreements, using server-side secret storage and official server-to-server callback verification.
- **Additional Automated Testing**: Add end-to-end Playwright tests on real mobile viewports.
- **Owner Confirmation**: Finalize cafe opening hours, address confirmation, and delivery zones in `/admin`.
