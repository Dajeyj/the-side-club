import Link from "next/link";
import { db, must } from "@/lib/db";
import { euros } from "@/lib/format";
import { pct, sellTime, STATUS_LABEL, type OfferStat } from "@/lib/stats";

/** F12 : les six indicateurs du pilote, par canal et par vente, plus l'indicateur de garde (désinscriptions). */
export default async function Dashboard() {
  const [channels, offers, campaigns] = await Promise.all([
    db.from("channel_stats").select("*").order("members", { ascending: false }).then(must),
    db.from("offer_stats").select("*").neq("status", "draft").order("ends_at", { ascending: false }).then(must) as Promise<OfferStat[]>,
    db.from("campaign_stats").select("sent, unsubscribed_48h").then(must),
  ]);
  const sum = <T,>(xs: T[], f: (x: T) => number) => xs.reduce((a, x) => a + f(x), 0);
  const members = sum(channels, (c) => c.members);
  const audience = sum(channels.filter((c) => c.audience_size), (c) => c.audience_size);
  const membersWithAudience = sum(channels.filter((c) => c.audience_size), (c) => c.members);
  const sent = sum(offers, (o) => o.sms_sent), clicks = sum(offers, (o) => o.sms_clicks), paid = sum(offers, (o) => o.buyers_from_sms);
  const sold = sum(offers, (o) => o.seats_sold), proposed = sum(offers, (o) => o.stock_initial);

  return (
    <>
      <h1>Tableau de bord du pilote</h1>
      <div className="kpis">
        <div className="kpi"><strong>{members}</strong><span>membres, inscription {pct(membersWithAudience, audience)}</span></div>
        <div className="kpi"><strong>{pct(clicks, sent)}</strong><span>clic SMS ({sent} envoyés)</span></div>
        <div className="kpi"><strong>{pct(paid, clicks)}</strong><span>conversion des clics</span></div>
        <div className="kpi"><strong>{pct(sold, proposed)}</strong><span>écoulement ({sold} / {proposed} places)</span></div>
        <div className="kpi"><strong>{euros(sum(offers, (o) => o.revenue_cents))}</strong><span>revenu récupéré</span></div>
        <div className="kpi"><strong>{pct(sum(campaigns, (c) => c.unsubscribed_48h), sum(campaigns, (c) => c.sent))}</strong><span>désinscription à 48 h (garde)</span></div>
      </div>

      <section>
        <h2>Par canal</h2>
        <div className="table-wrap"><table>
          <thead><tr><th>Canal</th><th className="num">Audience</th><th className="num">Inscrits</th><th className="num">Taux d&apos;inscription</th><th className="num">Désinscrits</th><th className="num">Places achetées</th><th className="num">CA</th></tr></thead>
          <tbody>{channels.map((c) => (
            <tr key={c.id}><td>{c.name}</td><td className="num">{c.audience_size ?? "—"}</td><td className="num">{c.members}</td>
              <td className="num">{c.audience_size ? pct(c.members, c.audience_size) : "—"}</td><td className="num">{c.unsubscribed}</td>
              <td className="num">{c.seats_sold}</td><td className="num">{euros(c.revenue_cents)}</td></tr>
          ))}</tbody>
        </table></div>
      </section>

      <section>
        <h2>Par vente</h2>
        <div className="table-wrap"><table>
          <thead><tr><th>Vente</th><th>Statut</th><th className="num">SMS</th><th className="num">Clic</th><th className="num">Conversion</th><th className="num">Écoulement</th><th className="num">Délai</th><th className="num">CA</th></tr></thead>
          <tbody>{offers.map((o) => (
            <tr key={o.id}><td><Link href={`/admin/ventes/${o.id}`}>{o.event_name} – {o.category}</Link></td><td>{STATUS_LABEL[o.status]}</td>
              <td className="num">{o.sms_sent}</td><td className="num">{pct(o.sms_clicks, o.sms_sent)}</td><td className="num">{pct(o.buyers_from_sms, o.sms_clicks)}</td>
              <td className="num">{pct(o.seats_sold, o.stock_initial)}</td><td className="num">{sellTime(o)}</td><td className="num">{euros(o.revenue_cents)}</td></tr>
          ))}</tbody>
        </table></div>
      </section>
    </>
  );
}
