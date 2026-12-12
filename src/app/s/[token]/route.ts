import { redirect } from "next/navigation";
import { db } from "@/lib/db";

// Lien personnel du SMS : enregistre le premier clic puis ouvre la vente (connexion par code si besoin).
export async function GET(_: Request, ctx: RouteContext<"/s/[token]">) {
  const { token } = await ctx.params;
  const { data: sms } = await db.from("sms_messages").select("id, clicked_at, sms_campaigns(offer_id)").eq("click_token", token).maybeSingle<{ id: string; clicked_at: string | null; sms_campaigns: { offer_id: string } | null }>();
  if (!sms?.sms_campaigns) redirect("/");
  if (!sms.clicked_at) await db.from("sms_messages").update({ clicked_at: new Date().toISOString() }).eq("id", sms.id);
  redirect(`/ventes/${sms.sms_campaigns.offer_id}`);
}
