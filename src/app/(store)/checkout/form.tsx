"use client";

import Link from "next/link";
import { unstable_rethrow, useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState, useTransition } from "react";
import { priceCart, rupees, STATES } from "@/lib/cart";
import { Lines, Totals, type CartData } from "../cart/lines";
import { clearCart, useCart, useInBrowser } from "../cart/store";
import { Icon } from "../icons";
import { phoneKey } from "../track/lookup";
import { tidyPhone } from "@/lib/phone";
import { track } from "@/lib/track";
import { confirmPayment, placeOrder, type Payment, type Placed } from "./actions";

type Razorpay = new (options: Record<string, unknown>) => { open: () => void };
declare global {
  interface Window { Razorpay?: Razorpay }
}

/** Razorpay's own checkout script, loaded only when someone pays online. */
function loadRazorpay() {
  return new Promise<Razorpay>((resolve, reject) => {
    if (window.Razorpay) return resolve(window.Razorpay);
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => (window.Razorpay ? resolve(window.Razorpay) : reject(new Error("Razorpay did not load")));
    script.onerror = () => {
      script.remove();
      reject(new Error("Razorpay did not load"));
    };
    document.body.append(script);
  });
}

const CHECK_CONNECTION = "That did not go through. Check your connection and try again.";

const ATTEMPT = "lookin-attempt";
/**
 * One id for one order as typed. Pressing the button again sends the same id, so the shop finds the order
 * it already made. Kept for this tab, so it survives a reload.
 */
function attemptFor(order: string): string | undefined {
  try {
    const kept = JSON.parse(sessionStorage.getItem(ATTEMPT) ?? "null");
    if (kept?.order === order) return kept.id;
    const id = crypto.randomUUID();
    sessionStorage.setItem(ATTEMPT, JSON.stringify({ order, id }));
    return id;
  } catch {
    return undefined; // no storage, or an insecure address while testing: ordering still works
  }
}

