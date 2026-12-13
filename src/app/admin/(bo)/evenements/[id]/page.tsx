import Link from "next/link";
import { notFound } from "next/navigation";
import { requireOperator } from "@/lib/session";
import { db, must } from "@/lib/db";
import { OfferVisual, SportArt } from "@/components/SportArt";
import { dateLong, dateShort, euros } from "@/lib/format";
import { STATUS_LABEL, type OfferStat } from "@/lib/stats";

/** Fiche d'un événement : à quoi il ressemble pour les membres, et les ventes qui s'y rattachent. */
export default async function EventPage({ params }: PageProps<"/admin/evenements/[id]">) {
  await requireOperator();
  const { id } = await params;
  const { data: ev } = await db.from("events").select("*, sports(label), cities(label)").eq("id", id).maybeSingle();
  if (!ev) notFound();
  const [sales, flags] = await Promise.all([
    db.from("offer_stats").select("*").eq("event_id", id).order("ends_at").then(must) as Promise<OfferStat[]>,
    db.from("offers").select("id, hospitality, image_url").eq("event_id", id).then(must),
  ]);
  const past = new Date(ev.starts_at) < new Date();
  const flag = new Map(flags.map((f) => [f.id, f]));
  const visible = sales.filter((s) => s.status === "published");
  const shown = visible.length ? visible : sales.filter((s) => s.status !== "cancelled");

  return (
    <>
      <p className="eyebrow"><Link href="/admin/evenements">Événements</Link></p>
      <h1>{ev.name}</h1>
      <p className="muted">{ev.sports.label}. {dateLong(ev.starts_at)}, {ev.venue}, {ev.cities.label}. Billets {ev.nominative ? "nominatifs" : "libres"}.</p>

      <section style={{ marginTop: 56 }}>
        <h2>Aperçu membre</h2>
        <p className="muted small">
          {past ? "L'événement est passé : voici comment ses ventes se présentaient aux membres." : visible.length ? "Tel que les membres le voient dans « Ventes en cours »." : shown.length
            ? "Tel que les membres le verront une fois une vente publiée. Aucune vente n'est publiée pour l'instant."
            : "Créez une vente pour que l'événement apparaisse aux membres."}
        </p>
        <div className="preview">
          {shown.length ? (
            <ul className="sales">
              {shown.map((s, i) => {
                const f = flag.get(s.id);
                const left = s.stock_initial - s.seats_sold;
                return (
                  <li key={s.id} className={f?.hospitality ? "sale hospitality" : "sale"} style={{ "--i": i } as React.CSSProperties}>
                    <div className="sale-row">
                      <OfferVisual sport={ev.sport} imageUrl={f?.image_url} draw />
                      <div>
                        <h3>{ev.name}</h3>
                        <p className="when">{dateLong(ev.starts_at)}</p>
                        <p className="when">{ev.venue}, {s.category}</p>
                        {f?.hospitality && <span className="hospitality-label">Hospitalité</span>}
                      </div>
                      <div className="sale-price">
                        <strong>{euros(s.price_cents)}</strong>
                        <span className={`tag ${left > 0 ? "tag-live" : ""}`}>{left > 0 ? `${left} place${left > 1 ? "s" : ""} restante${left > 1 ? "s" : ""}` : "Complet"}</span>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="sale-row"><div className="art"><SportArt sport={ev.sport} draw /></div><div><h3>{ev.name}</h3><p className="when">{dateLong(ev.starts_at)}</p><p className="when">{ev.venue}</p></div></div>
          )}
        </div>
      </section>

      <section>
        <div className="row between" style={{ alignItems: "baseline" }}>
          <h2>Ventes de l&apos;événement</h2>
          {!past && <Link className="btn" href={`/admin/ventes?evenement=${ev.id}`}>Créer une vente</Link>}
        </div>
        {sales.length ? (
          <div className="table-wrap"><table>
            <thead><tr><th>Vente</th><th>Statut</th><th>Fin</th><th className="num">Prix</th><th className="num">Vendues</th><th className="num">CA</th></tr></thead>
            <tbody>{sales.map((o) => (
              <tr key={o.id}>
                <td><Link href={`/admin/ventes/${o.id}`}>{o.category}</Link></td>
                <td>{STATUS_LABEL[o.status]}</td>
                <td>{dateShort(o.ends_at)}</td>
                <td className="num">{euros(o.price_cents)}</td>
                <td className="num">{o.seats_sold} / {o.stock_initial}</td>
                <td className="num">{euros(o.revenue_cents)}</td>
              </tr>
            ))}</tbody>
          </table></div>
        ) : <p className="empty">Aucune vente pour cet événement.</p>}
      </section>
    </>
  );
}
