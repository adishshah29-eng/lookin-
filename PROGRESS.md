# Look In — Build progress

Tracks what's done and what's left. Details are in [SPEC.md](SPEC.md); client questions are in [ASK.md](ASK.md).
`[x]` done and checked · `[ ]` not done yet

**Current milestone:** M6 pages and search setup built; what's left before launch needs you or the client ([ASK.md](ASK.md)). Still open: your first try of `/admin` and one order on the real database (M2, M4, M5), Razorpay test keys (M4) and approval of the home page (M1)

## M0 · Setup
- [x] Next.js 16 app (TypeScript, Tailwind, App Router) in this folder; lint and build pass
- [x] `.env.example` listing every environment variable
- [x] Database schema, security rules (RLS), storage bucket and order function written; `npm run test:db` passes (also applied on Supabase)
- [x] Supabase project created (new separate account); keys in `.env.local` and accepted by Supabase
- [x] Schema applied to Supabase with the CLI (2 migrations)
- [x] Public sign-up switched off
- [x] `npm run db:verify` passes (8 of 8)
- [x] Admin account created (developer login; add the client's own before launch)
- [x] Razorpay test keys added to `.env.local` (2026-11-29); still to add in Vercel *(you)*
- [x] Git repository on GitHub (`adishshah29-eng/lookin-`)
- [x] Deployed to Vercel (dev): https://lookin-sable.vercel.app

## M1 · Design system + home
- [x] ~~Sutar design replicated first~~ (replaced by the new design below)
- [x] ~~Astral Threads style~~ (replaced by the theme board below)
- [x] Theme board applied: colours, fonts, lotus artwork, category cards, services bar, footer (DESIGN.md)
- [x] Approved home page polish: kurtis first, unbuilt promises removed, new category and product cards, coming-soon block, petal motion, share picture, skip link
- [x] Hero rebuilt to the reference collage; checked on desktop, tablet and phone on 2026-11-29
- [x] Hero given 3D depth: layered flowers and petals, mouse and scroll movement (tested in headless Chrome, 2026-11-29)
- [x] Hero cards changed to the five-column layout; sizes match the given image (2026-11-29)
- [x] Headline, line and button restored above the cards, as in the given screenshots (2026-11-29)
- [ ] Seven real hero photos *(you / client)*. Until then the cards show the demo products' photos, and a labelled placeholder if that product is hidden
- [x] Home page rebuilt: hero, category strip, categories, new arrivals, ordering, fabric guide, featured piece, services, questions, "see it first", footer
- [x] Every product photo is a labelled placeholder (AI stand-ins no longer used)
- [x] Announcement bar, categories, new arrivals, services, exchange text and footer read from the database
- [x] Home page checked at 1440px and phone width; lint and build pass
- [ ] Your approval of the new home page, then the client's
- [x] Reference photos (`public/images/ref`) on sample cards only, development only; other photo boxes still empty
- [ ] Real Look In photos replace the reference photos, demo photos, placeholders and the three AI-made pictures (packing, folded fabrics, print close-up) *(before launch)*
- [ ] Choose which 3 categories show on the home page (now Anarkali, Straight, A-line; `show_on_home`)
- [ ] WhatsApp / Instagram buttons appear *(need the real number and link, ASK.md A8)*
- [x] Nav and footer shared across pages, with real links (done with M3)

## M2 · Admin: products
Checked on 2026-11-29 in the browser against a local stand-in for Supabase running the real migrations.

- [x] Admin login and protected `/admin`
- [x] Phone-first admin layout (bottom tabs on a phone, sidebar on a computer)
- [x] Product list with show / hide switch
- [x] Add / edit product: details, price, colour, COD switch, active switch
- [x] Sizes, stock per size, size chart per product
- [x] Photo upload, resize, reorder (arrow buttons and "Make main")
- [x] Categories management (`/admin/categories`)
- [ ] Tried on the real Supabase: sign in, add one product with photos, see it on the home page *(you)*

## M3 · Catalogue
Checked on 2026-11-29 in a test browser against a local stand-in for Supabase with test products.

- [x] Shop page with size, colour, category and price filters (`/shop`)
- [x] Product page: gallery, size selector, stock, COD badge ("Ask on WhatsApp" shows once the number is set)
- [x] Size guide page and popup
- [ ] Seen with real products on the real Supabase *(you, with the M2 try)*

## M4 · Cart + checkout
Checked on 2026-11-29 in a test browser against a local stand-in for Supabase and Razorpay.
Ordering is off until `CHECKOUT_OPEN=yes` is set. On the live site, set it only after M5 is deployed and one order has been tried on the real database.

- [x] Cart page and drawer, and "Add to cart" on the product page
- [x] Checkout form with server-side validation (also: 5 orders an hour per phone number)
- [x] Razorpay payment + signature check: test payment LI-1001 (netbanking, test mode) paid, order placed, stock 4 → 3, on the real database (2026-11-29)
- [ ] Razorpay webhook: built and checked with signed test calls; add it in the Razorpay dashboard (`/api/razorpay/webhook`, event `payment.captured`)
- [x] Cash on Delivery rules
- [x] Stock reduction and oversold flag
- [ ] Owner order email (off by default): built, not tried *(needs a Resend key)*
- [ ] One order placed on the real Supabase *(you)*

## M5 · Admin: orders + tracking
Checked on 2026-11-29 in a test browser against a local stand-in for Supabase and Razorpay.

- [x] Order list, filters, search
- [x] Order detail, status changes, courier fields, restock on cancel
- [x] WhatsApp message templates
- [x] Dashboard
- [x] Settings page
- [x] Order confirmation page and `/track`
- [ ] One order taken from placed to delivered on the real Supabase *(you)*

## M6 · Content + launch
Checked on 2026-11-29 in a test browser against a local stand-in for Supabase.

- [x] Policy pages (terms, privacy, refund/exchange, shipping), written as drafts from how the site works
- [ ] Policy wording confirmed and the exchange policy filled in under Settings *(client, ASK.md A4, A11, A12)*
- [x] About and Contact pages (About is short until the client sends the story)
- [x] SEO, Open Graph, sitemap, robots, product structured data
- [x] Lighthouse mobile score of 85+ ([SPEC.md §11](SPEC.md)), median of 3 runs on 2026-11-29: live home 91; product page 93 and home 85 on this computer with test products
- [ ] Lighthouse again on the live site once real photos are in
- [ ] [SPEC.md §13](SPEC.md) launch checklist complete
- [ ] Every open item in [ASK.md](ASK.md) answered
- [ ] Supabase secret key replaced with a new one (it was shared in chat)
- [ ] The 11 demo products hidden or replaced (web photos without confirmed permission, made-up prices, stock and fabrics)
- [x] Limits that hold on Vercel: cash orders (4 pieces, 3 per visitor an hour, 25 a day in all), wrong order lookups (15 a day per visitor and phone, 100 per phone), checkout and admin sign-in tries (stored in the database)
- [x] Limits migration applied to the real Supabase and checked (2026-11-29)
- [x] Daily keep-alive so the free Supabase project never pauses (`/api/keepalive`, `vercel.json` cron; runs once deployed)
- [x] Admin laid out like the Shopify admin: top bar with search, sidebar, index tables, two-column order and product pages

## After v1
- [x] Search and AI visibility (2026-11-29): canonical addresses, category pages, complete pages for crawlers, fuller structured data, answers on the home page, `/llms.txt`, sitemap with dates and photos
- [ ] Replace the demo products before asking Google or Bing to index the site: their photos, prices and fabrics are made up, and search engines and AI assistants would repeat them *(you / client)*
- [ ] After deploying: verify the site in Google Search Console and Bing Webmaster Tools and submit `/sitemap.xml` *(needs your accounts)*
- [ ] Google Business Profile and Instagram linking to the site, once the shop's real details are in *(client)*
- [x] Blog section at `/blog` and 18 draft guides written with claude-blog (2026-11-29); topics from web search, no Reddit (blocked in the built-in browser)
- [x] All 18 guides marked published at the owner's request (2026-11-30); they go live with the next deploy
- [ ] Add the shop's own knowledge and real photos to the guides *(you / client)*
- [x] `tdd-build-break-fix` pass (2026-11-29): `npm test` (unit, database and browser tests against local stand-ins), a security review and a reliability review, and fixes for what they found, each with a test that failed first
- [x] Migration `20261129000100_cod_stock.sql` applied to the real Supabase and checked (2026-11-29): a cash order without enough stock is now refused
- [ ] In the Razorpay dashboard, check that payments are captured automatically *(you)*
- [ ] Fake cash orders: decide on phone verification, a bot check or accept-first ([ASK.md](ASK.md) A13)
- [ ] Later, if wanted: a "check payment with Razorpay" button for orders stuck at "Payment pending"; clearing out old unpaid orders; running the tests automatically on GitHub
- [x] Security check (2026-11-30) on a local stand-in and its fixes: photo contents checked, content policy and other headers, `/.well-known/security.txt`, size limit on the payment webhook, visitor address for limits
- [x] Razorpay's payment window opened with test keys under the new content policy, on this computer (owner, 2026-11-30)
- [x] Migration `20261130000000_signed_out_admin.sql` applied to the real Supabase (2026-11-30): signing out ends admin access at once. Rule and permissions checked, `npm run db:verify` passes
- [x] Admin signed out, signed in again and opened after that change (owner, 2026-11-30)
- [x] Live site checked after deploying (2026-11-30): new headers and `security.txt` served, `Access-Control-Allow-Origin: *` gone, no browser errors on the home, product, contact and checkout pages
- [x] Cash on delivery: one shop-wide switch on the admin Home (it replaced the tick box in Settings), with a warning when online payment is not live (2026-11-30)
- [x] Homepage designs: Classic and five new ones, chosen on the admin's Design page with preview; checked in the browser at five widths and through the admin on a local stand-in (2026-11-30). Browser tests written (`layouts`, `cod-switch`) but not run, at the owner's request
- [x] Five extra homepage designs and the admin Design page removed; Classic is the only homepage (2026-12-12). The `home_layout` column stays in the database, unused
- [x] Admin dashboard rebuilt (2026-12-12): today / 7 / 30 / 90 days against the period before, sales, orders, average order, returning customers, sales-per-day chart, top kurtis, sales by category, orders by status, cash vs online, unfinished payments. Figures in `src/lib/stats.ts` with unit tests; charts are plain SVG
- [x] Order tools (2026-12-12): timeline of what was done to each order, tags (also searchable), tick several orders to mark them packed / delivered or print their packing slips / invoices, print one order's slip or invoice, export orders as a CSV file. Browser test `order-tools`
- [x] Apply migration `20261212000000_order_timeline_tags.sql` (applied to production 2026-12-14) to the real Supabase (the order page and list need it)
- [x] Orders typed in by hand (`/admin/orders/new`, for WhatsApp sales) and returns / exchanges on delivered orders (2026-12-12), as database functions so stock and totals change together; database, unit and browser tests (`manual-orders`). An unfinished payment already shows under the Orders tab "Payment pending" and on the dashboard
- [x] Apply migration `20261212000100_manual_orders_returns.sql` (applied to production 2026-12-14) to the real Supabase (after the one above)
- [x] Customers (2026-12-12): list built from orders by mobile number (orders, money spent, last order), groups (repeat, one order, lapsed 90 days), sort, search by name / phone / #tag, a page per customer with their orders, your notes and tags, CSV export. Browser test `customers`
- [x] Apply migration `20261213000000_customers.sql` (applied to production 2026-12-14) to the real Supabase (the Customers section needs it)
- [x] Inventory (2026-12-12): one page of every size with its stock, quick − / + and a Set box with a reason, filters (low, sold out) and a name search, and a Stock history page. The database logs every stock change itself (orders, returns, product edits, you). Browser test `inventory`
- [x] Apply migration `20261213000100_stock_history.sql` (applied to production 2026-12-14) to the real Supabase (the Inventory pages need it)
- [x] Content (2026-12-14): the owner writes, edits, publishes and deletes blog articles in Admin > Blog; built-in articles can be opened for editing (the copy replaces the file). Drafts are hidden from the public site. Browser test `blog-admin`
- [x] Apply migration `20261214000000_posts.sql` (applied to production 2026-12-14) to the real Supabase (until then the site shows only the built-in articles; Admin > Blog needs it)
- [x] Reports (2026-12-14): Admin > Reports for any dates (up to a year, India days): sales, orders, average order, products, states, payment, best customers, and CSV downloads of each. Reads at most 5000 orders per page view
- [x] Shipping by state: Settings > Shipping takes lines like `Kerala = 120`; other states pay the normal fee, free shipping still wins everywhere. Checkout total follows the chosen state and the server re-checks it
- [x] GST: Settings has a GST rate; invoices say how much GST is inside the total (prices already include GST; 0 hides the line)
- [x] Staff: Admin > Staff (Settings page) adds a helper with an email and password you give them, or removes one. The database refuses to remove the last admin. Staff have full admin rights
- [x] Content: the announcement bar, service lines and exchange policy were already editable in Settings; blog is in Admin > Blog. Other policy pages (privacy, terms, shipping) stay in code on purpose because they are legal text
- [x] Apply migration `20261215000000_shipping_states_gst_staff.sql` (applied to production 2026-12-14) to the real Supabase BEFORE deploying: the shop reads the new settings columns, so it breaks without it
- [x] Product tools (2026-12-12): search and filters (active, draft, sold out), tick several to show or hide together, Duplicate (a hidden draft with the sizes, no stock, no photos), Export CSV. Discounts are not built: the owner gives them by hand when typing an order (price box). Browser test `product-tools`
- [x] Order numbers that can't be guessed: LI- and six random characters, like LI-7KX4PQ (2026-12-10); old LI-1001 numbers still work
- [ ] Apply migration `20261210000000_order_numbers.sql` to the real Supabase (until then new orders keep counting from LI-1001)
- [x] Google Analytics, Google Ads and Meta Pixel built (2026-12-03): off until their IDs are set, loaded only after the visitor accepts, view / add to cart / checkout / purchase events. Checked locally with made-up IDs and the companies' scripts replaced
- [ ] Add the client's IDs in Vercel (names in `.env.example`) and deploy; then confirm events in Google's and Meta's own test screens *(you / client)*
- [ ] Client to confirm the privacy wording and consent notice meet their legal duties *(client)*
- [ ] Later, if ads justify it: server-side purchase events (Meta Conversions API), which would also count paid orders whose browser closed early
- [ ] Domain (v1 launch or v2)

## Log
| Date | What happened |
|---|---|
| 2026-11-28 | Spec and client questions written. Build started. |
| 2026-11-28 | App scaffolded, database schema written and checked locally. |
| 2026-11-28 | New Supabase project connected; schema not applied yet. |
| 2026-11-28 | Schema applied and sign-up disabled through the Supabase CLI; one security grant tightened. |
| 2026-11-28 | Admin account created; all setup checks pass. |
| 2026-11-28 | Three colour options rejected; Sutar design replicated first, changes to follow. |
| 2026-11-28 | Home page rebranded to Look In and connected to Supabase. |
| 2026-11-28 | All home sections restored for kurtis with AI stand-in photos. |
| 2026-11-28 | Sutar design replaced: new home page in the Astral Threads style, with photo placeholders. |
| 2026-11-28 | New site made the main one; old Sutar code and unused AI images removed, older documents kept in `docs/old-sutar`. |
| 2026-11-29 | Admin built: login, products, sizes and stock, photos, categories. Not yet committed. |
| 2026-11-29 | Home page redesigned to the client's theme board and hero artwork. |
| 2026-11-29 | Home page polish (approved tasks, empty photo boxes left as they were) and photo-collage hero. |
| 2026-11-29 | M3 built: shop page with filters, product pages, size guide, shared header and footer. |
| 2026-11-29 | M4 built: cart, checkout, cash on delivery, Razorpay and webhook, owner email. Off until switched on. |
| 2026-11-29 | M5 built: admin dashboard, orders and settings, order page and `/track`. |
| 2026-11-29 | M6 pages built: policies, About, Contact, sitemap, robots, product structured data. |
| 2026-11-29 | Lighthouse measured; all results at or above the 85 target. |
| 2026-11-29 | 11 demo products added to the live shop: details through the admin, photos by a one-off script. The admin's own photo upload is still untried on the real database. |
| 2026-11-29 | Three loopholes closed (fake cash orders, weak limits, sleeping database) and the admin redesigned like Shopify's. Not yet committed. |
| 2026-11-29 | Hero filled from the demo products; three AI-made pictures (ChatGPT, owner's request) in the ordering and fabric sections; photos fixed on the local site. |
| 2026-11-29 | Tests added and a break-and-fix pass: ordering made safe against retries and races, kinder limits, payment flags, admin error handling and save conflicts. Not yet committed. |
| 2026-11-29 | Search and AI visibility built and tested (207 tests pass). Not yet committed. |
| 2026-11-29 | Blog section built and 18 draft guides written; none published. Not yet committed. |
| 2026-11-30 | Security check run and its findings fixed. Database part applied to the real Supabase; committed, pushed and checked live. |
| 2026-11-30 | Cash on delivery master switch and five new homepage designs with an admin Design page. Not yet committed. |
| 2026-12-10 | Only the LOOK IN® lettering from the client's logo (Logo.pdf), cut out with no redrawing, in the header and footer; the yellow "KURTI & GOWNS" box, red lines and "Stay Beautiful" left out at the owner's request. The footer's old tagline removed. Not yet committed. |
| 2026-12-10 | Seller details from the GST certificate (Aarvi Enterprises, proprietor, GSTIN, registered address) in the footer, Contact, Terms and Privacy; grievance officer on Contact; "Inclusive of all taxes", country of origin and "Sold by" on product pages. Not yet committed. |
| 2026-12-10 | Order numbers that can't be guessed (migration written and tested; not yet applied to the real Supabase). Committed and pushed. |
