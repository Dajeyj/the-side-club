import Link from "next/link";
import { requireOperator } from "@/lib/session";
import { db, must } from "@/lib/db";
import { all } from "@/lib/dashboard-data";
import { SortTable } from "@/components/SortTable";
import { InView } from "@/components/InView";
import { SPORT_LABELS } from "@/components/SportArt";
import { dateShort, euros } from "@/lib/format";
import { nowMs } from "@/lib/chart";
import { pct } from "@/lib/stats";

/**
 * F21 : la demande, pour acheter au plus juste (intérêt par événement, sport, ville, entreprise).
 * F22 : le signal entreprises (membres actifs et achats par entreprise). Toujours agrégé : aucun nom.
 */
export default async function Demand() {
  await requireOperator();
  const now = new Date(nowMs()).toISOString();
  type Ev = { id: string; name: string; sport: string; city: string; starts_at: string; offers: { stock_initial: number; status: string }[] };
  type M = { channel_id: string | null; sports: string[]; cities: string[]; event_ids: string[]; status: string };
  const [events, members, interests, orders, channels, cities] = await Promise.all([
    db.from("events").select("id, name, sport, city, starts_at, offers(stock_initial, status)").gt("starts_at", now).order("starts_at").then(must) as Promise<Ev[]>,
    all((f, t) => db.from("members").select("channel_id, sports, cities, event_ids, status").is("deleted_at", null).range(f, t)) as Promise<M[]>,
    all((f, t) => db.from("event_interests").select("event_id, members(channel_id)").range(f, t)) as Promise<{ event_id: string; members: { channel_id: string | null } }[]>,
    all((f, t) => db.from("orders").select("channel_id, member_id, quantity, amount_cents").eq("status", "paid").range(f, t)) as Promise<{ channel_id: string | null; member_id: string; quantity: number; amount_cents: number }[]>,
    db.from("channels").select("id, name, type, audience_size").order("name").then(must),
    db.from("cities").select("id, label").then(must),
  ]);
  const active = members.filter((m) => m.status === "active");
  const cityLabel = new Map(cities.map((c) => [c.id, c.label]));

  // Par événement à venir : qui l'attend (« me prévenir » + événement coché dans les préférences) face aux places proposées.
  const waiting = new Map<string, number>();
  for (const i of interests) waiting.set(i.event_id, (waiting.get(i.event_id) ?? 0) + 1);
  for (const m of active) for (const e of m.event_ids) waiting.set(e, (waiting.get(e) ?? 0) + 1);
  const evRows = events.map((e) => {
    const offered = e.offers.filter((o) => o.status !== "cancelled").reduce((a, o) => a + o.stock_initial, 0);
    const fans = active.filter((m) => m.sports.includes(e.sport) && m.cities.includes(e.city)).length;
    return { ...e, waiting: waiting.get(e.id) ?? 0, offered, fans };
  }).sort((a, b) => b.waiting - a.waiting || b.fans - a.fans);

  const tally = (keys: (m: M) => string[]) => {
    const t = new Map<string, number>();
    for (const m of active) for (const k of keys(m)) t.set(k, (t.get(k) ?? 0) + 1);
    return [...t].sort((a, b) => b[1] - a[1]);
  };
  const bySport = tally((m) => m.sports), byCity = tally((m) => m.cities);
  const sMax = Math.max(1, ...bySport.map(([, n]) => n)), cMax = Math.max(1, ...byCity.map(([, n]) => n));

  // F22 : par entreprise
  const coRows = channels.map((c) => {
    const own = orders.filter((o) => o.channel_id === c.id);
    return {
      ...c, active: active.filter((m) => m.channel_id === c.id).length,
      waiting: interests.filter((i) => i.members?.channel_id === c.id).length,
      buyers: new Set(own.map((o) => o.member_id)).size, seats: own.reduce((a, o) => a + o.quantity, 0), revenue: own.reduce((a, o) => a + o.amount_cents, 0),
    };
  });

  return (
    <div className="dash">
      <h1>Demande</h1>
      <p className="muted" style={{ maxWidth: "62ch" }}>Ce que les membres attendent, pour acheter les places au plus juste. Toutes les données sont agrégées : aucun nom n&apos;apparaît ici.</p>

      <section>
        <h2>Les rendez-vous attendus</h2>
        <p className="muted small chart-lead">Membres qui attendent l&apos;événement (« me prévenir » ou événement coché) et passionnés du sport dans la même ville, face aux places déjà proposées.</p>
        {evRows.length ? (
          <SortTable label="Demande par événement à venir" initial={2}
            columns={[{ label: "Événement" }, { label: "Date", num: true }, { label: "Attendent", num: true }, { label: "Passionnés dans la ville", num: true }, { label: "Places proposées", num: true }]}
            rows={evRows.map((e) => ({
              key: e.id,
              cells: [<span key="e"><Link href={`/admin/evenements/${e.id}`}>{e.name}</Link><span className="muted small cell-sub">{SPORT_LABELS[e.sport] ?? e.sport}, {cityLabel.get(e.city) ?? e.city}</span></span>,
                dateShort(e.starts_at), e.waiting, e.fans, e.offered || "Aucune"],
              sort: [e.name, e.starts_at, e.waiting, e.fans, e.offered],
            }))} />
        ) : <p className="empty">Aucun événement à venir. Créez-en un pour que les membres puissent le suivre.</p>}
      </section>

      <InView className="grow dash-pair">
        <section>
          <h2>Par sport</h2>
          <ul className="bars">{bySport.map(([k, n], i) => (
            <li key={k}><div className="bars-label"><span>{SPORT_LABELS[k] ?? k}</span><span className="muted small">{pct(n, active.length)} des membres actifs</span></div>
              <div className="bars-track"><div className="bar" style={{ width: `${(n / sMax) * 100}%`, "--i": i } as React.CSSProperties} /><strong>{n}</strong></div></li>
          ))}</ul>
        </section>
        <section>
          <h2>Par ville</h2>
          <ul className="bars">{byCity.map(([k, n], i) => (
            <li key={k}><div className="bars-label"><span>{cityLabel.get(k) ?? k}</span><span className="muted small">{pct(n, active.length)} des membres actifs</span></div>
              <div className="bars-track"><div className="bar" style={{ width: `${(n / cMax) * 100}%`, "--i": i } as React.CSSProperties} /><strong>{n}</strong></div></li>
          ))}</ul>
        </section>
      </InView>

      <section>
        <h2>Par entreprise</h2>
        <p className="muted small chart-lead">Les pistes pour des offres de groupe : où les membres sont nombreux, attendent des rendez-vous et achètent.</p>
        <SortTable label="Signal par entreprise" initial={5}
          columns={[{ label: "Entreprise ou canal" }, { label: "Membres actifs", num: true }, { label: "Taux d'inscription", num: true }, { label: "Rendez-vous attendus", num: true },
            { label: "Acheteurs", num: true }, { label: "Places achetées", num: true }, { label: "Chiffre d'affaires", num: true }]}
          rows={coRows.map((c) => ({
            key: c.id,
            cells: [<Link key="c" href={`/admin/canaux/${c.id}`}>{c.name}</Link>, c.active, c.audience_size ? pct(c.active, c.audience_size) : "—", c.waiting, c.buyers, c.seats, euros(c.revenue)],
            sort: [c.name, c.active, c.audience_size ? c.active / c.audience_size : null, c.waiting, c.buyers, c.seats, c.revenue],
          }))} />
      </section>
    </div>
  );
}
