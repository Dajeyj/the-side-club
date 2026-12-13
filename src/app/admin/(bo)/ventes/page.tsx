import { requireOperator } from "@/lib/session";
import Link from "next/link";
import { db, must } from "@/lib/db";
import { ActionForm } from "@/components/ActionForm";
import { createOffer } from "@/app/actions/admin";
import { dateShort, euros } from "@/lib/format";
import { STATUS_LABEL, type OfferStat } from "@/lib/stats";

export default async function AdminOffers({ searchParams }: PageProps<"/admin/ventes">) {
  await requireOperator(); // avant toute lecture : la mise en page seule ne bloque pas les données déjà en cours d'envoi
  const [offers, events] = await Promise.all([
    db.from("offer_stats").select("*").order("ends_at", { ascending: false }).then(must) as Promise<OfferStat[]>,
    db.from("events").select("id, name, starts_at").gt("starts_at", new Date().toISOString()).order("starts_at").then(must),
  ]);
  const preselect = String((await searchParams).evenement ?? "");
  return (
    <>
      <h1>Ventes</h1>
      <div className="card" style={{ maxWidth: 620, marginBottom: 56 }}>
        <h3>Nouvelle vente</h3>
        {events.length === 0 ? <p className="muted">Créez d&apos;abord un <Link href="/admin/evenements">événement</Link> à venir.</p> : (
          <ActionForm action={createOffer} submit="Créer en brouillon">
            <label className="field"><span>Événement</span><select name="event_id" defaultValue={preselect || undefined}>{events.map((e) => <option key={e.id} value={e.id}>{e.name}, {dateShort(e.starts_at)}</option>)}</select></label>
            <label className="field"><span>Catégorie (ex. Catégorie 1, Loge, Hospitalité)</span><input type="text" name="category" required /></label>
            <div className="row" style={{ alignItems: "stretch" }}>
              <label className="field" style={{ flex: 1 }}><span>Prix membre par place (€)</span><input type="text" name="price" inputMode="decimal" required /></label>
              <label className="field" style={{ flex: 1 }}><span>Nombre de places</span><input type="number" name="stock" min={1} required /></label>
            </div>
            <div className="row" style={{ alignItems: "stretch" }}>
              <label className="field" style={{ flex: 1 }}><span>Ouverture (vide = dès publication)</span><input type="datetime-local" name="starts_at" /></label>
              <label className="field" style={{ flex: 1 }}><span>Fin de vente (heure de Paris)</span><input type="datetime-local" name="ends_at" required /></label>
            </div>
            <label className="field"><span>Type de vente</span><select name="kind"><option value="last_minute">Dernière minute : places qui se libèrent, alertées par SMS</option><option value="preview">Avant-première : package vendu à l&apos;avance, réservé au club</option></select></label>
            <label className="check"><input type="checkbox" name="hospitality" /><span>Vente d&apos;hospitalité (loge, salon) : signalée en laiton aux membres</span></label>
            <label className="field"><span>Description</span><textarea name="description" /></label>
            <label className="field"><span>Visuel (URL https d&apos;une image)</span><input type="url" name="image_url" /></label>
          </ActionForm>
        )}
      </div>
      <h2>Toutes les ventes</h2>
      <div className="table-wrap"><table>
        <thead><tr><th>Vente</th><th>Statut</th><th>Fin</th><th className="num">Prix</th><th className="num">Vendues</th><th className="num">CA</th></tr></thead>
        <tbody>{offers.map((o) => (
          <tr key={o.id}>
            <td><Link href={`/admin/ventes/${o.id}`}>{o.event_name} – {o.category}</Link></td>
            <td><span className={`tag ${o.status === "published" ? "tag-live" : ""}`}>{STATUS_LABEL[o.status]}</span></td>
            <td>{dateShort(o.ends_at)}</td>
            <td className="num">{euros(o.price_cents)}</td>
            <td className="num">{o.seats_sold} / {o.stock_initial}</td>
            <td className="num">{euros(o.revenue_cents)}</td>
          </tr>
        ))}</tbody>
      </table></div>
    </>
  );
}
