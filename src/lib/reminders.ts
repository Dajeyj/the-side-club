import { randomBytes } from "crypto";
import { db, must } from "@/lib/db";
import { sendSms } from "@/lib/notify";
import { isAllowedSmsTime } from "@/lib/format";

const APP_URL = process.env.APP_URL ?? "http://localhost:3000";
const hour = (d: string) => new Date(d).toLocaleTimeString("fr-FR", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit" }).replace(":", "h");

/**
 * Relance unique d'une vente publiée, déjà alertée, qui a encore des places à X heures de sa fin.
 * Appelée toutes les 15 min par une tâche planifiée ; hors plage horaire SMS, la relance attend le passage suivant.
 */
export async function runReminders(now = new Date()) {
  const { reminder_hours } = must(await db.from("settings").select("reminder_hours").single());
  if (!reminder_hours || !isAllowedSmsTime(now)) return [];
  const horizon = new Date(now.getTime() + reminder_hours * 36e5).toISOString();
  const offers = must(await db.from("offers").select("id, category, ends_at, events(name), sms_campaigns!inner(id)")
    .eq("status", "published").is("reminder_sent_at", null).gt("ends_at", now.toISOString()).lte("ends_at", horizon)) as unknown as
    { id: string; category: string; ends_at: string; events: { name: string } }[];

  const done: { offer: string; sent: number }[] = [];
  for (const o of offers) {
    const left = must(await db.rpc("seats_left", { p_offer: o.id })) as number;
    if (left < 1) continue;
    // Le verrou : seul le passage qui pose reminder_sent_at envoie, même si deux appels se croisent.
    const claimed = must(await db.from("offers").update({ reminder_sent_at: now.toISOString() }).eq("id", o.id).is("reminder_sent_at", null).select("id"));
    if (!claimed.length) continue;
    const recipients = must(await db.rpc("reminder_recipients", { p_offer: o.id })) as { id: string; phone: string }[];
    if (!recipients.length) { done.push({ offer: o.id, sent: 0 }); continue; }
    const text = `The Side Club : plus que ${left} place${left > 1 ? "s" : ""} pour ${o.events.name} (${o.category}), fin de la vente à ${hour(o.ends_at)}. {lien} STOP au [STOP_CODE]`;
    const campaign = must(await db.from("sms_campaigns").insert({ offer_id: o.id, text, is_reminder: true }).select("id").single());
    await sendSms(recipients.map((m) => {
      const click_token = randomBytes(9).toString("base64url");
      return { phone: m.phone, member_id: m.id, campaign_id: campaign.id, kind: "campaign" as const, click_token, body: text.replace("{lien}", `${APP_URL}/s/${click_token}`) };
    }));
    done.push({ offer: o.id, sent: recipients.length });
  }
  return done;
}
