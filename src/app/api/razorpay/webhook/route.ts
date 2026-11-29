// Razorpay tells the shop about captured payments here, in case the customer closed the page too soon.
import { revalidateTag } from "next/cache";
import { after } from "next/server";
import { signedBy } from "@/lib/order";
import { sendOrderAlert, serviceDb } from "@/lib/server";

const answer = (status: number, message: string) => Response.json({ message }, { status });

export async function POST(request: Request) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret) return answer(503, "Webhook is not set up");
  const body = await request.text();
  if (!signedBy(secret, body, request.headers.get("x-razorpay-signature") ?? "")) return answer(400, "Bad signature");

  const event = JSON.parse(body);
  if (event.event !== "payment.captured") return answer(200, "Ignored");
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
  // safe to receive twice: only the first call changes anything
  const confirmed = await db.rpc("confirm_order", { p_order_id: order.data.id, p_payment_id: payment.id });
  if (confirmed.error) return answer(500, "Could not confirm the order");
  if (confirmed.data === true) {
    revalidateTag("shop", "max");
    after(() => sendOrderAlert(order.data!.id));
  }
  return answer(200, "OK");
}
