import type Stripe from "stripe";
import { finalizeOrder, stripe } from "@/lib/orders";

// À déclarer dans Stripe (événement checkout.session.completed) : <APP_URL>/api/stripe/webhook
export async function POST(req: Request) {
  if (!stripe || !process.env.STRIPE_WEBHOOK_SECRET) return new Response("Stripe non configuré", { status: 501 });
  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(await req.text(), req.headers.get("stripe-signature") ?? "", process.env.STRIPE_WEBHOOK_SECRET);
  } catch {
    return new Response("Signature invalide", { status: 400 });
  }
  if (event.type === "checkout.session.completed") {
    const s = event.data.object;
    if (s.payment_status === "paid" && s.metadata?.order_id) {
      await finalizeOrder(s.metadata.order_id, typeof s.payment_intent === "string" ? s.payment_intent : s.payment_intent?.id ?? null);
    }
  }
  return Response.json({ received: true });
}
