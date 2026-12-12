import { db } from "@/lib/db";
import { normalizePhone } from "@/lib/format";

// F11 : désinscription par SMS. Brevo appelle cette URL (webUrl de chaque SMS) pour chaque événement du message.
// shortcut: champs Brevo (msg_status, reply, to) lus dans leur doc des webhooks, non vérifiés sur un vrai appel ; à contrôler au premier STOP réel.
export async function POST(req: Request) {
  const key = new URL(req.url).searchParams.get("key");
  if (!process.env.SMS_WEBHOOK_SECRET || key !== process.env.SMS_WEBHOOK_SECRET) return new Response(null, { status: 401 });
  const e = await req.json().catch(() => ({}));
  const phone = normalizePhone(String(e.to ?? e.from ?? "").replace(/^(33)/, "+33"));
  const stop = /unsub/i.test(String(e.msg_status ?? e.event ?? "")) || /^\s*stop\b/i.test(String(e.reply ?? e.text ?? ""));
  if (phone && stop) {
    await db.from("members").update({ status: "unsubscribed", unsubscribed_at: new Date().toISOString() }).eq("phone", phone).eq("status", "active");
  }
  return Response.json({ ok: true });
}
