"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { db, must } from "@/lib/db";
import { requireMember } from "@/lib/session";
import { OFFER_SELECT, type Offer } from "@/lib/offers";
import { checkoutUrl, finalizeOrder, ORDER_SELECT, stripe } from "@/lib/orders";

/** F7 + F8 : réserve les places de façon atomique, enregistre les porteurs, envoie vers le paiement. */
export async function buy(_: { error?: string }, f: FormData): Promise<{ error?: string }> {
  const member = await requireMember();
  const qty = Number(f.get("quantity"));
  if (!Number.isInteger(qty) || qty < 1 || qty > 20) return { error: "Quantité invalide." };
  const { data: offer } = await db.from("offers").select(OFFER_SELECT).eq("id", String(f.get("offer_id"))).maybeSingle<Offer>();
  if (!offer) return { error: "Vente introuvable." };
  const names = f.getAll("holder").map((n) => String(n).trim()).slice(0, qty);
  if (offer.events.nominative && (names.length !== qty || names.some((n) => n.length < 3)))
    return { error: "Les billets sont nominatifs : indiquez le prénom et le nom de chaque porteur." };

  const [r] = must(await db.rpc("reserve_seats", { p_offer: offer.id, p_member: member.id, p_qty: qty })) as { order_id: string | null; error: string | null }[];
  if (r.error || !r.order_id) return { error: r.error ?? "Réservation impossible." };
  const holders = names.filter(Boolean).map((full_name) => ({ order_id: r.order_id, full_name }));
  if (holders.length) must(await db.from("ticket_holders").insert(holders));

  const order = must(await db.from("orders").select(ORDER_SELECT).eq("id", r.order_id).single());
  redirect(await checkoutUrl(order));
}

/** Paiement simulé : disponible uniquement tant qu'aucune clé Stripe n'est configurée. */
export async function mockPay(f: FormData) {
  if (stripe) throw new Error("Paiement simulé désactivé : Stripe est configuré.");
  const member = await requireMember();
  const id = String(f.get("order_id"));
  const { data: o } = await db.from("orders").select("member_id").eq("id", id).maybeSingle();
  if (!o || o.member_id !== member.id) throw new Error("Commande introuvable.");
  await finalizeOrder(id, null);
  redirect(`/commandes/${id}`);
}

export async function savePreferences(f: FormData) {
  const member = await requireMember();
  must(await db.from("members").update({
    sports: f.getAll("sports").map(String),
    cities: f.getAll("cities").map(String),
    event_ids: f.getAll("events").map(String),
  }).eq("id", member.id));
  redirect("/ventes");
}

/** F11 : désinscription des alertes en un clic (et réinscription). */
export async function setAlerts(f: FormData) {
  const member = await requireMember();
  const on = f.get("on") === "1";
  must(await db.from("members").update(on
    ? { status: "active", unsubscribed_at: null, sms_consent_at: new Date().toISOString() }
    : { status: "unsubscribed", unsubscribed_at: new Date().toISOString() }).eq("id", member.id));
  refresh();
}
