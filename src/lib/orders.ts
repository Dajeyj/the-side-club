import Stripe from "stripe";
import { db, must } from "./db";
import { sendEmail, sendSms } from "./notify";
import { dateLong, euros, dayHour } from "./format";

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
      body: `The Side Club : désolé, la vente pour ${ev.name} s'est terminée pendant votre paiement. Remboursement intégral sur votre carte.` }]);
    return result;
  }
  const line = `${o.quantity} place${o.quantity > 1 ? "s" : ""} ${o.offers.category}, ${ev.name}, ${dateLong(ev.starts_at)}`;
  await sendSms([{ phone: o.members.phone, member_id: o.member_id, kind: "confirmation",
    body: `The Side Club : c'est confirmé. Rendez-vous ${dayHour(ev.starts_at)}, ${ev.venue}. Vos billets arrivent par e-mail.` }]);
  await sendEmail(o.members.email, "Votre commande The Side Club est confirmée",
    `Bonjour ${o.members.first_name},\n\nC'est confirmé : ${line}, ${ev.venue}.\nMontant réglé : ${euros(o.amount_cents)}.\n\nVos billets arrivent par e-mail avant l'événement.\n\nVotre commande : ${APP_URL}/commandes/${o.id}`);
  return result;
}

/** Rembourse une commande payée (carte via Stripe) et prévient le membre. Idempotent : ne rembourse qu'une fois. */
export async function refundOrder(orderId: string, reason: "event_cancelled" | "manual"): Promise<boolean> {
  // Le passage paid → refunded sert de verrou : un double clic ne rembourse pas deux fois.
  const { data: claimed } = await db.from("orders").update({ status: "refunded" }).eq("id", orderId).eq("status", "paid").select(ORDER_SELECT).maybeSingle();
  if (!claimed) return false;
  try {
    if (stripe && claimed.stripe_payment_intent) await stripe.refunds.create({ payment_intent: claimed.stripe_payment_intent });
  } catch (e) {
    await db.from("orders").update({ status: "paid" }).eq("id", orderId);
    throw e;
  }
  const ev = claimed.offers.events;
  const why = reason === "event_cancelled" ? `${ev.name} est annulé` : `votre commande pour ${ev.name} est annulée`;
  await sendSms([{ phone: claimed.members.phone, member_id: claimed.member_id, kind: "confirmation",
    body: `The Side Club : ${why}. Remboursement de ${euros(claimed.amount_cents)} sur votre carte, visible sous quelques jours.` }]);
  await sendEmail(claimed.members.email, "Votre commande The Side Club est remboursée",
    `Bonjour ${claimed.members.first_name},\n\n${why.charAt(0).toUpperCase() + why.slice(1)}. Le remboursement de ${euros(claimed.amount_cents)} a été émis sur votre carte ; il apparaît sous quelques jours selon votre banque.\n\nCommande : ${APP_URL}/commandes/${claimed.id}`);
  return true;
}
