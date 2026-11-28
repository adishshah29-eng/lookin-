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
- [x] ~~Sutar design replicated first~~ (replaced by the new design below)
- [x] New design chosen: style of the Astral Threads template, our own code and text (SPEC.md §4)
- [x] Home page rebuilt: hero collage, category strip, categories, new arrivals, ordering, fabric guide, featured piece, services, questions, "see it first", footer
- [x] Every photo is a labelled placeholder (AI stand-ins no longer used)
- [x] Announcement bar, categories, new arrivals, services, exchange text and footer read from the database
- [x] Home page checked at 1440px and phone width; lint and build pass
- [ ] Your approval of the new home page, then the client's
- [ ] Reference photos (`public/images/ref`) in the hero, categories and sample cards, development only; other photo boxes still empty
- [ ] Real Look In photos replace the reference photos and placeholders *(before launch)*
- [ ] Choose which 3 categories show on the home page (now Anarkali, Straight, A-line; `show_on_home`)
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
| 2026-11-28 | Sutar design replaced: new home page in the Astral Threads style, with photo placeholders. |
| 2026-11-28 | New site made the main one; old Sutar code and unused AI images removed, older documents kept in `docs/old-sutar`. |