export function CheckoutForm({ data, online }: { data: CartData; online: boolean }) {
  const router = useRouter();
  const items = useCart();
  const ready = useInBrowser();
  const [state, setState] = useState("");
  const cart = priceCart(items, data.variants, data.rules, state);
  const [chosen, setChosen] = useState<"online" | "cod">("online");
  const [error, setError] = useState("");
  // set once the order exists: the emptied cart must not read as "your cart is empty" while its page opens
  const [opening, setOpening] = useState("");
  const phone = useRef("");
  const [busy, startTransition] = useTransition();

  const allowed = { online, cod: !cart.codBlock };
  const method = allowed[chosen] ? chosen : allowed.online ? "online" : allowed.cod ? "cod" : null;

  const bought = cart.lines.flatMap((l) => (l.variant ? [{ id: l.variant.productId, name: l.variant.name, price: l.variant.price, qty: l.qty }] : []));
  const counted = useRef(false);
  useEffect(() => {
    if (!ready || counted.current || !bought.length) return;
    counted.current = true;
    track("checkout", bought, cart.total);
  });

  // Next keeps this page's state while another is shown: don't come back to a finished order
  useLayoutEffect(() => () => {
    counted.current = false;
    setOpening("");
    setError("");
  }, []);

  const done = (order: Placed) => {
    setError("");
    try {
      sessionStorage.removeItem(ATTEMPT); // the next order is a new one
      sessionStorage.setItem(phoneKey(order.orderNumber), tidyPhone(phone.current));
    } catch {
      // the order page then asks for the number
    }
    // once per order: only here does the browser learn that one was placed
    track("purchase", bought, order.total, order.orderNumber);
    setOpening(order.orderNumber);
    router.push(`/order/${order.orderNumber}`);
    clearCart();
  };

  async function pay(payment: Payment) {
    const Checkout = await loadRazorpay();
    new Checkout({
      key: payment.keyId,
      order_id: payment.razorpayOrderId,
      amount: payment.amount,
      currency: "INR",
      name: "Look In",
      description: `Order ${payment.orderNumber}`,
      prefill: { name: payment.name, contact: payment.phone, email: payment.email },
      theme: { color: "#a52d45" },
      handler: (proof: unknown) =>
        startTransition(async () => {
          try {
            const result = await confirmPayment(proof);
            if ("error" in result) {
              const id = (proof as { razorpay_payment_id?: string }).razorpay_payment_id;
              setError(`${result.error}${id ? ` Payment ID: ${id}` : ""}`);
            } else done(result.placed);
          } catch (e) {
            unstable_rethrow(e);
            setError("Your payment went through but we couldn’t confirm it here. Please don’t pay again; contact the shop.");
          }
        }),
      modal: { ondismiss: () => setError("Payment was not completed. Your cart is saved.") },
    }).open();
  }

  const submit = (form: FormData) => {
    const value = (name: string) => String(form.get(name) ?? "");
    const customer = Object.fromEntries(
      ["name", "phone", "email", "address1", "address2", "city", "state", "pincode", "notes"].map((n) => [n, value(n)]),
    );
    phone.current = customer.phone;
    startTransition(async () => {
      setError("");
      try {
        const order = { items, customer, paymentMethod: method, expectedTotal: cart.total };
        const result = await placeOrder({ ...order, attempt: attemptFor(JSON.stringify(order)) });
        if ("error" in result) setError(result.error);
        else if ("placed" in result) done(result.placed);
        else await pay(result.pay);
      } catch (e) {
        unstable_rethrow(e);
        setError(CHECK_CONNECTION);
      }
    });
  };

  if (!ready) return <p role="status" className="note">Loading your cart…</p>;

  if (opening) return <p role="status" className="note">Order {opening} placed. Opening it…</p>;

  if (!items.length) {
    return (
      <div className="empty-cart">
        <p className="note">Your cart is empty.</p>
        <Link href="/shop" className="btn">See all kurtis <Icon name="arrow" /></Link>
      </div>
    );
  }

  return (
    <form
      className="checkout"
      // sent by hand, so what was typed stays if something is wrong
      onSubmit={(e) => {
        e.preventDefault();
        submit(new FormData(e.currentTarget));
      }}
    >
      <fieldset className="details" disabled={busy}>
        <h2>Delivery details</h2>
        <label>Full name<input name="name" autoComplete="name" required minLength={2} maxLength={80} /></label>
        <label>Mobile number<input name="phone" type="tel" inputMode="tel" autoComplete="tel-national" required maxLength={18} /></label>
        <label><span>Email <em>(optional)</em></span><input name="email" type="email" autoComplete="email" maxLength={120} /></label>
        <label>Address<input name="address1" autoComplete="address-line1" required minLength={5} maxLength={160} /></label>
        <label><span>Area or landmark <em>(optional)</em></span><input name="address2" autoComplete="address-line2" maxLength={160} /></label>
        <label>City<input name="city" autoComplete="address-level2" required minLength={2} maxLength={60} /></label>
        <div className="pair-fields">
          <label>
            State
            <select name="state" autoComplete="address-level1" required value={state} onChange={(e) => setState(e.target.value)}>
              <option value="" disabled>Choose</option>
              {STATES.map((s) => <option key={s}>{s}</option>)}
            </select>
          </label>
          <label>Pincode<input name="pincode" inputMode="numeric" autoComplete="postal-code" required pattern="[1-9][0-9]{5}" maxLength={6} title="6 digits" /></label>
        </div>
        <label><span>Note for the shop <em>(optional)</em></span><textarea name="notes" rows={2} maxLength={300} /></label>
      </fieldset>

      <div className="summary">
        <h2>Your order</h2>
        <fieldset disabled={busy} className="plain">
          <Lines cart={cart} />
        </fieldset>
        <Totals cart={cart} />
        <fieldset className="methods" disabled={busy}>
          <legend>How would you like to pay?</legend>
          <label>
            <input type="radio" name="method" checked={method === "online"} disabled={!allowed.online} onChange={() => setChosen("online")} />
            <span><b>Pay online</b><small>{online ? "UPI, card or netbanking" : "Online payment is coming soon."}</small></span>
          </label>
          <label>
            <input type="radio" name="method" checked={method === "cod"} disabled={!allowed.cod} onChange={() => setChosen("cod")} />
            <span><b>Cash on delivery</b><small>{cart.codBlock || "Pay when it arrives"}</small></span>
          </label>
        </fieldset>
        {cart.problem && <p role="alert" className="warn">{cart.problem}</p>}
        {!method && !cart.problem && <p role="alert" className="warn">There is no way to pay for this cart yet.</p>}
        {error && <p role="alert" className="warn">{error}</p>}
        <button className="btn wide-btn" disabled={busy || !method || Boolean(cart.problem)}>
          {busy ? "Please wait…" : method === "cod" ? "Place cash on delivery order" : `Pay ${rupees(cart.total)}`}
        </button>
      </div>
    </form>
  );
}
