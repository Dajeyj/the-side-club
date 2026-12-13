import { cronAuthorized } from "@/lib/cron";
import { runPurge } from "@/lib/purge";

// F23, une fois par jour : curl -H "Authorization: Bearer $CRON_SECRET" https://theside.club/api/cron/purge
export async function GET(req: Request) {
  if (!cronAuthorized(req)) return new Response("Unauthorized", { status: 401 });
  return Response.json(await runPurge());
}
