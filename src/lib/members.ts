import { db, must } from "@/lib/db";

/**
 * Suppression d'un compte (F17), à la demande du membre ou par l'équipe : l'identité est effacée, les commandes restent
 * (comptabilité de l'agence) sans nom ni coordonnées. Les noms des porteurs sont retirés des événements passés ;
 * ceux d'un événement à venir restent, sans quoi les billets ne pourraient plus être émis.
 */
export async function anonymizeMember(id: string) {
  const now = new Date().toISOString();
  must(await db.from("members").update({
    first_name: "Membre", last_name: "supprimé", email: null, phone: `supprime-${id}`,
    sports: [], cities: [], event_ids: [], status: "unsubscribed", unsubscribed_at: now, partner_consent_at: null, deleted_at: now,
  }).eq("id", id));
  must(await db.from("event_interests").delete().eq("member_id", id));
  type O = { id: string; offers: { events: { starts_at: string } } };
  const orders = must(await db.from("orders").select("id, offers(events(starts_at))").eq("member_id", id)) as unknown as O[];
  const past = orders.filter((o) => o.offers.events.starts_at < now).map((o) => o.id);
  if (past.length) must(await db.from("ticket_holders").delete().in("order_id", past));
}

/** Tout ce que le club sait d'un membre, pour l'export de ses données (droit d'accès RGPD). */
export async function memberData(id: string) {
  const [member, consents, orders, alerts, interests] = await Promise.all([
    db.from("members").select("first_name, last_name, phone, email, status, created_at, sms_consent_at, partner_consent_at, unsubscribed_at, sports, cities, channels(name)").eq("id", id).single().then(must),
    db.from("consents").select("kind, granted, text, source, created_at").eq("member_id", id).order("created_at").then(must),
    db.from("orders").select("created_at, status, quantity, amount_cents, paid_at, offers(category, events(name, starts_at, venue)), ticket_holders(full_name)").eq("member_id", id).in("status", ["paid", "refunded", "cancelled"]).order("created_at").then(must),
    db.from("sms_messages").select("kind, created_at, clicked_at, body").eq("member_id", id).order("created_at").then(must),
    db.from("event_interests").select("created_at, events(name, starts_at)").eq("member_id", id).then(must),
  ]);
  return { exporte_le: new Date().toISOString(), membre: member, consentements: consents, commandes: orders, messages: alerts, evenements_suivis: interests };
}
