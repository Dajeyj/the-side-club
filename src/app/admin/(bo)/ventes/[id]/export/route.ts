import { db, must } from "@/lib/db";
import { requireOperator } from "@/lib/session";
import { dateShort } from "@/lib/format";

const cell = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;

// F10 : commandes payées, une ligne par billet, pour l'émission par l'outil de billetterie de l'agence.
export async function GET(_: Request, ctx: RouteContext<"/admin/ventes/[id]/export">) {
  await requireOperator();
  const { id } = await ctx.params;
  const orders = must(await db.from("orders").select("id, quantity, amount_cents, paid_at, delivery_status, members(first_name, last_name, phone, email), ticket_holders(full_name), offers(category, events(name))")
    .eq("offer_id", id).eq("status", "paid").order("paid_at"));
  const rows: unknown[][] = [["commande", "evenement", "categorie", "porteur", "acheteur", "mobile", "email", "places_commande", "montant_commande_eur", "payee_le", "billets"]];
  type Row = { id: string; quantity: number; amount_cents: number; paid_at: string; delivery_status: string;
    members: { first_name: string; last_name: string; phone: string; email: string | null };
    ticket_holders: { full_name: string }[]; offers: { category: string; events: { name: string } } };
  for (const o of orders as unknown as Row[]) {
    const holders = o.ticket_holders.length ? o.ticket_holders.map((h) => h.full_name) : Array(o.quantity).fill("");
    for (const h of holders) rows.push([o.id, o.offers.events.name, o.offers.category, h, `${o.members.first_name} ${o.members.last_name}`,
      o.members.phone, o.members.email, o.quantity, (o.amount_cents / 100).toFixed(2).replace(".", ","), dateShort(o.paid_at), o.delivery_status === "issued" ? "emis" : "a_emettre"]);
  }
  // BOM + point-virgule : ouverture directe dans Excel en français.
  const csv = "﻿" + rows.map((r) => r.map(cell).join(";")).join("\r\n");
  return new Response(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="commandes-${id.slice(0, 8)}.csv"` } });
}
