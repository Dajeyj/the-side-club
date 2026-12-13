import { cronAuthorized } from "@/lib/cron";
import { runReminders } from "@/lib/reminders";

// Appelée par la tâche planifiée d'Hostinger : curl -H "Authorization: Bearer $CRON_SECRET" https://theside.club/api/cron/relances
export async function GET(req: Request) {
  if (!cronAuthorized(req)) return new Response("Unauthorized", { status: 401 });
  return Response.json({ reminders: await runReminders() });
}
