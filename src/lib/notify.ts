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

const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Habillage des e-mails : papier, encre, Newsreader (repli Georgia), le nom du club en tête et la mention de confiance en pied. */
export function brandEmail(text: string) {
  const body = text.split(/\n{2,}/).map((p) => `<p style="margin:0 0 16px">${esc(p).replace(/\n/g, "<br>").replace(/(https?:\/\/\S+)/g, '<a href="$1" style="color:#29281f">$1</a>')}</p>`).join("");
  return `<!doctype html><html lang="fr"><body style="margin:0;background:#f3f2e9">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f2e9"><tr><td align="center" style="padding:40px 20px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px">
<tr><td style="font-family:Newsreader,Georgia,serif;font-size:22px;color:#29281f;padding-bottom:20px;border-bottom:1px solid #29281f">The Side Club</td></tr>
<tr><td style="font-family:Newsreader,Georgia,serif;font-size:17px;line-height:1.6;color:#29281f;padding:28px 0">${body}</td></tr>
<tr><td style="font-family:Helvetica,Arial,sans-serif;font-size:12px;line-height:1.5;color:#6b6858;padding-top:16px;border-top:1px solid #cfcbb8">Places officielles, en partenariat avec un revendeur agréé.<br>The Side Club, le club privé des places de dernière minute.</td></tr>
</table></td></tr></table></body></html>`;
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
      htmlContent: brandEmail(text),
    });
  } catch (e) {
    // Un e-mail de confirmation raté ne doit pas faire échouer la commande : le SMS de confirmation est déjà parti.
    console.error(`[E-MAIL échec → ${to}]`, e);
  }
}
