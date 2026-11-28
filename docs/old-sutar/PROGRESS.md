# Look In — Build progress

Tracks what's done and what's left. Details are in [SPEC.md](SPEC.md); client questions are in [ASK.md](ASK.md).
`[x]` done and checked · `[ ]` not done yet

**Current milestone:** M1 Home page, waiting on your review (M0 still needs Razorpay keys and Vercel)

## M0 · Setup
- [x] Next.js 16 app (TypeScript, Tailwind, App Router) in this folder; lint and build pass
- [x] `.env.example` listing every environment variable
- [x] Database schema, security rules (RLS), storage bucket and order function written; `npm run db:check` passes (also applied on Supabase)
- [x] Supabase project created (new separate account); keys in `.env.local` and accepted by Supabase
- [x] Schema applied to Supabase with the CLI (2 migrations)
- [x] Public sign-up switched off
- [x] `npm run db:verify` passes (8 of 8)
- [x] Admin account created (developer login; add the client's own before launch)
- [ ] Razorpay test keys added to `.env.local` *(you)*
- [x] Git repository initialised (nothing committed yet)
- [ ] Deployed to Vercel (dev)

## M1 · Design system + home
- [x] Sutar page replicated in Next.js first
- [x] Look In name and text; Sutar's images and made-up claims removed
- [x] All sections back, rewritten for kurtis: season, lookbook, fabric guide, ordering, "see it first"
- [x] AI-generated stand-in photos (ChatGPT): hero model, studio kurtis, lookbook, fabric, packing; warm cast removed
- [x] Product photos in full colour; phone header centred with 44px tap targets
- [x] Announcement bar, service strip, categories, new-in and footer read from the database
- [x] Home page checked at 1440px and phone width; lint and build pass
- [ ] Lookbook: hidden for now (`SHOW_LOOKBOOK` in `src/app/page.tsx`)
- [x] Colour scheme from the Mohar banner applied to the Sutar version (crimson, cream, gold, blush, sage)
- [x] Your five reference photos on categories, new season and new in *(this computer only; `public/images/ref`, not in git)*
- [ ] Permission to publish those photos, or Look In's own photos
- [ ] Your approval of the home page
- [ ] Real Look In photos replace the AI stand-ins, or the client approves them *(before launch)*
- [ ] WhatsApp / Instagram buttons appear *(need the real number and link, ASK.md A8)*
- [ ] Nav and footer shared across pages, with real links *(done with the shop page, M3)*

## M2 · Admin: products
- [ ] Admin login and protected `/admin`
- [ ] Phone-first admin layout
- [ ] Product list
- [ ] Add / edit product: details, price, colour, COD switch, active switch
- [ ] Sizes, stock per size, size chart per product
- [ ] Photo upload, resize, reorder
- [ ] Categories management

## M3 · Catalogue
- [ ] Shop page with size, colour, category and price filters
- [ ] Product page: gallery, size selector, stock, COD badge
- [ ] Size guide page and popup

## M4 · Cart + checkout
- [ ] Cart page and drawer
- [ ] Checkout form with server-side validation
- [ ] Razorpay payment + signature check
- [ ] Razorpay webhook
- [ ] Cash on Delivery rules
- [ ] Stock reduction and oversold flag
- [ ] Owner order email (off by default)

## M5 · Admin: orders + tracking
- [ ] Order list, filters, search
- [ ] Order detail, status changes, courier fields, restock on cancel
- [ ] WhatsApp message templates
- [ ] Dashboard
- [ ] Settings page
- [ ] Order confirmation page and `/track`

## M6 · Content + launch
- [ ] Policy pages (terms, privacy, refund/exchange, shipping)
- [ ] About and Contact pages
- [ ] SEO, Open Graph, sitemap, robots
- [ ] [SPEC.md §13](SPEC.md) launch checklist complete
- [ ] Every open item in [ASK.md](ASK.md) answered
- [ ] Supabase secret key replaced with a new one (it was shared in chat)

## After v1
- [ ] `tdd-build-break-fix` pass: tests, adversarial QA, security review, fixes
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
