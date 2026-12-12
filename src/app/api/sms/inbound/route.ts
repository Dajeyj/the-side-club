import { db } from "@/lib/db";
import { normalizePhone } from "@/lib/format";

// F11 : réponse STOP. shortcut: format JSON générique { from, text } ; à adapter au webhook du fournisseur SMS retenu.
export async function POST(req: Request) {
  const key = new URL(req.url).searchParams.get("key");
  if (!process.env.SMS_WEBHOOK_SECRET || key !== process.env.SMS_WEBHOOK_SECRET) return new Response(null, { status: 401 });
  const { from, text } = await req.json().catch(() => ({}));
  const phone = normalizePhone(String(from ?? ""));
  if (phone && /^\s*stop\b/i.test(String(text ?? ""))) {
    await db.from("members").update({ status: "unsubscribed", unsubscribed_at: new Date().toISOString() }).eq("phone", phone).eq("status", "active");
  }
  return Response.json({ ok: true });
}
