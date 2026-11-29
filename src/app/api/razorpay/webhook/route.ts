// Razorpay tells the shop about captured payments here, in case the customer closed the page too soon.
import { revalidateTag } from "next/cache";
import { after } from "next/server";
import { signedBy } from "@/lib/order";
import { recordPayment, sendOrderAlert, serviceDb } from "@/lib/server";

const answer = (status: number, message: string) => Response.json({ message }, { status });

// Razorpay's messages are a few thousand characters
const MAX_BYTES = 256 * 1024;

/** The body as text, or null once it passes MAX_BYTES: anyone can call this address, signed or not. */
async function bodyText(request: Request) {
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of (request.body ?? []) as unknown as AsyncIterable<Uint8Array>) {
    if ((size += chunk.length) > MAX_BYTES) return null;
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString("utf8");
}

export async function POST(request: Request) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret) return answer(503, "Webhook is not set up");
  const body = await bodyText(request);
  if (body === null) return answer(413, "Too large");
  if (!signedBy(secret, body, request.headers.get("x-razorpay-signature") ?? "")) return answer(400, "Bad signature");

  let event;
  try {
    event = JSON.parse(body);
  } catch {
    return answer(400, "Unreadable body");
  }
  if (event?.event !== "payment.captured") return answer(200, "Ignored");
  const payment = event.payload?.payment?.entity;
  if (typeof payment?.id !== "string" || typeof payment.order_id !== "string") return answer(200, "No order in this payment");

  const db = serviceDb();
  const order = await db.from("orders").select("id, total").eq("razorpay_order_id", payment.order_id).maybeSingle();
  // a 500 makes Razorpay send it again later
  if (order.error) return answer(500, "Could not read the order");
  if (!order.data) return answer(200, "Not one of our orders");
  if (payment.amount !== order.data.total) {
    console.error(`Payment ${payment.id} is for ${payment.amount}, the order for ${order.data.total}`);
    return answer(200, "Amount does not match");
  }
  // safe to receive twice: only the first call confirms anything
  const { id } = order.data;
  const recorded = await recordPayment(id, payment.id);
  if (recorded.error !== null) return answer(500, "Could not confirm the order");
  if (recorded.confirmed) revalidateTag("shop", "max");
  if (recorded.alert) after(() => sendOrderAlert(id));
  return answer(200, "OK");
}
