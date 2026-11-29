# Look In — online store

Next.js + Supabase + Razorpay. See [SPEC.md](SPEC.md), [PROGRESS.md](PROGRESS.md) and [ASK.md](ASK.md).

The owner's admin is at `/admin`.

```bash
npm install
cp .env.example .env.local   # then fill it in
npm run dev                  # http://localhost:3000
npm run db:verify            # checks the real Supabase project (read only)
```

## Blog articles

Each article is a file in `content/blog/`. New ones are drafts: they show on your computer (`npm run dev`)
at `/blog`, never on the live site. To publish one, read it, change `published: false` to `published: true`,
then commit and push. The footer link, sitemap and `llms.txt` pick it up by themselves.

## Tests

```bash
npm test                     # everything below, in order
npm run test:unit            # cart totals, checkout and admin form rules, filters, messages
npm run test:db              # stock, payments, limits and access rules, on the real migrations
npm run test:e2e             # builds the shop and clicks through it in Chrome, desktop and phone
```

Tests never reach the real Supabase, Razorpay or email: they run against local stand-ins
(`tests/support/`). The browser tests need Google Chrome installed and take several minutes.
They leave a test build in `.next`, so run `npm run build` again before `npm start`.

## Database changes

New files in `supabase/migrations/` are applied to the real project with `npx supabase db push`.
