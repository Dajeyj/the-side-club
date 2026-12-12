import { db, must } from "./db";
import { toGsm } from "./format";

export type SmsRow = {
  phone: string; body: string; kind: "otp" | "campaign" | "confirmation";
  member_id?: string; campaign_id?: string; click_token?: string;
};

const BREVO_KEY = process.env.BREVO_API_KEY;
const APP_URL = process.env.APP_URL ?? "http://localhost:3000";

/** Sans clé Brevo, SMS et e-mails sont seulement journalisés (console + /admin/sms). */
export const SMS_MOCK = !BREVO_KEY;

async function brevo(path: string, body: object) {
  const res = await fetch(`https://api.brevo.com/v3${path}`, {
    method: "POST",
    headers: { "api-key": BREVO_KEY!, "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`Brevo ${res.status} : ${await res.text()}`);
  return res.json();
}

/** Journalise chaque SMS puis l'envoie via Brevo ; le statut (sent / failed) reste visible dans /admin/sms. */
export async function sendSms(rows: SmsRow[]) {
  if (!rows.length) return;
  const clean = rows.map((r) => ({ ...r, body: toGsm(r.body) }));
  const saved = must(await db.from("sms_messages").insert(clean.map((r) => ({ ...r, status: SMS_MOCK ? "mock" : "queued" }))).select("id"));
  if (SMS_MOCK) {
    for (const r of clean) console.log(`[SMS simulé → ${r.phone}] ${r.body}`);
    return;
  }
  const webhook = process.env.SMS_WEBHOOK_SECRET ? `${APP_URL}/api/sms/inbound?key=${process.env.SMS_WEBHOOK_SECRET}` : undefined;
  // 10 envois en parallèle : assez rapide pour quelques milliers de membres sans saturer l'API.
  for (let i = 0; i < clean.length; i += 10) {
    await Promise.all(clean.slice(i, i + 10).map(async (r, j) => {
      const id = saved[i + j].id;
      try {
        await brevo("/transactionalSMS/send", {
          sender: process.env.BREVO_SMS_SENDER || "TheSideClub", // 11 caractères alphanumériques maximum
          recipient: r.phone,
          content: r.body,
          type: r.kind === "campaign" ? "marketing" : "transactional",
          tag: r.kind,
          ...(webhook ? { webUrl: webhook } : {}),
        });
        await db.from("sms_messages").update({ status: "sent" }).eq("id", id);
      } catch (e) {
        console.error(`[SMS échec → ${r.phone}]`, e);
        await db.from("sms_messages").update({ status: "failed" }).eq("id", id);
      }
    }));
  }
}

/** E-mail transactionnel (confirmations). L'expéditeur doit être validé dans Brevo (Senders & IP). */
export async function sendEmail(to: string | null, subject: string, text: string) {
  if (!to) return;
  if (SMS_MOCK || !process.env.BREVO_SENDER_EMAIL) {
    console.log(`[E-MAIL simulé → ${to}] ${subject}\n${text}`);
    return;
  }
  try {
    await brevo("/smtp/email", {
      sender: { name: "The Side Club", email: process.env.BREVO_SENDER_EMAIL },
      to: [{ email: to }],
      subject,
      textContent: text,
    });
  } catch (e) {
    // Un e-mail de confirmation raté ne doit pas faire échouer la commande : le SMS de confirmation est déjà parti.
    console.error(`[E-MAIL échec → ${to}]`, e);
  }
}
