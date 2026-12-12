import Stripe from "stripe";
import { db, must } from "./db";
import { sendEmail, sendSms } from "./notify";
import { dateLong, euros } from "./format";

export const stripe = process.env.STRIPE_SECRET_KEY ? new Stripe(process.env.STRIPE_SECRET_KEY) : null;
const APP_URL = process.env.APP_URL ?? "http://localhost:3000";

type OrderWithOffer = {
  id: string; offer_id: string; quantity: number; amount_cents: number;
  offers: { price_cents: number; category: string; events: { name: string; starts_at: string; venue: string } };
  members: { email: string | null };
};

/** URL où envoyer le membre pour payer : Stripe Checkout, ou la page de paiement simulé sans clé Stripe. */
export async function checkoutUrl(order: OrderWithOffer): Promise<string> {
  if (!stripe) return `/paiement-test/${order.id}`;
  const ev = order.offers.events;
  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    locale: "fr",
    allowed_payment_method_types: ["card"], // carte seule (spec) ; Apple Pay / Google Pay passent par la carte
    ...(order.members.email ? { customer_email: order.members.email } : {}),
    client_reference_id: order.id,
    metadata: { order_id: order.id },
    line_items: [{
      quantity: order.quantity,
      price_data: { currency: "eur", unit_amount: order.offers.price_cents, product_data: { name: `${ev.name} – ${order.offers.category}` } },
    }],
    // Stripe impose 30 min minimum ; un paiement arrivé après la réservation de 10 min est géré par confirm_order (remboursé si les places sont parties).
    expires_at: Math.floor(Date.now() / 1000) + 31 * 60,
    success_url: `${APP_URL}/commandes/${order.id}`,
    cancel_url: `${APP_URL}/ventes/${order.offer_id}`,
  });
  must(await db.from("orders").update({ stripe_session_id: session.id }).eq("id", order.id));
  return session.url!;
}

export const ORDER_SELECT = "*, offers(price_cents, category, events(name, starts_at, venue)), members(phone, email, first_name)";

/** Appelé une fois le paiement reçu (webhook Stripe ou paiement simulé). Idempotent. */
export async function finalizeOrder(orderId: string, paymentIntent: string | null) {
  const result = must(await db.rpc("confirm_order", { p_order: orderId, p_payment_intent: paymentIntent })) as string;
  if (result === "already") return result;

  const o = must(await db.from("orders").select(ORDER_SELECT).eq("id", orderId).single());
  const ev = o.offers.events;
  if (result === "oversold") {
    if (stripe && paymentIntent) await stripe.refunds.create({ payment_intent: paymentIntent });
    await sendSms([{ phone: o.members.phone, member_id: o.member_id, kind: "confirmation",
      body: `The Side Club : désolé, les places pour ${ev.name} sont parties pendant votre paiement. Vous êtes intégralement remboursé.` }]);
    return result;
  }
  const line = `${o.quantity} place(s) ${o.offers.category} – ${ev.name}, ${dateLong(ev.starts_at)}`;
  await sendSms([{ phone: o.members.phone, member_id: o.member_id, kind: "confirmation",
    body: `The Side Club : commande confirmée. ${line}. Vos billets vous seront envoyés par l'agence.` }]);
  await sendEmail(o.members.email, "Votre commande The Side Club est confirmée",
    `Bonjour ${o.members.first_name},\n\n${line} – ${ev.venue}.\nMontant réglé : ${euros(o.amount_cents)}.\n\nVos billets vous seront envoyés par l'agence avant l'événement.\nCommande : ${APP_URL}/commandes/${o.id}`);
  return result;
}
