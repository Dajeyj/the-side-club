import { getMember } from "@/lib/session";
import { seatsLeft } from "@/lib/offers";

// Stock restant, interrogé toutes les quelques secondes par la page de vente.
export async function GET(_: Request, ctx: RouteContext<"/api/stock/[id]">) {
  if (!(await getMember())) return new Response(null, { status: 401 });
  const { id } = await ctx.params;
  return Response.json({ left: await seatsLeft(id) }, { headers: { "Cache-Control": "no-store" } });
}
