import { requireOperator } from "@/lib/session";
import Link from "next/link";
import { LineChart } from "@/components/LineChart";
import { SPORT_LABELS } from "@/components/SportArt";
import { loadDashboard } from "@/lib/dashboard-data";
import { daysAgo, euros } from "@/lib/format";
import { BANDS, bySport, cumulative, duration, hoursToShare, insights, minSample, saleDelays, sendGrid, speedCurve, type ChannelRow } from "@/lib/insights";
import { dateTicks, dayMonthHour, eurosCompact, median, niceMax, nowMs, ticks } from "@/lib/chart";
import { pct, sellTime, STATUS_LABEL, type OfferStat } from "@/lib/stats";

const PERIODS = { "7": "7 jours", "30": "30 jours", "90": "3 mois", tout: "Depuis le début" } as const;
type Period = keyof typeof PERIODS;
const DAY_SHORT = ["", "Lun.", "Mar.", "Mer.", "Jeu.", "Ven.", "Sam."];
// Pour les phrases : « Le rugby pèse… »
const SPORT_PHRASE: Record<string, string> = {
  rugby: "Le rugby", football: "Le football", tennis: "Le tennis", formule1: "La Formule 1", basket: "Le basket",
  handball: "Le handball", cyclisme: "Le cyclisme", golf: "Le golf", athletisme: "L'athlétisme", concert: "Les concerts",
};
const sum = <T,>(xs: T[], f: (x: T) => number) => xs.reduce((a, x) => a + f(x), 0);

