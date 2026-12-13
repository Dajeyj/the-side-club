import { requireOperator } from "@/lib/session";
import Link from "next/link";
import { LineChart } from "@/components/LineChart";
import { CountUp } from "@/components/CountUp";
import { InView } from "@/components/InView";
import { SortTable } from "@/components/SortTable";
import { SPORT_LABELS } from "@/components/SportArt";
import { loadDashboard } from "@/lib/dashboard-data";
import { daysAgo, euros, hourOnly } from "@/lib/format";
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
/** Écart relatif : « +38 % », « −12 % » ; rien si la période précédente est vide. */
const vsPct = (a: number, b: number) => b ? `${a >= b ? "+" : "−"}${Math.abs(Math.round((a / b - 1) * 100))} %` : null;
/** Écart de taux en points : « +2,1 pts ». */
const vsPts = (a: number | null, b: number | null) => a === null || b === null ? null
  : `${a >= b ? "+" : "−"}${Math.abs((a - b) * 100).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} pt${Math.abs(a - b) * 100 >= 2 ? "s" : ""}`;
const rate = (a: number, b: number) => (b ? a / b : null);

/** Tableau de bord du pilote : la valeur récupérée d'abord, puis ce qui l'explique et ce qu'il faut en faire. */
export default async function Dashboard({ searchParams }: PageProps<"/admin">) {
  await requireOperator(); // avant toute lecture : la mise en page seule ne bloque pas les données déjà en cours d'envoi
  const raw = String((await searchParams).p ?? "tout");
  const period: Period = raw in PERIODS ? (raw as Period) : "tout";
  const since = period === "tout" ? null : daysAgo(Number(period));
  // La période précédente, de même durée, pour comparer.
  const [{ sales, orders, channels, smsByChannel, campaigns, members }, prev] = await Promise.all([
    loadDashboard(since),
    since ? loadDashboard(daysAgo(2 * Number(period)), undefined, since) : null,
  ]);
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
  const p = prev && {
    revenue: sum(prev.orders, (o) => o.amount_cents),
    click: rate(sum(prev.sales, (s) => s.sms_clicks), sum(prev.sales, (s) => s.sms_sent)),
    conv: rate(sum(prev.sales, (s) => s.buyers_from_sms), sum(prev.sales, (s) => s.sms_clicks)),
    sell: rate(sum(prev.sales, (s) => s.seats_sold), sum(prev.sales, (s) => s.stock_initial)),
  };
  const prevLabel = since ? `les ${PERIODS[period].toLowerCase()} précédents` : "";
  const delta = (d: string | null) => d && <em className="delta">{d}</em>;

  // En ce moment : les ventes ouvertes
  const live = sales.filter((s) => s.status === "published" && +new Date(s.ends_at) > now).sort((a, b) => a.ends_at.localeCompare(b.ends_at));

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
        <div>
          <h1>Tableau de bord</h1>
          <p className="muted small" style={{ margin: "6px 0 0" }}>Données à {hourOnly(new Date(now))}</p>
        </div>
        <nav className="chips" aria-label="Période">
          {(Object.keys(PERIODS) as Period[]).map((k) => (
            <Link key={k} href={k === "tout" ? "/admin" : `/admin?p=${k}`} className="chip" aria-current={k === period ? "page" : undefined}><span>{PERIODS[k]}</span></Link>
          ))}
        </nav>
      </div>

      <section className="value">
        <p className="value-label">Chiffre d&apos;affaires récupéré {since ? `sur les ${PERIODS[period].toLowerCase()} écoulés` : "depuis le lancement"}</p>
        <CountUp cents={revenue} className="value-figure" />
        <p className="value-sub">{seats.toLocaleString("fr-FR")} places vendues qui seraient restées vides, sur {sales.length} ventes. Panier moyen {orders.length ? euros(Math.round(revenue / orders.length)) : "—"}.
          {p && vsPct(revenue, p.revenue) && <> <span className="value-vs">{vsPct(revenue, p.revenue)} par rapport aux {prevLabel.replace("les ", "")}.</span></>}</p>
        {curve.length > 0 ? (
          <LineChart step reveal label="Chiffre d'affaires cumulé, commande par commande" height={240}
            points={curve.map((c) => ({ x: c.t, y: c.total, tip: euros(c.total), sub: `${dayMonthHour(c.t)} : +${euros(c.amount)}, ${c.name}` }))}
            xDomain={[start, now]} yMax={revMax} xTicks={dateTicks(start, now)} yTicks={ticks(revMax, eurosCompact)} />
        ) : <p className="empty">Aucune commande payée sur cette période. Le chiffre d&apos;affaires apparaîtra ici à la première vente.</p>}
      </section>

      <section className="pilot rise" aria-label="Les six indicateurs du pilote">
        <div style={{ "--i": 0 } as React.CSSProperties}><strong>{pct(withAudience.reduce((a, c) => a + c.members, 0), sum(withAudience, (c) => c.audience_size!))}</strong>
          <span>des salariés invités se sont inscrits{newMembers !== null ? `, ${newMembers} sur la période` : ""}</span></div>
        <div style={{ "--i": 1 } as React.CSSProperties}><strong>{pct(clicks, sent)}</strong><span>des SMS ouvrent la vente</span>{p && delta(vsPts(rate(clicks, sent), p.click))}</div>
        <div style={{ "--i": 2 } as React.CSSProperties}><strong>{pct(buyers, clicks)}</strong><span>des visiteurs achètent</span>{p && delta(vsPts(rate(buyers, clicks), p.conv))}</div>
        <div style={{ "--i": 3 } as React.CSSProperties}><strong>{pct(sold, stock)}</strong><span>des places proposées vendues</span>{p && delta(vsPts(rate(sold, stock), p.sell))}</div>
        <div style={{ "--i": 4 } as React.CSSProperties}><strong>{medSell !== null ? duration(medSell) : "—"}</strong><span>pour écouler une vente complète, en médiane</span></div>
        <div style={{ "--i": 5 } as React.CSSProperties}><strong>{pct(sum(campaigns, (c) => c.unsubscribed_48h), sum(campaigns, (c) => c.sent))}</strong><span>de désinscription dans les 48 h d&apos;un envoi</span></div>
        {p && <p className="pilot-note muted small">Écarts en points par rapport aux {prevLabel.replace("les ", "")}.</p>}
      </section>

      {live.length > 0 && (
        <section>
          <h2>En ce moment</h2>
          <ul className="live-list">
            {live.map((s) => {
              const left = s.stock_initial - s.seats_sold;
              return (
                <li key={s.id}>
                  <Link href={`/admin/ventes/${s.id}`}><strong>{s.event_name}</strong><span className="muted"> {s.category}</span></Link>
                  <span className="live-meter" aria-label={`${s.seats_sold} places vendues sur ${s.stock_initial}`}><span style={{ width: `${(s.seats_sold / s.stock_initial) * 100}%` }} /></span>
                  <span className="num">{left > 0 ? `${left} place${left > 1 ? "s" : ""} sur ${s.stock_initial}` : "Complet"}</span>
                  <span className="num muted">fin dans {duration((+new Date(s.ends_at) - now) / 36e5)}</span>
                  <span className="num">{euros(s.revenue_cents)}</span>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {findings.length > 0 && (
        <section className="findings">
          <h2>Ce que disent les chiffres</h2>
          <ul>{findings.map((f) => <li key={f.text}><strong>{f.figure}</strong><p>{f.text}</p></li>)}</ul>
        </section>
      )}

      <div className="dash-pair">
        <section>
          <h2>Du SMS à l&apos;achat</h2>
          <InView className="grow">
          <ul className="funnel">
            {funnel.map((f, i) => (
              <li key={f.label}>
                <div className="funnel-row"><span>{f.label}</span><strong>{f.n.toLocaleString("fr-FR")}</strong></div>
                <div className="bar" style={{ width: `${Math.max(1.5, (f.n / (sent || 1)) * 100)}%`, "--i": i } as React.CSSProperties} title={`${f.label} : ${f.n}`} />
                {i > 0 && <p className="muted small">{pct(f.n, funnel[i - 1].n)} de l&apos;étape précédente</p>}
              </li>
            ))}
          </ul>
          </InView>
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
          <InView className="grow">
          <div className="heat" role="table" aria-label="Acheteurs pour 100 SMS par jour et créneau d'envoi">
            <div role="row" className="heat-row"><span role="columnheader" />{DAY_SHORT.slice(1).map((d) => <span key={d} role="columnheader" className="heat-day">{d}</span>)}</div>
            {BANDS.map((b, bi) => (
              <div role="row" className="heat-row" key={b.label}>
                <span role="rowheader" className="heat-band">{b.label}</span>
                {[1, 2, 3, 4, 5, 6].map((d) => {
                  const c = grid.find((g) => g.day === d && g.band === bi);
                  const thin = !!c && c.sent < floor;
                  const level = c && !thin ? Math.min(4, Math.floor((c.rate / gridMax) * 4.999)) : -1;
                  return <span role="cell" key={d} style={{ "--i": bi * 6 + d } as React.CSSProperties} className={`heat-cell l${level}${thin ? " thin" : ""}`} title={c ? `${c.sent} SMS, ${c.buyers} acheteurs${thin ? " : trop peu d'envois pour conclure" : ""}` : "Aucun envoi"}>
                    {c ? (c.rate * 100).toLocaleString("fr-FR", { maximumFractionDigits: 1 }) : ""}
                  </span>;
                })}
              </div>
            ))}
          </div>
          </InView>
          <p className="muted small">Plus la case est foncée, plus l&apos;envoi a converti. Les chiffres en gris reposent sur trop peu d&apos;envois pour conclure. Pas d&apos;alerte le dimanche : la loi l&apos;interdit.</p>
        </section>
        <section>
          <h2>Par sport</h2>
          <InView className="grow">
          <ul className="bars">
            {sports.map((s, i) => (
              <li key={s.sport}>
                <div className="bars-label"><span>{s.label}</span><span className="muted small">{s.sales} vente{s.sales > 1 ? "s" : ""}, écoulée{s.sales > 1 ? "s" : ""} à {pct(s.sold, s.stock)}</span></div>
                <div className="bars-track"><div className="bar" style={{ width: `${(s.revenue / sportMax) * 100}%`, "--i": i } as React.CSSProperties} /><strong>{euros(s.revenue)}</strong></div>
              </li>
            ))}
          </ul>
          </InView>
        </section>
      </div>

      <section>
        <h2>Par CE et canal</h2>
        <InView className="grow">
        <SortTable label="Chiffre d'affaires et engagement par canal" initial={since ? 6 : 5}
          columns={[{ label: "Canal" }, { label: "Inscrits", num: true }, ...(since ? [{ label: "Nouveaux", num: true }] : []), { label: "Taux d'inscription", num: true },
            { label: "Clic SMS", num: true }, { label: "Acheteurs", num: true }, { label: "Chiffre d'affaires", className: "cell-bar-col" }, { label: "Par inscrit", num: true }]}
          rows={rows.map((c, i) => ({
            key: c.id,
            cells: [<Link key="n" href={`/admin/canaux/${c.id}`}>{c.name}</Link>, c.members, ...(since ? [c.joined] : []),
              c.audience ? pct(c.members, c.audience) : "—", c.clickRate !== null ? pct(c.clickRate, 1) : "—", c.buyers,
              <span key="b" className="cell-bar"><span className="bar" style={{ width: `${(c.revenue / topRevenue) * 100}%`, "--i": i } as React.CSSProperties} /><span>{euros(c.revenue)}</span></span>,
              c.members ? euros(Math.round(c.revenue / c.members)) : "—"],
            sort: [c.name, c.members, ...(since ? [c.joined] : []), c.audience ? c.members / c.audience : null, c.clickRate, c.buyers, c.revenue, c.members ? c.revenue / c.members : null],
          }))} />
        </InView>
      </section>

      <section>
        <h2>Par vente</h2>
        <SortTable label="Résultats par vente" initial={7}
          columns={[{ label: "Vente" }, { label: "Statut" }, { label: "SMS", num: true }, { label: "Clic", num: true }, { label: "Conversion", num: true },
            { label: "Écoulement", num: true }, { label: "Délai", num: true }, { label: "CA", num: true }]}
          rows={sales.map((o) => {
            const sellH = o.first_sms_at && o.last_sale_at && o.seats_sold >= o.stock_initial ? (+new Date(o.last_sale_at) - +new Date(o.first_sms_at)) / 36e5 : null;
            return {
              key: o.id,
              cells: [<span key="v"><Link href={`/admin/ventes/${o.id}`}>{o.event_name}</Link><span className="muted small cell-sub">{o.category}</span></span>,
                STATUS_LABEL[o.status], o.sms_sent, pct(o.sms_clicks, o.sms_sent), pct(o.buyers_from_sms, o.sms_clicks),
                pct(o.seats_sold, o.stock_initial), sellTime(o as unknown as OfferStat), euros(o.revenue_cents)],
              sort: [o.event_name, STATUS_LABEL[o.status], o.sms_sent, rate(o.sms_clicks, o.sms_sent), rate(o.buyers_from_sms, o.sms_clicks),
                rate(o.seats_sold, o.stock_initial), sellH, o.revenue_cents],
            };
          })} />
      </section>
    </div>
  );
}
