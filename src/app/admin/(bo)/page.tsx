import Link from "next/link";
import { db, must } from "@/lib/db";
import { daysAgo, euros } from "@/lib/format";
import { pct, sellTime, STATUS_LABEL, type OfferStat } from "@/lib/stats";

const PERIODS = { "7": "7 jours", "30": "30 jours", "90": "3 mois", tout: "Depuis le début" } as const;
type Period = keyof typeof PERIODS;

/** F12 : les six indicateurs du pilote, par canal et par vente, plus l'indicateur de garde (désinscriptions), sur la période choisie. */
export default async function Dashboard({ searchParams }: PageProps<"/admin">) {
  const raw = String((await searchParams).p ?? "tout");
  const period: Period = raw in PERIODS ? (raw as Period) : "tout";
  const since = period === "tout" ? null : daysAgo(Number(period));
  const after = <Q extends { gte: (c: string, v: string) => Q }>(q: Q, col: string) => (since ? q.gte(col, since) : q);

  const [channels, offers, campaigns, newMembers, paidOrders] = await Promise.all([
    db.from("channel_stats").select("*").order("members", { ascending: false }).then(must),
    after(db.from("offer_stats").select("*").neq("status", "draft"), "ends_at").order("ends_at", { ascending: false }).then(must) as Promise<OfferStat[]>,
    after(db.from("campaign_stats").select("sent, unsubscribed_48h"), "sent_at").then(must),
    since ? db.from("members").select("channel_id").gte("created_at", since).then(must) : null,
    since ? db.from("orders").select("channel_id, quantity, amount_cents").eq("status", "paid").gte("paid_at", since).then(must) : null,
  ]);
  const sum = <T,>(xs: T[], f: (x: T) => number) => xs.reduce((a, x) => a + f(x), 0);
  // Sur une période : inscriptions et ventes de la période par canal ; l'audience et les désinscrits restent cumulés.
  const rows = channels.map((c) => !since ? c : {
    ...c,
    joined: newMembers!.filter((m) => m.channel_id === c.id).length,
    seats_sold: sum(paidOrders!.filter((o) => o.channel_id === c.id), (o) => o.quantity),
    revenue_cents: sum(paidOrders!.filter((o) => o.channel_id === c.id), (o) => o.amount_cents),
  });
  const members = sum(channels, (c) => c.members);
  const audience = sum(channels.filter((c) => c.audience_size), (c) => c.audience_size);
  const membersWithAudience = sum(channels.filter((c) => c.audience_size), (c) => c.members);
  const sent = sum(offers, (o) => o.sms_sent), clicks = sum(offers, (o) => o.sms_clicks), paid = sum(offers, (o) => o.buyers_from_sms);
  const sold = sum(offers, (o) => o.seats_sold), proposed = sum(offers, (o) => o.stock_initial);

  return (
    <>
      <h1>Tableau de bord du pilote</h1>
      <nav className="chips" aria-label="Période" style={{ marginBottom: 32 }}>
        {(Object.keys(PERIODS) as Period[]).map((k) => (
          <Link key={k} href={k === "tout" ? "/admin" : `/admin?p=${k}`} className="chip" aria-current={k === period ? "page" : undefined}><span>{PERIODS[k]}</span></Link>
        ))}
      </nav>
      {since && <p className="muted">Ventes dont la fin tombe dans la période, SMS envoyés et commandes payées sur la période.</p>}
      <div className="kpis">
        <div className="kpi"><strong>{members}</strong><span>membres, inscription {pct(membersWithAudience, audience)}{newMembers && `, dont ${newMembers.length} sur la période`}</span></div>
        <div className="kpi"><strong>{pct(clicks, sent)}</strong><span>clic SMS ({sent} envoyés)</span></div>
        <div className="kpi"><strong>{pct(paid, clicks)}</strong><span>conversion des clics</span></div>
        <div className="kpi"><strong>{pct(sold, proposed)}</strong><span>écoulement ({sold} / {proposed} places)</span></div>
        <div className="kpi"><strong>{euros(sum(offers, (o) => o.revenue_cents))}</strong><span>revenu récupéré</span></div>
        <div className="kpi"><strong>{pct(sum(campaigns, (c) => c.unsubscribed_48h), sum(campaigns, (c) => c.sent))}</strong><span>désinscription à 48 h (garde)</span></div>
      </div>

      <section>
        <h2>Par canal</h2>
        <div className="table-wrap"><table>
          <thead><tr><th>Canal</th><th className="num">Audience</th><th className="num">Inscrits</th>{since && <th className="num">Nouveaux</th>}<th className="num">Taux d&apos;inscription</th><th className="num">Désinscrits</th><th className="num">Places achetées</th><th className="num">CA</th></tr></thead>
          <tbody>{rows.map((c) => (
            <tr key={c.id}><td>{c.name}</td><td className="num">{c.audience_size ?? "—"}</td><td className="num">{c.members}</td>{since && <td className="num">{"joined" in c ? c.joined : 0}</td>}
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
