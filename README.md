# Genuine Egypte

> **Official Website, Concierge & Management Platform for Genuine Egypte**  
> Authentic private cultural journeys, luxury 5-star Nile cruises, Dahabiya yachts, Red Sea excursions, and door-to-door private transfers operated by licensed Egyptologists based in Luxor, Egypt.

---

## About Genuine Egypte

**Genuine Egypte** is a local Egyptian tour operator directed by licensed Egyptologists and tourism specialists. Headquartered at **44 Khaled Ibn Al Waleed Street, Luxor, Egypt**, the agency focuses on private, unhurried travel experiences without forced shopping stops or third-party markups.

- **Official Website**: [https://genuineegypte.com/](https://genuineegypte.com/)
- **Live Preview**: [https://genuine-tau.vercel.app/](https://genuine-tau.vercel.app/)
- **Headquarters**: 44 Khaled Ibn Al Waleed Street, Luxor, Egypt
- **WhatsApp & Phone**: `+20 1070335551` · `+20 1022721263`
- **Email**: `info@genuineegypte.com` · `sales@genuineegypte.com`

---

## Key Features & Architecture

- **309 Verified Tours & Experiences**: Private day tours across Cairo, Giza, Luxor, Aswan, Alexandria, Siwa, and Hurghada; 3- to 7-night Nile cruises; traditional Dahabiyas; Red Sea diving/snorkeling trips; and private vehicle transfers (`25` priced vehicle options across `9` major routes).
- **Transparent Pricing & Custom Proposals**:
  - Verified USD starting rates on day tours and vehicle-based private transfers.
  - Multi-day packages and seasonal programs display **"Custom Seasonal Rate"** / **"Quote on Request"** (never misleading `$0` prices).
  - Guest booking inquiries route through `/api/inquiries`, persist to the database, and dispatch instant Telegram & SMTP alerts when configured.
- **Protected Admin Management Hub (`/admin`)**:
  - **Catalog Manager**: Full add, edit, feature toggle, and delete CRUD across all 309 tours with category, destination, search, and pricing filters.
  - **Customer Inquiries Inbox**: Track booking leads (`new`, `contacted`, `confirmed`, `archived`) and review notification delivery status.
  - **Site & Alerts Configuration**: Update live agency phones, emails, WhatsApp, social links, notification recipients, Telegram Chat ID, and SMTP parameters.
  - **Database & Security Tools**: Monitor Supabase key format and row counts (`public.tours`, `public.bookings`, `site_settings`), pull or sync data on demand, copy/download `supabase/schema.sql` and `supabase/seed.sql`, and rotate claimed admin passwords.
- **External Supabase PostgreSQL + Local Fallback**:
  - Connects to your external Supabase project via `@supabase/supabase-js` v2 using server-only secret keys (`SUPABASE_SECRET_KEY` `sb_secret_...` or legacy `SUPABASE_SERVICE_ROLE_KEY`).
  - Automatically falls back to local JSON storage (`data/`, git-ignored with `0o600` file permissions) when Supabase credentials are not configured.
- **Mahmod AI Travel Concierge (`/api/chat`)**: Server-side Gemini proxy grounded in the live Genuine Egypte catalog, pricing policy, and verified travel advice.
- **PWA & Technical SEO**: Installable Progressive Web App (`vite-plugin-pwa`), OpenGraph/Twitter meta tags, Unicode-escaped Schema.org JSON-LD (`TouristTrip`, `Product`, `Offer`, `BreadcrumbList`, `Organization`), dynamic `sitemap.xml`, and `llms.txt` / `llms-full.txt`.

---

## Repository Structure

```text
├── public/                     # Static tour & gallery photography, Web App Manifest, icons, sitemap.xml
├── scripts/
│   ├── generate_supabase_seed.ts # Builds supabase/seed.sql with all 309 tours & default site settings
│   ├── validate_tours.ts         # Validates all 309 IDs, slugs, pricing, and image assets
│   ├── generate_seo_files.ts     # Generates sitemap.xml and robots.txt
│   └── build-llms-full.mjs       # Generates llms.txt and llms-full.txt indices
├── server/
│   ├── adminAuth.ts              # scrypt password hashing, HMAC Bearer tokens, IP rate limiting
│   ├── supabaseClient.ts         # Server-only Supabase client (validates sb_secret_ / service_role keys)
│   ├── toursStore.ts             # Paginated Supabase & local JSON catalog store
│   ├── notifications.ts          # Supabase & local bookings store + Telegram / SMTP dispatchers
│   └── siteSettingsStore.ts      # Live organization contact & social configuration store
├── supabase/
│   ├── schema.sql                # Tables (tours, bookings, admin_config), RLS policies, grants & triggers
│   └── seed.sql                  # Full idempotent SQL seed (309 tours + default admin_config rows)
├── src/
│   ├── components/               # UI components (Navbar, Footer, TourCard, AdminTourFormModal, SEOHead, etc.)
│   ├── context/                  # ToursContext and SiteSettingsContext
│   ├── data/                     # Master catalog (tours.ts), destinations, navigation, reviews, siteSettings
│   ├── pages/                    # Routed views (Home, Tours, Detail, Destinations, Contact, AdminPage, etc.)
│   └── utils/                    # Pricing helpers, client router, and utilities
├── server.ts                     # Express full-stack server (API routes + Vite middleware / dist serving)
├── .env.example                  # Documented server-side environment variables
├── vite.config.ts                # Vite & PWA build configuration
└── package.json                  # Scripts and dependencies
```

---

## Getting Started

### Prerequisites

- **Node.js** 18+ (20+ recommended)
- **npm** (or **bun**)

### 1. Install Dependencies

```bash
git clone https://github.com/tomsardena/Genuine.git
cd Genuine
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env` (for local runs) or add these keys under **Settings → Secrets** in your hosting environment. Never expose server secrets with a `VITE_` prefix.

| Variable | Required | Purpose |
|---|---|---|
| `GEMINI_API_KEY` | For AI Chat | Enables the server-side `/api/chat` Egyptologist concierge |
| `ADMIN_PASSWORD` | Recommended | Enforces a fixed admin password (if omitted, `/admin` offers first-run setup) |
| `ADMIN_SESSION_SECRET` | Recommended | Keeps admin Bearer sessions valid across server restarts |
| `SUPABASE_URL` | For Cloud DB | Your Supabase project URL (`https://<project-ref>.supabase.co`) |
| `SUPABASE_SECRET_KEY` | For Cloud DB | Modern Supabase Secret Key (`sb_secret_...`) — preferred |
| `SUPABASE_SERVICE_ROLE_KEY` | Alternative | Legacy `service_role` JWT (use either this OR `SUPABASE_SECRET_KEY`) |
| `TELEGRAM_BOT_TOKEN` | Optional | Bot token from `@BotFather` for instant booking Telegram alerts |
| `TELEGRAM_CHAT_ID` | Optional | Target chat/group ID for booking Telegram notifications |
| `NOTIFICATION_EMAIL` | Optional | Comma-separated inbox recipients for booking emails |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_SECURE` | Optional | Outbound SMTP transport for HTML booking confirmation alerts |
| `PORT`, `APP_URL`, `DISABLE_HMR` | Optional | Runtime port (`3000`), public URL, and proxy HMR toggle |

### 3. Set Up Supabase (Recommended for Production)

1. Open your **Supabase Dashboard → SQL Editor** and run `supabase/schema.sql` to create `public.tours`, `public.bookings`, and `public.admin_config` with Row Level Security, explicit role grants, and `updated_at` triggers.
2. Seed all **309 tours**, default **site settings**, and default **notification settings** either by:
   - Running `supabase/seed.sql` in the **Supabase SQL Editor** (or `supabase db reset` via CLI), **or**
   - Signing in to `/admin` → **Database & Production** (or the **Supabase** modal) and clicking **Sync All**.

### 4. Run Locally & Build

```bash
# Start full-stack dev server on http://localhost:3000
npm run dev

# Build production bundle (Vite + PWA)
npm run build

# Run production server
NODE_ENV=production npm start
```

---

## Available Scripts

| Command | Description |
|---|---|
| `npm run dev` | Starts Express + Vite middleware server on port `3000`. |
| `npm start` | Runs `server.ts` (serves `dist/` when `NODE_ENV=production`). |
| `npm run build` | Builds the production client bundle and PWA service worker (`dist/`). |
| `npm run lint` | Runs strict TypeScript type-checking (`tsc --noEmit`). |
| `npm run validate:tours` | Validates all `309` tour IDs, slugs, pricing policies, and `1,887` image references. |
| `npm run generate:seed` | Regenerates `supabase/seed.sql` from `src/data/tours.ts` and default site settings. |
| `npm run generate:seo` | Regenerates `sitemap.xml` and `robots.txt`. |
| `node scripts/build-llms-full.mjs` | Rebuilds `llms.txt` and `llms-full.txt`. |

---

## Pricing & Security Principles

1. **Transparent USD Rates**: Day tours list starting rates per adult and private transfers list rates per vehicle (`25` vehicle tiers). Multi-day/custom packages retain `price: null` and display **Quote on Request** rather than `$0`.
2. **Database Security**: `public.tours` grants read-only `SELECT` to `anon`/`authenticated`; `public.bookings` and `public.admin_config` revoke all public API access and are accessed exclusively from `server.ts` using server-side secret credentials.
3. **Auth & Input Hygiene**: Admin sessions live purely in memory (Bearer HMAC tokens), passwords use salted `scrypt`, auth & inquiry routes are rate-limited, and HTML/JSON-LD outputs escape untrusted strings.

---

## License

&copy; Genuine Egypte. All rights reserved. Commercial tour descriptions, brand marks, photography selections, and itinerary layouts are proprietary.
