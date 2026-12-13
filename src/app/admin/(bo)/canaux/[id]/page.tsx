import { requireOperator } from "@/lib/session";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LineChart } from "@/components/LineChart";
import { SPORT_LABELS } from "@/components/SportArt";
import { loadDashboard } from "@/lib/dashboard-data";
import { daysAgo, euros } from "@/lib/format";
import { cumulative, type Insight } from "@/lib/insights";
import { dateTicks, dayMonth, dayMonthHour, eurosCompact, niceMax, nowMs, ticks } from "@/lib/chart";
import { pct } from "@/lib/stats";

const TYPES: Record<string, string> = { ce: "Comité d'entreprise", entreprise: "Entreprise", clients: "Clients de l'agence" };
const sum = <T,>(xs: T[], f: (x: T) => number) => xs.reduce((a, x) => a + f(x), 0);

/** Un CE ou canal : ce qu'il rapporte, comment ses salariés s'inscrivent et achètent, comparé au reste du club. */
export default async function ChannelDashboard({ params }: PageProps<"/admin/canaux/[id]">) {
  await requireOperator(); // avant toute lecture : la mise en page seule ne bloque pas les données déjà en cours d'envoi
  const { id } = await params;
  const { sales, orders: allOrders, channels, smsByChannel, members: allMembers } = await loadDashboard(null);
  const c = channels.find((x) => x.id === id);
  if (!c) notFound();
  const now = nowMs(), base = process.env.APP_URL ?? "http://localhost:3000";

  const orders = allOrders.filter((o) => o.channel_id === id);
  const members = allMembers.filter((m) => m.channel_id === id);
  const active = members.filter((m) => m.status === "active").length;
  const revenue = sum(orders, (o) => o.amount_cents), seats = sum(orders, (o) => o.quantity);
  const buyers = new Set(orders.map((o) => o.member_id)).size;
  const clubActive = allMembers.filter((m) => m.status === "active").length;
  const clubRevenue = sum(allOrders, (o) => o.amount_cents);
  const sms = smsByChannel.find((s) => s.channel_id === id);
  const clubSms = { reached: sum(smsByChannel, (s) => s.reached), clickers: sum(smsByChannel, (s) => s.clickers) };
  const recent = members.filter((m) => m.created_at >= daysAgo(30)).length;

  // Courbes
  const names = new Map(sales.map((s) => [s.id, s.event_name]));
  const curve = cumulative(orders, names);
  const joins = [...members].sort((a, b) => a.created_at.localeCompare(b.created_at)).map((m, i) => ({ t: +new Date(m.created_at), n: i + 1 }));
  const start = Math.min(joins[0]?.t ?? now, curve[0]?.t ?? now) - 864e5;
  const revMax = niceMax(revenue * 1.05), memMax = niceMax(members.length * 1.05);

  // Centres d'intérêt et achats par vente
  const interests = Object.keys(SPORT_LABELS).map((k) => ({ k, label: SPORT_LABELS[k], n: members.filter((m) => m.sports.includes(k)).length }))
    .filter((s) => s.n).sort((a, b) => b.n - a.n);
  const bySale = sales.map((s) => {
    const own = orders.filter((o) => o.offer_id === s.id);
    return { ...s, seats: sum(own, (o) => o.quantity), amount: sum(own, (o) => o.amount_cents) };
  }).filter((s) => s.seats).sort((a, b) => b.amount - a.amount);

  // Constats propres à ce canal
  const found: Insight[] = [];
  const peers = channels.filter((x) => x.audience_size && x.members).map((x) => ({ id: x.id, rate: x.members / x.audience_size! })).sort((a, b) => b.rate - a.rate);
  const rank = peers.findIndex((p) => p.id === id);
  if (c.audience_size && rank >= 0 && peers.length > 1) {
    found.push({ figure: pct(c.members, c.audience_size), text: `des ${c.audience_size.toLocaleString("fr-FR")} salariés invités ont rejoint le club : ${rank === 0 ? "le meilleur taux" : `${rank + 1}e sur ${peers.length}`} parmi les canaux qui ont déclaré leur effectif.` });
  }
  if (active && clubActive && clubRevenue) {
    const mine = revenue / active, club = clubRevenue / clubActive;
    found.push({ figure: euros(Math.round(mine)), text: `de chiffre d'affaires par inscrit, contre ${euros(Math.round(club))} pour l'ensemble du club${mine > club * 1.15 ? " : un canal plus rentable que la moyenne." : mine < club * 0.85 ? " : il y a de la marge pour mieux cibler ses alertes." : "."}` });
  }
  if (joins.length >= 20) {
    const first = joins[0].t, early = joins.filter((j) => j.t - first <= 10 * 864e5).length;
    found.push({ figure: pct(early, joins.length), text: `des inscriptions sont arrivées dans les 10 jours suivant la diffusion du lien. ${early / joins.length > 0.5 ? "Une nouvelle diffusion par le CE relancerait les adhésions." : "Les adhésions continuent d'arriver d'elles-mêmes."}` });
  }
  if (bySale.length && revenue) {
    const sportRev = new Map<string, number>();
    for (const s of bySale) sportRev.set(s.sport, (sportRev.get(s.sport) ?? 0) + s.amount);
    const [topSport, topRev] = [...sportRev].sort((a, b) => b[1] - a[1])[0];
    found.push({ figure: pct(topRev, revenue), text: `de ses achats vont au ${SPORT_LABELS[topSport]?.toLowerCase() ?? topSport}. C'est le sport à mettre en avant dans la prochaine communication du CE.` });
  }

  return (
    <div className="dash">
      <p className="muted small"><Link href="/admin/canaux">Canaux</Link></p>
      <div className="dash-head">
        <h1>{c.name}</h1>
        <p className="muted" style={{ margin: 0 }}>{TYPES[c.type]}{c.audience_size ? `, ${c.audience_size.toLocaleString("fr-FR")} personnes invitées` : ""}</p>
      </div>

      <section className="value">
        <p className="value-label">Chiffre d&apos;affaires venu de ce canal</p>
        <p className="value-figure">{euros(revenue)}</p>
        <p className="value-sub">{seats} places achetées par {buyers} de ses {active} inscrits ({pct(buyers, active)}), soit {pct(revenue, clubRevenue)} du chiffre d&apos;affaires du club.</p>
        {curve.length > 0 ? (
          <LineChart step reveal label={`Chiffre d'affaires cumulé de ${c.name}`} height={200}
            points={curve.map((p) => ({ x: p.t, y: p.total, tip: euros(p.total), sub: `${dayMonthHour(p.t)} : +${euros(p.amount)}, ${p.name}` }))}
            xDomain={[start, now]} yMax={revMax} xTicks={dateTicks(start, now)} yTicks={ticks(revMax, eurosCompact)} />
        ) : <p className="empty">Aucun achat pour l&apos;instant. Les premières ventes de ce canal s&apos;afficheront ici.</p>}
      </section>

      <section className="pilot" aria-label="Indicateurs du canal">
        <div><strong>{active}</strong><span>inscrits actifs{c.audience_size ? `, ${pct(c.members, c.audience_size)} de l'effectif` : ""}</span></div>
        <div><strong>{recent}</strong><span>nouveaux inscrits sur 30 jours</span></div>
        <div><strong>{sms?.reached ? pct(sms.clickers, sms.reached) : "—"}</strong><span>ouvrent les alertes, contre {pct(clubSms.clickers, clubSms.reached)} pour le club</span></div>
        <div><strong>{pct(buyers, active)}</strong><span>des inscrits ont déjà acheté</span></div>
        <div><strong>{active ? euros(Math.round(revenue / active)) : "—"}</strong><span>par inscrit</span></div>
        <div><strong>{c.unsubscribed}</strong><span>désinscrits depuis le début</span></div>
      </section>

      {found.length > 0 && (
        <section className="findings">
          <h2>Ce que disent les chiffres</h2>
          <ul>{found.map((f) => <li key={f.text}><strong>{f.figure}</strong><p>{f.text}</p></li>)}</ul>
        </section>
      )}

      <div className="dash-pair">
        <section>
          <h2>Les inscriptions</h2>
          {joins.length ? (
            <LineChart label={`Inscrits cumulés de ${c.name}`} height={200}
              points={joins.map((j) => ({ x: j.t, y: j.n, tip: `${j.n} inscrits`, sub: dayMonth(j.t) }))}
              xDomain={[start, now]} yMax={memMax} xTicks={dateTicks(start, now, 4)} yTicks={ticks(memMax, (v) => Math.round(v).toLocaleString("fr-FR"))} />
          ) : <p className="empty">Personne ne s&apos;est encore inscrit. Le lien d&apos;invitation est en bas de page.</p>}
        </section>
        <section>
          <h2>Ce qui les intéresse</h2>
          <ul className="bars">
            {interests.map((s) => (
              <li key={s.k}>
                <div className="bars-label"><span>{s.label}</span></div>
                <div className="bars-track"><div className="bar" style={{ width: `${(s.n / (members.length || 1)) * 100}%` }} /><strong>{pct(s.n, members.length)}</strong></div>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {bySale.length > 0 && (
        <section>
          <h2>Ses achats par vente</h2>
          <div className="table-wrap"><table>
            <thead><tr><th>Vente</th><th className="num">Places</th><th className="num">Chiffre d&apos;affaires</th></tr></thead>
            <tbody>{bySale.map((s) => (
              <tr key={s.id}><td><Link href={`/admin/ventes/${s.id}`}>{s.event_name}</Link><div className="muted small">{s.category}</div></td>
                <td className="num">{s.seats}</td><td className="num">{euros(s.amount)}</td></tr>
            ))}</tbody>
          </table></div>
        </section>
      )}

      <section>
        <h2>Liens</h2>
        <p className="muted small">Lien d&apos;invitation, à diffuser aux salariés</p>
        <p><code style={{ wordBreak: "break-all" }}>{base}/rejoindre/{c.invite_code}</code></p>
        <p className="muted small">Vue relais, à envoyer au CE seulement : le nombre d&apos;inscrits, sans aucun nom</p>
        <p><code style={{ wordBreak: "break-all" }}>{base}/relais/{c.relay_token}</code></p>
      </section>
    </div>
  );
}
