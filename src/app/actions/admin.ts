"use server";

import { randomBytes } from "crypto";
import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { db, must } from "@/lib/db";
import { requireOperator } from "@/lib/session";
import { sendSms } from "@/lib/notify";
import { hashPassword, verifyPassword } from "@/lib/password";
import { refundOrder } from "@/lib/orders";
import { isAllowedSmsTime, parisLocalToDate } from "@/lib/format";
import { loadCrm } from "@/lib/crm-data";
import { applyFilters, parseFilters } from "@/lib/crm";

type Res = { error?: string; ok?: string };
const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const APP_URL = process.env.APP_URL ?? "http://localhost:3000";

/** F1 : un canal = un lien d'invitation (CE, entreprise ou fichier clients de l'agence). */
export async function createChannel(_: Res, f: FormData): Promise<Res> {
  await requireOperator();
  const name = str(f, "name"), type = str(f, "type");
  const audience = str(f, "audience_size");
  if (!name || !["ce", "entreprise", "clients"].includes(type)) return { error: "Nom et type requis." };
  must(await db.from("channels").insert({
    name, type, audience_size: audience ? Number(audience) : null, invite_code: randomBytes(6).toString("base64url"),
  }));
  refresh();
  return { ok: `Canal « ${name} » créé.` };
}

export async function createEvent(_: Res, f: FormData): Promise<Res> {
  await requireOperator();
  const name = str(f, "name"), sport = str(f, "sport"), venue = str(f, "venue"), city = str(f, "city"), starts = str(f, "starts_at");
  if (!name || !sport || !venue || !city || !starts) return { error: "Tous les champs sont requis." };
  const ev = must(await db.from("events").insert({ name, sport, venue, city, starts_at: parisLocalToDate(starts).toISOString(), nominative: f.get("nominative") === "on" }).select("id").single());
  redirect(`/admin/evenements/${ev.id}`);
}

