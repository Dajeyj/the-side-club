import Link from "next/link";
import { db, must } from "@/lib/db";
import { requireMember } from "@/lib/session";
import { deleteAccount, setAlerts, setPartners } from "@/app/actions/club";
import { ActionForm } from "@/components/ActionForm";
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

      <section>
        <h2>Mes consentements</h2>
        <dl className="meta consent-list">
          <dt>Alertes du club</dt>
          <dd>{active && member.sms_consent_at ? `Acceptées le ${dateShort(member.sms_consent_at)}` : "Retirées"}</dd>
          <dt>Offres des <Link href="/partenaires">partenaires officiels</Link></dt>
          <dd>{member.partner_consent_at ? `Acceptées le ${dateShort(member.partner_consent_at)}` : "Non acceptées"}</dd>
        </dl>
        <form action={setPartners}>
          <input type="hidden" name="on" value={member.partner_consent_at ? "0" : "1"} />
          <button className="btn btn-ghost">{member.partner_consent_at ? "Ne plus recevoir les offres des partenaires" : "Recevoir aussi les offres des partenaires"}</button>
        </form>
        <p className="muted small">Vos coordonnées ne sont jamais transmises aux partenaires : leurs offres passent par le club. Chaque changement est horodaté.</p>
      </section>

      <section>
        <h2>Mes données</h2>
        <p className="muted">Téléchargez tout ce que le club sait de vous : identité, préférences, consentements, alertes reçues et achats.</p>
        <a className="btn btn-ghost" href="/compte/export">Télécharger mes données</a>
        <details className="danger-zone">
          <summary>Supprimer mon compte</summary>
          <p className="muted">Votre nom, votre mobile, votre e-mail et vos préférences sont effacés, et vous ne recevrez plus rien. Vos achats restent enregistrés sans votre identité, pour la comptabilité de l&apos;agence ; les noms des porteurs d&apos;un événement à venir sont conservés jusqu&apos;à l&apos;émission des billets.</p>
          <ActionForm action={deleteAccount} submit="Supprimer définitivement mon compte">
            <label className="check"><input type="checkbox" name="confirm" /><span>Je comprends que la suppression est définitive.</span></label>
          </ActionForm>
        </details>
      </section>
    </>
  );
}
