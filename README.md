# Look In — online store

Next.js + Supabase + Razorpay. See [SPEC.md](SPEC.md), [PROGRESS.md](PROGRESS.md) and [ASK.md](ASK.md).

The owner's admin is at `/admin`.

```bash
npm install
cp .env.example .env.local   # then fill it in
npm run dev                  # http://localhost:3000
npm run db:check             # checks the database schema and access rules locally
npm run db:verify            # checks the real Supabase project
npm run product:check        # checks the admin product form rules
npm run catalogue:check      # checks the shop filters and links
npm run order:check          # checks cart totals, checkout fields and payment signatures
npm run orders:check         # checks order status steps, WhatsApp messages and the order lookup
```