/** F4 : création d'une vente, en brouillon. */
export async function createOffer(_: Res, f: FormData): Promise<Res> {
  await requireOperator();
  const price = Math.round(Number(str(f, "price").replace(",", ".")) * 100);
  const stock = Number(str(f, "stock"));
  const ends = str(f, "ends_at"), starts = str(f, "starts_at");
  if (!str(f, "event_id") || !str(f, "category") || !ends) return { error: "Événement, catégorie et fin de vente sont requis." };
  if (!(price > 0) || !Number.isInteger(stock) || stock < 1) return { error: "Prix et nombre de places doivent être positifs." };
  const endsAt = parisLocalToDate(ends);
  if (endsAt <= new Date()) return { error: "La fin de vente doit être dans le futur." };
  const image = str(f, "image_url");
  if (image && !/^https:\/\//.test(image)) return { error: "Le visuel doit être une URL https." };
  const offer = must(await db.from("offers").insert({
    event_id: str(f, "event_id"), category: str(f, "category"), hospitality: f.get("hospitality") === "on", kind: str(f, "kind") === "preview" ? "preview" : "last_minute", description: str(f, "description") || null, image_url: image || null,
    price_cents: price, stock_initial: stock, ends_at: endsAt.toISOString(),
    ...(starts ? { starts_at: parisLocalToDate(starts).toISOString() } : {}),
  }).select("id").single());
  redirect(`/admin/ventes/${offer.id}`);
}

export async function setOfferStatus(f: FormData) {
  await requireOperator();
  const status = str(f, "status");
  if (!["draft", "published", "closed"].includes(status)) return;
  // Une vente annulée a été remboursée : elle ne peut plus être republiée.
  must(await db.from("offers").update({ status }).eq("id", str(f, "offer_id")).neq("status", "cancelled"));
  refresh();
}

/** F5 : ciblage (préférences, consentement, plafond hebdo, canaux choisis) et envoi avec un lien personnel par membre. */
export async function sendCampaign(_: Res, f: FormData): Promise<Res> {
  await requireOperator();
  const offerId = str(f, "offer_id"), text = str(f, "text");
  const channels = f.getAll("channels").map(String);
  if (!text.includes("{lien}")) return { error: "Le texte doit contenir {lien}." };
  if (!text.includes("[STOP_CODE]")) return { error: "Le texte doit contenir « STOP au [STOP_CODE] » : Brevo y insère le numéro de désinscription (obligatoire)." };
  if (!isAllowedSmsTime()) return { error: "Envoi impossible maintenant : les SMS commerciaux partent du lundi au samedi, de 8 h à 20 h, hors jours fériés." };
  const offer = must(await db.from("offers").select("status, ends_at").eq("id", offerId).single());
  if (offer.status !== "published" || new Date(offer.ends_at) <= new Date()) return { error: "Publiez la vente avant d'envoyer l'alerte." };

  let recipients = must(await db.rpc("campaign_recipients", { p_offer: offerId, p_channels: channels.length ? channels : null })) as { id: string; phone: string }[];
  // F18 : un segment du CRM restreint encore la cible (les règles de consentement, de préférences et de plafond restent appliquées).
  const segmentId = str(f, "segment") || null;
  if (segmentId) {
    const seg = must(await db.from("segments").select("filters").eq("id", segmentId).single());
    const inSegment = new Set(applyFilters((await loadCrm()).rows, parseFilters(seg.filters as Record<string, string>)).map((m) => m.id));
    recipients = recipients.filter((r) => inSegment.has(r.id));
  }
  if (!recipients.length) return { error: "Aucun membre ne correspond (préférences, consentement, plafond hebdomadaire, segment ou déjà alerté)." };
  const campaign = must(await db.from("sms_campaigns").insert({ offer_id: offerId, text, channel_ids: channels.length ? channels : null, segment_id: segmentId }).select("id").single());
  await sendSms(recipients.map((m) => {
    const click_token = randomBytes(9).toString("base64url");
    return { phone: m.phone, member_id: m.id, campaign_id: campaign.id, kind: "campaign" as const, click_token, body: text.replace("{lien}", `${APP_URL}/s/${click_token}`) };
  }));
  refresh();
  const { count: failed } = await db.from("sms_messages").select("id", { count: "exact", head: true }).eq("campaign_id", campaign.id).eq("status", "failed");
  return failed ? { error: `${recipients.length - failed} SMS envoyé(s), ${failed} en échec : voir le journal des SMS.` } : { ok: `${recipients.length} SMS envoyé(s).` };
}

export async function setDelivery(f: FormData) {
  await requireOperator();
  must(await db.from("orders").update({ delivery_status: f.get("issued") === "1" ? "issued" : "to_issue" }).eq("id", str(f, "order_id")));
  refresh();
}

export async function saveSettings(_: Res, f: FormData): Promise<Res> {
  await requireOperator();
  const v = (k: string) => Number(str(f, k));
  const s = { max_seats_per_member: v("max_seats_per_member"), hold_minutes: v("hold_minutes"), weekly_sms_cap: v("weekly_sms_cap") };
  if (Object.values(s).some((n) => !Number.isInteger(n) || n < 1 || n > 60)) return { error: "Valeurs entières entre 1 et 60." };
  const reminder_hours = v("reminder_hours"), retention_months = v("retention_months");
  if (!Number.isInteger(reminder_hours) || reminder_hours < 0 || reminder_hours > 72) return { error: "Relance : un nombre d'heures entre 0 et 72." };
  if (!Number.isInteger(retention_months) || retention_months < 0 || retention_months > 60) return { error: "Conservation : un nombre de mois entre 0 et 60." };
  must(await db.from("settings").update({ ...s, reminder_hours, retention_months }).eq("id", 1));
  refresh();
  return { ok: "Règles enregistrées." };
}

export async function refundOne(f: FormData) {
  await requireOperator();
  await refundOrder(str(f, "order_id"), "manual");
  refresh();
}

/** Événement annulé : la vente passe en « annulée » (plus d'achat possible) et chaque commande payée est remboursée. */
export async function cancelOffer(_: Res, f: FormData): Promise<Res> {
  await requireOperator();
  if (f.get("confirm") !== "on") return { error: "Cochez la case pour confirmer : l'annulation rembourse tous les acheteurs et ne peut pas être défaite." };
  const offerId = str(f, "offer_id");
  must(await db.from("offers").update({ status: "cancelled" }).eq("id", offerId));
  const paid = must(await db.from("orders").select("id").eq("offer_id", offerId).eq("status", "paid"));
  let done = 0;
  const failed: string[] = [];
  for (const o of paid) {
    try { if (await refundOrder(o.id, "event_cancelled")) done++; } catch { failed.push(o.id.slice(0, 8)); }
  }
  refresh();
  return failed.length
    ? { error: `Vente annulée. ${done} commande(s) remboursée(s), ${failed.length} en échec (${failed.join(", ")}) : relancez l'annulation ou remboursez-les dans Stripe.` }
    : { ok: `Vente annulée. ${done} commande(s) remboursée(s), acheteurs prévenus par SMS et e-mail.` };
}

export async function createOperator(_: Res, f: FormData): Promise<Res> {
  await requireOperator();
  const email = str(f, "email").toLowerCase();
  const password = String(f.get("password") ?? "");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "E-mail invalide." };
  if (password.length < 10) return { error: "Mot de passe de 10 caractères minimum." };
  const role = str(f, "role") === "agence" ? "agence" : "club";
  const { error } = await db.from("operators").insert({ email, role, password_hash: await hashPassword(password) });
  if (error) return { error: error.code === "23505" ? "Cet e-mail a déjà un compte." : error.message };
  refresh();
  return { ok: `Compte créé pour ${email}. Transmettez-lui son mot de passe par un autre canal que l'e-mail.` };
}

