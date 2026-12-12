import Link from "next/link";
import { db, must } from "@/lib/db";
import { requireMember } from "@/lib/session";
import { setAlerts } from "@/app/actions/club";
import { dateShort, euros } from "@/lib/format";

export default async function Account() {
  const member = await requireMember("/compte");
  type Row = { id: string; quantity: number; amount_cents: number; status: string; offers: { category: string; events: { name: string; starts_at: string } } };
  const orders = must(await db.from("orders").select("id, quantity, amount_cents, status, created_at, offers(category, events(name, starts_at))")
    .eq("member_id", member.id).in("status", ["paid", "cancelled", "refunded"]).order("created_at", { ascending: false })) as unknown as Row[];
  const active = member.status === "active";

  return (
    <>
      <h1>Mon compte</h1>
      <p className="lead">{member.first_name} {member.last_name}<br />{member.phone}{member.email ? <><br />{member.email}</> : null}</p>

      <section>
        <h2>Mes achats</h2>
        {orders.length === 0 ? <p className="muted">Aucun achat pour le moment.</p> : (
          <div className="table-wrap"><table>
            <thead><tr><th>Événement</th><th>Date</th><th className="num">Places</th><th className="num">Montant</th><th>Statut</th></tr></thead>
            <tbody>{orders.map((o) => (
              <tr key={o.id}>
                <td><Link href={`/commandes/${o.id}`}>{o.offers.events.name}</Link></td>
                <td>{dateShort(o.offers.events.starts_at)}</td>
                <td className="num">{o.quantity} × {o.offers.category}</td>
                <td className="num">{euros(o.amount_cents)}</td>
                <td>{o.status === "paid" ? "Confirmée" : "Remboursée"}</td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </section>

      <section>
        <h2>Mes alertes</h2>
        <p className="muted">{active ? "Vous recevez les alertes SMS qui correspondent à vos préférences." : "Vous ne recevez plus d'alertes SMS."}</p>
        <div className="row">
          <Link className="btn btn-ghost" href="/preferences">Modifier mes préférences</Link>
          <form action={setAlerts}>
            <input type="hidden" name="on" value={active ? "0" : "1"} />
            <button className="btn btn-ghost">{active ? "Ne plus recevoir d'alertes" : "Réactiver les alertes"}</button>
          </form>
        </div>
      </section>
    </>
  );
}