/** Tableau de bord du pilote : la valeur récupérée d'abord, puis ce qui l'explique et ce qu'il faut en faire. */
export default async function Dashboard({ searchParams }: PageProps<"/admin">) {
  await requireOperator(); // avant toute lecture : la mise en page seule ne bloque pas les données déjà en cours d'envoi
  const raw = String((await searchParams).p ?? "tout");
  const period: Period = raw in PERIODS ? (raw as Period) : "tout";
  const since = period === "tout" ? null : daysAgo(Number(period));
  const { sales, orders, channels, smsByChannel, campaigns, members } = await loadDashboard(since);
  const now = nowMs();

  // La valeur
  const revenue = sum(orders, (o) => o.amount_cents), seats = sum(orders, (o) => o.quantity);
  const names = new Map(sales.map((s) => [s.id, s.event_name]));
  const curve = cumulative(orders, names);
  const start = since ? +new Date(since) : curve.length ? curve[0].t - 864e5 : now - 30 * 864e5;
  const revMax = niceMax(revenue * 1.05);

  // Les six indicateurs du pilote
  const withAudience = channels.filter((c) => c.audience_size);
  const sent = sum(sales, (s) => s.sms_sent), clicks = sum(sales, (s) => s.sms_clicks), buyers = sum(sales, (s) => s.buyers_from_sms);
  const stock = sum(sales, (s) => s.stock_initial), sold = sum(sales, (s) => s.seats_sold);
  const sellHours = sales.filter((s) => s.first_sms_at && s.last_sale_at && s.seats_sold >= s.stock_initial)
    .map((s) => (+new Date(s.last_sale_at!) - +new Date(s.first_sms_at!)) / 36e5);
  const medSell = median(sellHours);
  const newMembers = since ? members.filter((m) => m.created_at >= since).length : null;

  // Par canal
  const sms = new Map(smsByChannel.map((c) => [c.channel_id, c]));
  const rows: (ChannelRow & { audience: number | null; joined: number })[] = channels.map((c) => {
    const own = orders.filter((o) => o.channel_id === c.id), s = sms.get(c.id);
    return { id: c.id, name: c.name, members: c.members - c.unsubscribed, audience: c.audience_size, revenue: sum(own, (o) => o.amount_cents),
      buyers: new Set(own.map((o) => o.member_id)).size, clickRate: s?.reached ? s.clickers / s.reached : null,
      joined: members.filter((m) => m.channel_id === c.id && (!since || m.created_at >= since)).length };
  }).sort((a, b) => b.revenue - a.revenue);
  const topRevenue = Math.max(1, ...rows.map((r) => r.revenue));

  // L'analyse
  const findings = insights(sales, orders, rows, SPORT_PHRASE);
  const delays = saleDelays(sales, orders);
  const speed = speedCurve(delays, 12), h50 = hoursToShare(delays, 0.5);
  const grid = sendGrid(sales), floor = minSample(sent), solid = grid.filter((c) => c.sent >= floor);
  const gridMax = Math.max(0.0001, ...solid.map((c) => c.rate));
  const best = [...solid].sort((a, b) => b.rate - a.rate)[0];
  const sports = bySport(sales, SPORT_LABELS), sportMax = Math.max(1, ...sports.map((s) => s.revenue));
  const funnel = [
    { label: "SMS d'alerte envoyés", n: sent },
    { label: "Membres qui ont ouvert la vente", n: clicks },
    { label: "Membres qui ont acheté", n: buyers },
  ];

  return (
    <div className="dash">
      <div className="dash-head">
        <h1>Tableau de bord</h1>
        <nav className="chips" aria-label="Période">
          {(Object.keys(PERIODS) as Period[]).map((k) => (
            <Link key={k} href={k === "tout" ? "/admin" : `/admin?p=${k}`} className="chip" aria-current={k === period ? "page" : undefined}><span>{PERIODS[k]}</span></Link>
          ))}
        </nav>
      </div>

      <section className="value">
        <p className="value-label">Chiffre d&apos;affaires récupéré {since ? `sur les ${PERIODS[period].toLowerCase()} écoulés` : "depuis le lancement"}</p>
        <p className="value-figure">{euros(revenue)}</p>
        <p className="value-sub">{seats.toLocaleString("fr-FR")} places vendues qui seraient restées vides, sur {sales.length} ventes flash. Panier moyen {orders.length ? euros(Math.round(revenue / orders.length)) : "—"}.</p>
        {curve.length > 0 ? (
          <LineChart step reveal label="Chiffre d'affaires cumulé, commande par commande" height={240}
            points={curve.map((c) => ({ x: c.t, y: c.total, tip: euros(c.total), sub: `${dayMonthHour(c.t)} : +${euros(c.amount)}, ${c.name}` }))}
            xDomain={[start, now]} yMax={revMax} xTicks={dateTicks(start, now)} yTicks={ticks(revMax, eurosCompact)} />
        ) : <p className="empty">Aucune commande payée sur cette période. Le chiffre d&apos;affaires apparaîtra ici à la première vente.</p>}
      </section>

      <section className="pilot" aria-label="Les six indicateurs du pilote">
        <div><strong>{pct(withAudience.reduce((a, c) => a + c.members, 0), sum(withAudience, (c) => c.audience_size!))}</strong>
          <span>des salariés invités se sont inscrits{newMembers !== null ? `, ${newMembers} sur la période` : ""}</span></div>
        <div><strong>{pct(clicks, sent)}</strong><span>des SMS ouvrent la vente</span></div>
        <div><strong>{pct(buyers, clicks)}</strong><span>des visiteurs achètent</span></div>
        <div><strong>{pct(sold, stock)}</strong><span>des places proposées vendues</span></div>
        <div><strong>{medSell !== null ? duration(medSell) : "—"}</strong><span>pour écouler une vente complète, en médiane</span></div>
        <div><strong>{pct(sum(campaigns, (c) => c.unsubscribed_48h), sum(campaigns, (c) => c.sent))}</strong><span>de désinscription dans les 48 h d&apos;un envoi</span></div>
      </section>

      {findings.length > 0 && (
        <section className="findings">
          <h2>Ce que disent les chiffres</h2>
          <ul>{findings.map((f) => <li key={f.text}><strong>{f.figure}</strong><p>{f.text}</p></li>)}</ul>
        </section>
      )}

      <div className="dash-pair">
        <section>
          <h2>Du SMS à l&apos;achat</h2>
          <ul className="funnel">
            {funnel.map((f, i) => (
              <li key={f.label}>
                <div className="funnel-row"><span>{f.label}</span><strong>{f.n.toLocaleString("fr-FR")}</strong></div>
                <div className="bar" style={{ width: `${Math.max(1.5, (f.n / (sent || 1)) * 100)}%` }} title={`${f.label} : ${f.n}`} />
                {i > 0 && <p className="muted small">{pct(f.n, funnel[i - 1].n)} de l&apos;étape précédente</p>}
              </li>
            ))}
          </ul>
          <p className="muted small">Ces acheteurs ont pris {sold.toLocaleString("fr-FR")} places. Coût d&apos;envoi estimé à 0,045 € le SMS.</p>
        </section>
        <section>
          <h2>Vitesse d&apos;écoulement</h2>
          <p className="muted small chart-lead">Part des places vendues dans les 12 heures qui suivent l&apos;alerte{h50 !== null ? `. La moitié part en ${duration(h50)}.` : "."}</p>
          {delays.length ? (
            <LineChart label="Part cumulée des places vendues selon le temps écoulé depuis l'alerte" height={200}
              points={speed.map((s) => ({ x: s.h, y: s.share, tip: `${Math.round(s.share * 100)} % des places`, sub: `${duration(s.h || 0.01).replace("1 min", "dès l'envoi")} après l'alerte` }))}
              xDomain={[0, 12]} yMax={1} reference={{ y: 0.8, label: "80 %" }}
              xTicks={[0, 3, 6, 9, 12].map((h) => ({ v: h, label: h ? `${h} h` : "Envoi" }))} yTicks={[0.25, 0.5, 1].map((v) => ({ v, label: `${v * 100} %` }))} />
          ) : <p className="empty">La courbe se dessinera après les premières ventes alertées par SMS.</p>}
        </section>
      </div>

      <div className="dash-pair">
        <section>
          <h2>Quand envoyer les alertes</h2>
          <p className="muted small chart-lead">Acheteurs pour 100 SMS, selon le jour et l&apos;heure de l&apos;envoi{best ? `. Meilleur créneau : ${DAY_SHORT[best.day].toLowerCase()} ${BANDS[best.band].label.toLowerCase()}.` : "."}</p>
          <div className="heat" role="table" aria-label="Acheteurs pour 100 SMS par jour et créneau d'envoi">
            <div role="row" className="heat-row"><span role="columnheader" />{DAY_SHORT.slice(1).map((d) => <span key={d} role="columnheader" className="heat-day">{d}</span>)}</div>
            {BANDS.map((b, bi) => (
              <div role="row" className="heat-row" key={b.label}>
                <span role="rowheader" className="heat-band">{b.label}</span>
                {[1, 2, 3, 4, 5, 6].map((d) => {
                  const c = grid.find((g) => g.day === d && g.band === bi);
                  const thin = !!c && c.sent < floor;
                  const level = c && !thin ? Math.min(4, Math.floor((c.rate / gridMax) * 4.999)) : -1;
                  return <span role="cell" key={d} className={`heat-cell l${level}${thin ? " thin" : ""}`} title={c ? `${c.sent} SMS, ${c.buyers} acheteurs${thin ? " : trop peu d'envois pour conclure" : ""}` : "Aucun envoi"}>
                    {c ? (c.rate * 100).toLocaleString("fr-FR", { maximumFractionDigits: 1 }) : ""}
                  </span>;
                })}
              </div>
            ))}
          </div>
          <p className="muted small">Plus la case est foncée, plus l&apos;envoi a converti. Les chiffres en gris reposent sur trop peu d&apos;envois pour conclure. Pas d&apos;alerte le dimanche : la loi l&apos;interdit.</p>
        </section>
        <section>
          <h2>Par sport</h2>
          <ul className="bars">
            {sports.map((s) => (
              <li key={s.sport}>
                <div className="bars-label"><span>{s.label}</span><span className="muted small">{s.sales} vente{s.sales > 1 ? "s" : ""}, écoulée{s.sales > 1 ? "s" : ""} à {pct(s.sold, s.stock)}</span></div>
                <div className="bars-track"><div className="bar" style={{ width: `${(s.revenue / sportMax) * 100}%` }} /><strong>{euros(s.revenue)}</strong></div>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section>
        <h2>Par CE et canal</h2>
        <div className="table-wrap"><table>
          <thead><tr><th>Canal</th><th className="num">Inscrits</th>{since && <th className="num">Nouveaux</th>}<th className="num">Taux d&apos;inscription</th><th className="num">Clic SMS</th><th className="num">Acheteurs</th><th>Chiffre d&apos;affaires</th><th className="num">Par inscrit</th></tr></thead>
          <tbody>{rows.map((c) => (
            <tr key={c.id}>
              <td><Link href={`/admin/canaux/${c.id}`}>{c.name}</Link></td>
              <td className="num">{c.members}</td>{since && <td className="num">{c.joined}</td>}
              <td className="num">{c.audience ? pct(c.members, c.audience) : "—"}</td>
              <td className="num">{c.clickRate !== null ? pct(c.clickRate, 1) : "—"}</td>
              <td className="num">{c.buyers}</td>
              <td className="cell-bar"><div className="bar" style={{ width: `${(c.revenue / topRevenue) * 100}%` }} /><span>{euros(c.revenue)}</span></td>
              <td className="num">{c.members ? euros(Math.round(c.revenue / c.members)) : "—"}</td>
            </tr>
          ))}</tbody>
        </table></div>
      </section>

      <section>
        <h2>Par vente</h2>
        <div className="table-wrap"><table>
          <thead><tr><th>Vente</th><th>Statut</th><th className="num">SMS</th><th className="num">Clic</th><th className="num">Conversion</th><th className="num">Écoulement</th><th className="num">Délai</th><th className="num">CA</th></tr></thead>
          <tbody>{sales.map((o) => (
            <tr key={o.id}><td><Link href={`/admin/ventes/${o.id}`}>{o.event_name}</Link><div className="muted small">{o.category}</div></td><td>{STATUS_LABEL[o.status]}</td>
              <td className="num">{o.sms_sent}</td><td className="num">{pct(o.sms_clicks, o.sms_sent)}</td><td className="num">{pct(o.buyers_from_sms, o.sms_clicks)}</td>
              <td className="num">{pct(o.seats_sold, o.stock_initial)}</td><td className="num">{sellTime(o as unknown as OfferStat)}</td><td className="num">{euros(o.revenue_cents)}</td></tr>
          ))}</tbody>
        </table></div>
      </section>
    </div>
  );
}
