# Look In — Online Store v1 Spec

Status: In development since 2026-11-28 · Progress in [PROGRESS.md](PROGRESS.md)

---

## 1. What we're building and why

Look In is a kurti shop that is opening a store and building its online presence. Right now it doesn't sell on Amazon or Flipkart. Version 1 gives them their own website where customers can browse kurtis, pay online (or by COD where allowed) and check their order status. The owner manages products and orders from a dashboard that works on a phone.

**Expected volume at launch:** about 5–6 orders a month. Every decision below assumes that volume. The aim is a store that looks trustworthy and is easy to order from, while operations stay manual and simple.

### Goals for version 1
1. A customer can go from an Instagram link to a paid order in under 2 minutes, on a phone, without creating an account.
2. The owner can add a new kurti (photos, sizes, stock, price) from a phone in under 5 minutes.
3. The owner can see every order, change its status and message the customer on WhatsApp in one tap.
4. A customer can check their order status without messaging the shop.
5. Running costs stay close to zero (see §12).

### Not in version 1 (on purpose)
Customer accounts and login · reviews · wishlist · coupons and discount codes · search box (the catalogue is small, so filters are enough) · courier integration (Shiprocket etc.) · automatic shipping-rate or pincode-serviceability checks · email marketing and newsletter · GST invoice generation (see open question Q6) · multiple languages · emails or SMS to customers · automated tests (they come after version 1, see §2).

---

## 2. How we work on this project

| When | Rule |
|---|---|
| Before writing **any** code | Use the **`ponytail`** skill and follow it: the smallest change that fully solves the task, no speculative abstractions, no extra dependencies. |
| Design and colour work | Use **`impeccable`** and **taste-skill** (`Leonxlnx/taste-skill`). The design direction is in §4. |
| After version 1 is complete | Run **`tdd-build-break-fix`** to find gaps: unit and integration tests, then adversarial QA and a security review. Not during version 1. |

---

## 3. Stack