export async function removeOperator(f: FormData) {
  const me = await requireOperator();
  const id = str(f, "operator_id");
  const { count } = await db.from("operators").select("id", { count: "exact", head: true });
  // Ni soi-même ni le dernier compte : le back-office doit rester accessible.
  if (id === me.id || (count ?? 0) <= 1) return;
  must(await db.from("operators").delete().eq("id", id));
  refresh();
}

/** Un opérateur change son propre mot de passe ; un mauvais mot de passe actuel compte comme un échec de connexion. */
export async function changeMyPassword(_: Res, f: FormData): Promise<Res> {
  const me = await requireOperator();
  const current = String(f.get("current") ?? ""), next = String(f.get("password") ?? ""), confirm = String(f.get("confirm") ?? "");
  const since = new Date(Date.now() - 15 * 60_000).toISOString();
  const { count } = await db.from("operator_login_failures").select("id", { count: "exact", head: true }).eq("email", me.email).gte("created_at", since);
  if ((count ?? 0) >= 5) return { error: "Trop de tentatives. Réessayez dans 15 minutes." };
  const { password_hash } = must(await db.from("operators").select("password_hash").eq("id", me.id).single());
  if (!(await verifyPassword(current, password_hash))) {
    await db.from("operator_login_failures").insert({ email: me.email });
    return { error: "Mot de passe actuel incorrect." };
  }
  if (next.length < 10) return { error: "Nouveau mot de passe de 10 caractères minimum." };
  if (next !== confirm) return { error: "Les deux nouveaux mots de passe ne sont pas identiques." };
  if (next === current) return { error: "Le nouveau mot de passe doit être différent de l'actuel." };
  must(await db.from("operators").update({ password_hash: await hashPassword(next) }).eq("id", me.id));
  return { ok: "Mot de passe changé. Il servira à votre prochaine connexion." };
}

/** F16 : partenaires officiels affichés sur /partenaires. */
export async function addPartner(_: Res, f: FormData): Promise<Res> {
  await requireOperator();
  const name = str(f, "name"), url = str(f, "url");
  if (!name) return { error: "Le nom est requis." };
  if (url && !/^https:\/\//.test(url)) return { error: "Le site doit être une URL https." };
  must(await db.from("partners").insert({ name, description: str(f, "description") || null, url: url || null }));
  refresh();
  return { ok: `${name} ajouté aux partenaires.` };
}

export async function removePartner(f: FormData) {
  await requireOperator();
  must(await db.from("partners").delete().eq("id", str(f, "id")));
  refresh();
}
