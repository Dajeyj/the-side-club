import { db, must } from "./db";

export type SmsRow = {
  phone: string; body: string; kind: "otp" | "campaign" | "confirmation";
  member_id?: string; campaign_id?: string; click_token?: string;
};

// shortcut: aucun fournisseur SMS branché — les SMS sont journalisés (console + table sms_messages, visibles dans /admin/sms).
// Pour le pilote, appeler ici l'API Brevo ou Twilio et stocker leur statut de remise.
export const SMS_MOCK = true;

export async function sendSms(rows: SmsRow[]) {
  if (!rows.length) return;
  must(await db.from("sms_messages").insert(rows));
  for (const r of rows) console.log(`[SMS → ${r.phone}] ${r.body}`);
}

// shortcut: e-mails journalisés en console ; brancher Brevo ou Resend avant le pilote.
export async function sendEmail(to: string | null, subject: string, text: string) {
  if (to) console.log(`[E-MAIL → ${to}] ${subject}\n${text}`);
}