| Layer | Choice | Notes |
|---|---|---|
| Framework | **Next.js** (App Router, TypeScript) | Server Components for the storefront; Route Handlers and Server Actions for checkout and admin |
| Styling | Tailwind CSS (installed properly, not the CDN) | Shop styles and tokens in `src/app/(store)/store.css` |
| Database, auth, files | **Supabase** | Postgres with Row Level Security, Supabase Auth (admin only), Storage (product photos) |
| Payments | **Razorpay** (Standard Checkout) | UPI, cards, netbanking, wallets. COD handled by our own code |
| Hosting | Vercel (see Q1: the free plan doesn't allow commercial use) | |
| Email to owner | Resend (free tier) | Only to alert the owner about a new order (see §7.4) |

**Environment variables:**
`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (server only), `NEXT_PUBLIC_RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` (server only), `RAZORPAY_WEBHOOK_SECRET` (server only), `RESEND_API_KEY`, `NEXT_PUBLIC_SITE_URL`.

---

## 4. Design direction

**Base** (2026-11-29, replaces the Astral Threads style): the theme board in [docs/brand](docs/brand/theme-board.webp). Ivory and champagne grounds, deep rose headings and pill buttons, a lotus-and-silk hero, Playfair Display headings with Montserrat text. Details are in [DESIGN.md](DESIGN.md); tokens are at the top of `src/app/(store)/store.css`. The client has not approved the built page yet.

**Must have:**
1. **Product photos stay in full colour.** The page around them stays quiet so the kurti colours stand out.
2. **No stand-in or AI photos of products or people at launch.** Until real photos arrive, show labelled placeholder tiles. Each label says which photo belongs there. (The lotus artwork supplied with the theme board is decoration.) For the demo, at the owner's request (2026-11-29), the hero shows the demo products' photos, and the packing, folded fabrics and print pictures are AI-made; all are replaced before launch.
3. No invented reviews, discounts, journal posts or community claims.
4. No wishlist, account, search or newsletter form. Instagram and WhatsApp buttons instead.
5. Build for phones first. Most traffic will come from Instagram on mobile.

**Accessibility minimum:** text contrast at WCAG AA, visible keyboard focus, alt text on every product image (filled in from product name + colour if the owner leaves it blank), touch targets at least 44px, and support for reduced motion.

---

## 5. Sitemap

### Storefront
| Route | Page |
|---|---|
| `/` | Home |
| `/shop` | All kurtis, with filters |
| `/shop?category=…` | Filtered by category, using the same page |
| `/category/[slug]` | One category on its own page, the one search engines are given |
| `/llms.txt` | Plain summary of the shop for AI assistants |
| `/blog` · `/blog/[slug]` | Kurti guides, from the files in `content/blog` (only published ones on the live site) |
| `/product/[slug]` | Product detail |
| `/cart` | Cart (also opens as a side drawer from the nav) |
| `/checkout` | Customer details and payment |
| `/order/[orderNumber]` | Order confirmation and status (needs the phone number, see §7.5) |
| `/track` | Track an order (order number + phone) |
| `/size-guide` | Size chart |
| `/about` | About Look In / the shop |
| `/contact` | Shop address, WhatsApp, phone, email, map |
| `/policies/terms` · `/policies/privacy` · `/policies/refund-exchange` · `/policies/shipping` | **Razorpay requires these before it activates the account** |

### Admin (`/admin`, login required)
| Route | Page |
|---|---|
| `/admin/login` | Email + password login (Supabase Auth) |
| `/admin` | Dashboard |
| `/admin/orders` · `/admin/orders/[id]` | Order list and order detail |
| `/admin/products` · `/admin/products/new` · `/admin/products/[id]` | Product list, add product, edit product |
| `/admin/categories` | Categories |
| `/admin/settings` | Shop settings |

---

## 6. Storefront features

### 6.1 Home
1. Menu (an announcement bar shows only when its text says something the services bar doesn't)
2. Hero: headline, "Shop new arrivals", then seven photo cards in five columns, on the lotus artwork
3. New arrivals: the 8 newest active products, or a "coming soon" block
4. Categories: cards for up to 3, chosen at `/admin/categories`
5. Ordering ("Packed by our own hands")
6. Fabric guide (general facts about fabrics, no sourcing claims)
7. Featured piece: the newest product, once there are 5 or more
8. Services (from settings; tracking and WhatsApp lines hide until they work)
9. Questions (the exchange answer shows once the placeholder text is replaced)
10. "See it first": WhatsApp and Instagram buttons once filled in
11. Footer

Sections 2, 6 and 7 have their text in the code, not in admin settings. `public/images/ref` holds reference photos shown only in development. Documents from the earlier design are in `docs/old-sutar`.

### 6.2 Shop (`/shop`)
- Product grid: 2 columns on mobile, 4 on desktop
- Filters: **Size**, **Colour**, **Category**, **Price** (low→high, high→low, newest). Filters are stored in the URL so a filtered view can be shared
- Card: photo (the second photo shows on hover on desktop), name, colour, price, strikethrough original price if set, "Sold out" badge when every size is at 0 stock
- Products with no stock still show, after the in-stock ones. Inactive products are hidden

### 6.3 Product page (`/product/[slug]`)
- Photo gallery: swipeable on mobile, tap to zoom
- Name, price (+ strikethrough original price), colour name with a colour swatch
- **Size selector**: sizes with no stock appear disabled with a line through them. A "Size guide" link opens the chart in a popup
- "Only N left" message when stock for the chosen size is 3 or fewer
- COD badge ("Cash on Delivery available") only when the product allows COD
- Add to cart (asks for a size first) and "Ask on WhatsApp" (opens WhatsApp with the product name and link already typed)
- Details: description, fabric, care instructions, fit notes
- Short exchange-policy text with a link to the full policy
- Open Graph tags (first photo, name, price) so links preview properly in Instagram and WhatsApp DMs

### 6.4 Cart
- Stored in `localStorage`. No login
- Line items: photo, name, size, quantity (limited to available stock), price, remove
- Shows subtotal, shipping (from settings) and total
- Prices and stock in the cart are only a preview. **The server checks everything again at checkout** (§7.1)

### 6.5 Checkout (`/checkout`)
Single page, as short as possible:
- Name\*, mobile number\* (10-digit Indian number), email (optional, used only for Razorpay's receipt), address line 1\*, address line 2, city\*, state\* (dropdown), pincode\* (6 digits)
- Payment method: **Pay online** (default) or **Cash on Delivery**. COD is selectable only if **every** item in the cart allows COD; otherwise it's disabled with the reason shown
- Order summary, then the "Pay ₹X" or "Place COD order" button
- Optional order notes (e.g. "gift, no invoice")

### 6.6 Order confirmation (`/order/[orderNumber]`)
- "Order placed", order number in large text, items, total, payment method, shipping address
- "Save your order number" message plus a button to save it as a WhatsApp message to yourself
- WhatsApp button to the shop with the order number already typed

### 6.7 Track order (`/track`)
- Inputs: order number + mobile number. Both must match, so strangers can't look up orders by guessing numbers
- Shows a status timeline (Placed → Packed → Shipped → Delivered, or Cancelled), courier name and tracking number/link if the owner added them, items, and a WhatsApp button

---

## 7. Orders and payments

### 7.1 Placing an order (server-side, both payment methods)
1. The browser sends `{ items: [{variantId, qty}], customer, address, paymentMethod }` to the checkout endpoint.
2. The server **loads prices and stock from the database**. It never trusts prices sent by the browser. It checks:
   - every variant exists, its product is active, and it has enough stock
   - COD is allowed only if every product allows it **and** the shop-wide COD switch (admin Home) is on
   - all fields are present and valid (phone, pincode; no hidden characters, sensible lengths)
3. The server works out subtotal + shipping = total, in **paise (whole numbers)**, and creates the `orders` and `order_items` rows. Each item keeps a **copy** of its name, size and price at the time of purchase.

Ordering is switched on with `CHECKOUT_OPEN=yes`; otherwise there is no cart and checkout says it is coming soon. One phone number can place 5 orders an hour; unpaid attempts don't count against the customer (they are limited to 10 an hour per visitor and number). Each checkout attempt carries its own id, so sending it again (a lost connection, a closed payment window) returns the order already made instead of making another. After an order the customer lands on its order page (§6.6).

### 7.2 Paying online (Razorpay)
1. After step 7.1, the server creates a Razorpay Order (`amount` in paise, `receipt` = our order number), saves `razorpay_order_id`, and sets `payment_status = pending`.
2. The browser opens Razorpay Checkout with that order ID, filled in with the customer's name and phone.
3. When payment succeeds, the browser sends `razorpay_payment_id`, `razorpay_order_id` and `razorpay_signature` to the verify endpoint. The server **checks the HMAC-SHA256 signature** with `RAZORPAY_KEY_SECRET`. If it's valid, in one transaction it sets `payment_status = paid` and `status = placed`, and reduces stock (§7.3).
4. **Webhook backup:** `/api/razorpay/webhook` receives `payment.captured`, after checking the signature with `RAZORPAY_WEBHOOK_SECRET`. It does the same thing as step 3 and is **safe to receive twice**: if the order is already paid, it does nothing, unless it is a *different* payment, which flags the order **"Paid twice"**. This covers customers who close the tab before step 3 finishes. Razorpay must be set to **capture payments automatically**.
5. Failed or abandoned payments: the order stays `payment_status = pending` and only shows in the admin under a "Payment pending" filter. Its stock is not reduced. These orders are never shown to the customer as placed.

### 7.3 Stock
- Stock is reduced **when payment is confirmed** (online) or **when the order is placed** (COD), using a single Postgres function that does `UPDATE … SET stock = stock - qty WHERE stock >= qty` for each item.
- A cash order is accepted only if every item is still in stock; otherwise nothing is placed and the customer is told.
- If an online payment succeeds but stock has run out in the meantime (very unlikely at this volume), the order is still accepted and marked **"Needs attention: oversold"** in the admin, so the owner can contact the customer or refund them manually from the Razorpay dashboard.
- Cancelling an order in the admin offers a "Restock items" checkbox, ticked by default. If stock was left out, the cancelled order offers "Return stock to the shop". Cancelling is refused if the order or its payment changed since the page was opened.

### 7.4 New order alert to the owner
At this volume the owner won't check the dashboard every day, so every confirmed order can send the owner an **email** through Resend: order number, items, total, payment method, and a link to the admin page. (A WhatsApp alert would need the WhatsApp Business API, which is out of scope for version 1.)

- Controlled by an **"Order alert emails" switch in admin settings, off by default**.
- Alert address: `adishshah2299@gmail.com`, editable in settings.
- If the switch is off or Resend isn't configured, the order still goes through. The alert is never allowed to block checkout.

### 7.5 Order status
```
pending_payment ──(paid)──▶ placed ──▶ packed ──▶ shipped ──▶ delivered
       │                       │          │          │
       └──(abandoned)          └──────────┴──────────┴──▶ cancelled
COD orders start at "placed".
```
- Only the owner changes status, manually. When marking an order **shipped**, the owner can enter the courier name, a tracking number and an optional tracking link.
- `payment_status`: `pending` · `paid` · `cod_pending` · `cod_collected` · `refunded`. Refunds happen in the Razorpay dashboard; the owner then marks the order "Refunded" in our admin.
- Order number format: `LI-1001`, `LI-1002`, … from a Postgres sequence.
- The order page and the track page require **order number + phone number** together.

---

## 8. Admin

**Access:** Supabase Auth, email + password. Only users listed in `admin_users` can get into `/admin`. This is checked in middleware **and** enforced by Row Level Security. There is no public sign-up; the owner's account is created manually.

**Layout:** designed for a phone first, with bottom tabs (Dashboard · Orders · Products · Settings) on mobile and a sidebar on desktop.

### 8.1 Dashboard
- This month: number of orders, revenue (paid + COD collected), orders still to ship
- "Needs action" list: orders in `placed` or `packed`, oversold orders
- Low stock: sizes with 2 or fewer left

### 8.2 Orders
- List with filters: To ship (placed + packed) · Shipped · Delivered · Cancelled · Payment pending · All. Search by order number or phone
- Row: order number, customer name, total, payment method, status, date
- Detail page: items with photos, customer details, address (with a **copy address** button for courier labels), payment info (Razorpay payment ID linked to the Razorpay dashboard), status buttons, courier/tracking fields, internal notes
- **WhatsApp the customer**: opens `wa.me/91XXXXXXXXXX` with a template message for the current status, e.g. "Hi {name}, your Look In order {LI-1003} has been shipped via {courier}. Tracking: {link}"

### 8.3 Products
- List: photo, name, price, total stock, active switch
- Add/edit form:
  - Name, URL slug (created from the name, editable), description, fabric, care instructions, fit notes
  - Category (picked from a list the owner manages in settings), colour name + colour swatch
  - Price, optional original price for a strikethrough
  - **Sizes and stock**: one row per size, stock count for each. New products start with a generic size list (XS · S · M · L · XL · XXL · 3XL); the owner can add, rename or remove sizes for each product
  - **Size chart**: each product starts with the generic default chart from settings. The owner can edit it for that product (rows = sizes, columns = measurements such as bust, waist, length) or keep the default
  - **COD available** switch (default **off**)
  - Photos: upload up to 8, reorder with arrow buttons or "Make main" (dragging is unreliable on phones), the first is the main photo. Photos are resized in the browser to a maximum of 1600px before upload
  - Active switch: hidden products don't appear in the store but stay in past orders
- Deleting is a soft delete (`is_active = false`), so past orders never lose their product.

### 8.3a Homepage design (`/admin/design`)
Six homepage designs: Classic and five others ([DESIGN.md](DESIGN.md)). **Preview** opens one at `/preview/<name>` (kept out of search) without changing anything; **Use this layout** makes it live (`settings.home_layout`).

The shop-wide **cash on delivery switch** is on the admin Home page.

### 8.4 Settings (one row in the `settings` table)
Shop name, WhatsApp number, contact phone/email, shop address, announcement bar text, service strip text (4 items), shipping fee, free-shipping threshold, the 3 home-page categories, Instagram URL, default size chart, order alert emails switch (off by default) + alert email address, exchange/return policy text.

**Categories** are managed at `/admin/categories` (add, rename, reorder, delete, choose the 3 home-page ones). Launch with the categories most kurti stores use: **Anarkali · Straight · A-line · Kurti Sets · Festive · Daily Wear**.

**Placeholder values until the client confirms (see [ASK.md](ASK.md)):** shipping fee ₹0, free-shipping threshold off, a generic 7-day size-exchange policy marked as placeholder text.

---

## 9. Data model (Supabase Postgres)

All money is stored in **paise** (`integer`). All tables have `created_at timestamptz default now()`.

```sql
categories      (id uuid pk, name text, slug text unique, position int,
                 show_on_home bool default false)

products        (id uuid pk, slug text unique, name text, description text,
                 fabric text, care text, fit_notes text,
                 category_id uuid fk → categories,
                 colour_name text, colour_hex text,
                 price int not null, compare_at_price int null,
                 size_chart jsonb null,          -- null = use default from settings
                 cod_available bool default false,
                 is_active bool default true, updated_at timestamptz)

product_images  (id uuid pk, product_id uuid fk, storage_path text,
                 alt text, position int)

product_variants(id uuid pk, product_id uuid fk, size text,
                 stock int not null default 0 check (stock >= 0),
                 position int, unique(product_id, size))

orders          (id uuid pk, order_number text unique,      -- LI-1001
                 customer_name text, phone text, email text null,
                 address_line1 text, address_line2 text, city text,
                 state text, pincode text, notes text,
                 payment_method text check in ('online','cod'),
                 payment_status text,                        -- §7.5
                 status text,                                -- §7.5
                 subtotal int, shipping_fee int, total int,
                 razorpay_order_id text unique null,
                 razorpay_payment_id text null,
                 courier_name text, tracking_number text, tracking_url text,
                 needs_attention text null,                  -- e.g. 'oversold'
                 admin_notes text, updated_at timestamptz)

order_items     (id uuid pk, order_id uuid fk, product_id uuid fk,
                 variant_id uuid fk, product_name text, size text,
                 colour_name text, image_path text,
                 unit_price int, qty int check (qty > 0))

admin_users     (user_id uuid pk fk → auth.users)

settings         (id int pk check (id = 1), … public fields from §8.4 …)
private_settings (id int pk check (id = 1), order_alerts_enabled bool, alert_email text)
```

**Storage:** a public bucket `product-images`. Only admins can upload or delete.

**Database functions:**
- `confirm_order(order_id, payment_id)`: in one transaction, marks the order placed (paid or COD) and reduces stock. If any item is short, a COD order is refused whole and a paid one is flagged `oversold`. Safe to call twice. A payment arriving for a cancelled order is flagged `paid_after_cancel`
- Order numbers come from a sequence, as the column default

The schema lives in `supabase/migrations/` and is checked by `npm run test:db`.

---

## 10. Security

- **Row Level Security on every table.** Anyone can *read* active products, images, variants, categories and public settings (alert settings are in a separate private table). Anyone can *write* nothing. Orders are never readable by the public client; the order and track pages read through server code that checks order number + phone.
- All checkout and admin writes run on the server. The service-role key is used only in server code and never shipped to the browser.
- Razorpay: the checkout signature and the webhook signature are both checked, and amounts always come from the database.
- Every form input is validated on the server (one schema library, e.g. zod). Phone and pincode use strict formats.
- Rate limits on `/track` and checkout (a simple per-IP limit) to block guessing and spam.
- Admin login uses Supabase Auth. The owner account needs a strong password.
- The full security review and adversarial testing happen in the post-v1 TDD pass (§2).

---

## 11. SEO and sharing
- Page title, description and Open Graph image for each product and category page (link previews in Instagram and WhatsApp matter most)
- `sitemap.xml` and `robots.txt` (`/admin`, `/checkout`, `/order` blocked from indexing)
- Product structured data (JSON-LD `Product` with `Offer`)
- Images through `next/image`. Target a Lighthouse mobile score of 85+ on home and product pages
- Each category with kurtis has its own page, `/category/<slug>`; filtered shop views all point at `/shop` (canonical)
- Every public page has one canonical address. Search and AI crawlers are sent the finished page, with title, description and content in one piece (`htmlLimitedBots`). Product, category and guide pages are not built ahead of time: doing so crashed navigation just after an admin save
- Structured data: the shop and website on every shop page, questions on the home page, breadcrumbs, product lists and products (price, stock, fabric, sizes, shipping fee once set)
- For AI answer engines (AEO / GEO / LLMO): answers on the home page built from shop data, and a plain summary at `/llms.txt` (a proposed convention that search companies have not committed to reading)
- Nothing is claimed that the shop's data doesn't say: no ratings, reviews, delivery times or invented text
- Search Console and Bing ownership codes: `GOOGLE_SITE_VERIFICATION`, `BING_SITE_VERIFICATION`

---

## 12. Running costs (to confirm with the client)
| Item | Cost | Note |
|---|---|---|
| Supabase | Free tier | **Free projects pause after about 7 days with no activity.** At this volume that can happen. Either a scheduled job pings it daily, or upgrade to Pro (~$25/mo) later |
| Hosting | Vercel Hobby (free) **during development** | Hobby doesn't allow commercial sites, so decide before going live (see [ASK.md](ASK.md)) |
| Razorpay | No monthly fee | About 2% per online payment (check current rates). Needs business KYC |
| Resend | Free tier | Owner alerts only |
| Domain | ~₹800–1,500/yr | After v1 or in v2. Use the `*.vercel.app` URL until then |

---

## 13. Launch checklist
- [ ] Razorpay account KYC approved, using the live website with policy pages
- [ ] Live Razorpay keys and webhook set up; one real ₹1 payment made and refunded
- [ ] A COD order placed end to end
- [ ] Domain connected, HTTPS working, `NEXT_PUBLIC_SITE_URL` set
- [ ] Owner admin account created and the owner trained (add a product, ship an order) on their own phone
- [ ] At least 10 real products with real photos
- [ ] Policy pages filled in with the client's actual policies
- [ ] Order alert emails tested (if the switch is turned on)
- [ ] Every photo placeholder filled with a real photo, and unused images removed from `public/images`
- [ ] Every placeholder in [ASK.md](ASK.md) replaced with the client's real answer

---

## 14. Milestones
| # | Milestone | Done when |
|---|---|---|
| M0 | Setup | Next.js repo, Supabase project, schema + RLS + functions, Razorpay test keys, deployed to staging |
| M1 | Design system + home | Design tokens, nav, footer, announcement bar, home page with real content (§4) |
| M2 | Admin: products | Owner can log in and add or edit products with photos and stock per size from a phone |
| M3 | Catalogue | Shop page with filters and product page with sizes, stock and COD badge, reading real data |
| M4 | Cart + checkout | Cart, checkout, Razorpay (test mode) + webhook, COD, stock reduction, owner email |
| M5 | Admin: orders + tracking | Order list and detail, status changes, WhatsApp templates, dashboard, `/track`, order page |
| M6 | Content + launch | Policy pages, About, Contact, size guide, SEO/OG, launch checklist, switch to live Razorpay |
| Post-v1 | Hardening | `tdd-build-break-fix` pass: tests, adversarial QA, security review, fixes |

M2 comes before M3 so the storefront is built against real data the owner entered, not fake data.

---

## 15. Decisions on the open questions (2026-11-28)

Questions still waiting on the client are tracked in **[ASK.md](ASK.md)**. None of them block development.

| # | Topic | Decision |
|---|---|---|
| Q1 | Hosting | Vercel Hobby during development. Paid plan or another host decided before going live → ASK.md |
| Q2 | Domain | After v1, or in v2. Use the `*.vercel.app` URL until then → ASK.md |
| Q3 | Shipping fee | Pending. Shipping fee and threshold are settings, placeholder ₹0 → ASK.md |
| Q4 | Exchange / return policy | Pending. Policy text is a setting, placeholder text until confirmed → ASK.md |
| Q5 | Sizes and size chart | Generic default sizes and chart; the owner can change both for each product when uploading it (§8.3) |
| Q6 | GST invoices | Probably not needed; no invoices in v1 → ASK.md |
| Q7 | Photos | Client provides them. Placeholders until then; no AI images (§4) |
| Q8 | Template licence | Astral Threads is a paid template; we use its general style only (§4) |
| Q9 | Order alert email | Alerts **off** by default; when on, they go to `adishshah2299@gmail.com` (§7.4) |
| Q10 | Categories | Common kurti-store categories at launch, editable in admin (§8.4) |
| Q11 | About / brand story | Will be written later. About page uses placeholder text; craft sections hidden until real content exists → ASK.md |
| Q12 | Razorpay KYC readiness | Pending → ASK.md. Development uses Razorpay test keys, which need no KYC |
