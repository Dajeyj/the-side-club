import { timingSafeEqual } from "crypto";
import { runReminders } from "@/lib/reminders";

// Appelée par la tâche planifiée d'Hostinger : curl -H "Authorization: Bearer $CRON_SECRET" https://theside.club/api/cron/relances
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const given = Buffer.from(req.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  if (!secret || given.length !== expected.length || !timingSafeEqual(given, expected)) return new Response("Unauthorized", { status: 401 });
  return Response.json({ reminders: await runReminders() });
}
