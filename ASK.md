# Look In — Questions for the client

Answers still needed. **None of these block development**; each has a placeholder until answered.
Once answered, update the setting or [SPEC.md](SPEC.md) and tick the box.

| # | Question | Why it matters | Placeholder until answered | Needed by | Done |
|---|---|---|---|---|---|
| A1 | **Hosting for the live store:** Vercel Pro (~$20/mo), or another host whose free plan allows commercial use? | Vercel's free Hobby plan doesn't allow commercial sites | Vercel Hobby (development only) | Before launch | [ ] |
| A2 | **Domain name:** which one, and who buys it? | Brand, and Razorpay KYC asks for the website URL | `*.vercel.app` URL | v1 launch or v2 | [ ] |
| A3 | **Shipping fee** per order, and a **free-shipping threshold** if any? The theme board shows "Free shipping above ₹999": is that real? | Checkout totals | ₹0, threshold off | Before launch | [ ] |
| A4 | **Exchange / return policy:** exchange only or returns too? How many days? Who pays return shipping? Is COD refundable? | Product page, policy page, and Razorpay requires a refund policy | Generic 7-day size-exchange text marked as placeholder | Before Razorpay KYC | [ ] |
| A5 | **GST:** are they GST registered? Will any customer need a GST invoice? | Invoices aren't built in v1; this decides whether v2 needs them. "Prices include GST" wording depends on it | No invoices; no GST wording | Before launch | [ ] |
| A6 | **About / brand story:** anything real to tell (the shop, where fabrics come from, the people)? | About page and the optional craft sections on the home page; avoids made-up claims | Short placeholder About page; craft sections hidden | Before launch | [ ] |
| A7 | **Razorpay KYC:** is the business ready (PAN, bank account, business proof, GSTIN if any)? Whose name is the account in? | KYC takes days and can block taking real payments | Razorpay test keys | Start soon after policy pages exist | [ ] |
| A8 | **Shop details:** WhatsApp number, contact phone, email, shop address, Instagram link | Footer, contact page, WhatsApp buttons | Dummy values in settings | Before launch | [ ] |
| A9 | **Product and model photos:** when can they provide them? The home page needs 10 (7 in the hero, 3 lower down), plus product photos (each placeholder says which) | Product listings need real photos of the real kurtis | Labelled placeholder tiles | Before launch | [ ] |
| A10 | **Categories:** the theme board shows Kurtas, Kurtis, Suit Sets, Bottoms and Dupattas. Does the shop sell bottoms and dupattas, or keep the current kurti categories? | Category list, and the spec says kurtis only | Anarkali, Straight, A-line, Kurti Sets, Festive, Daily Wear | Before launch | [ ] |
| A11 | **Dispatch and delivery time:** how many days to send a parcel, and how long delivery takes? Anywhere in India they won't deliver? | Shipping policy; Razorpay checks it | "Depends on your address, ask us"; any Indian address accepted | Before Razorpay KYC | [ ] |
| A12 | **Policy pages:** please read Terms, Privacy, Exchange and refunds, and Shipping and correct them. What is the legal business name, and which city's courts apply? | They bind the shop; the drafts are not legal advice | Drafts using the shop name, no jurisdiction | Before Razorpay KYC | [ ] |
| A13 | **Fake cash-on-delivery orders:** should the buyer's phone be verified (a code by SMS or WhatsApp, paid per message), or a bot check be added (free, e.g. Cloudflare Turnstile), or cash orders hold stock only after the owner accepts them? | Someone determined can still place up to 25 fake cash orders a day, which takes their stock and then switches cash on delivery off for that day | Limits only: 4 pieces an order, 3 orders per visitor an hour, 25 a day; the owner cancels fakes, which returns the stock | Before launch if COD stays on | [ ] |
