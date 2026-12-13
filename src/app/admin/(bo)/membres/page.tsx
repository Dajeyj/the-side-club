import Link from "next/link";
import { requireOperator } from "@/lib/session";
import { db, must } from "@/lib/db";
import { loadCrm } from "@/lib/crm-data";
import { applyFilters, crmStats, parseFilters, toQuery, type CrmFilters } from "@/lib/crm";
import { SortTable } from "@/components/SortTable";
import { ActionForm } from "@/components/ActionForm";
import { InView } from "@/components/InView";
import { SPORT_LABELS } from "@/components/SportArt";
import { saveSegment, deleteSegment } from "@/app/actions/crm";
import { dateShort, euros } from "@/lib/format";
import { nowMs } from "@/lib/chart";
import { pct } from "@/lib/stats";

/** F18 : l'écran CRM. Statistiques en haut, filtres à gauche, membres au centre ; tout se recalcule selon les filtres. */
export default async function Crm({ searchParams }: PageProps<"/admin/membres">) {
  const op = await requireOperator();
  const q = await searchParams;
  const [{ rows, channels }, segments, cities, events] = await Promise.all([
    loadCrm(),
    db.from("segments").select("id, name, filters").order("name").then(must),
    db.from("cities").select("id, label").order("label").then(must),
    db.from("events").select("id, name, starts_at").eq("is_demo", false).order("starts_at", { ascending: false }).limit(60).then(must),
  ]);
  const segment = typeof q.segment === "string" ? segments.find((s) => s.id === q.segment) : undefined;
  const f: CrmFilters = segment ? parseFilters(segment.filters as Record<string, string>) : parseFilters(q);
  const now = nowMs();
  const shown = applyFilters(rows, f, now);
  const s = crmStats(shown, now);
  const query = toQuery(f);
  const nominative = op.role === "club";
  const sportMax = Math.max(1, ...s.bySport.map(([, n]) => n)), chanMax = Math.max(1, ...s.byChannel.map(([, n]) => n));
  const sel = (name: keyof CrmFilters, label: string, options: [string, string][]) => (
    <label className="field"><span>{label}</span>
      <select name={name} defaultValue={f[name] !== undefined ? String(f[name]) : ""}>
        <option value="">Tous</option>{options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </label>
  );

  return (
    <div className="dash">
      <div className="dash-head">
        <div>
          <h1>Membres</h1>
          <p className="muted small" style={{ margin: "6px 0 0" }}>{segment ? `Segment « ${segment.name} » : ` : ""}{shown.length.toLocaleString("fr-FR")} membre{shown.length > 1 ? "s" : ""} sur {rows.length.toLocaleString("fr-FR")}</p>
        </div>
        <a className="btn btn-ghost" href={`/admin/membres/export${query ? `?${query}` : ""}`}>Exporter les chiffres</a>
      </div>

      <section className="pilot rise" aria-label="Statistiques de la sélection" style={{ marginTop: 40 }}>
        <div style={{ "--i": 0 } as React.CSSProperties}><strong>{s.active.toLocaleString("fr-FR")}</strong><span>membres actifs, {s.recent} nouveaux sur 30 jours</span></div>
        <div style={{ "--i": 1 } as React.CSSProperties}><strong>{s.partnerShare !== null ? pct(s.partnerShare, 1) : "—"}</strong><span>acceptent les offres partenaires</span></div>
        <div style={{ "--i": 2 } as React.CSSProperties}><strong>{s.buyers.toLocaleString("fr-FR")}</strong><span>acheteurs, soit {s.buyRate !== null ? pct(s.buyRate, 1) : "—"}</span></div>
        <div style={{ "--i": 3 } as React.CSSProperties}><strong>{s.revenuePerBuyer !== null ? euros(Math.round(s.revenuePerBuyer)) : "—"}</strong><span>de chiffre d&apos;affaires par acheteur</span></div>
        <div style={{ "--i": 4 } as React.CSSProperties}><strong>{s.clickRate !== null ? pct(s.clickRate, 1) : "—"}</strong><span>ont déjà ouvert une alerte</span></div>
        <div style={{ "--i": 5 } as React.CSSProperties}><strong>{s.unsubRate !== null ? pct(s.unsubRate, 1) : "—"}</strong><span>désinscrits</span></div>
      </section>

      <div className="crm">
        <aside className="crm-filters">
          <form method="get">
            {sel("canal", "Canal", channels.map((c) => [c.id, c.name]))}
            {sel("sport", "Sport", Object.entries(SPORT_LABELS))}
            {sel("ville", "Ville", cities.map((c) => [c.id, c.label]))}
            {sel("evenement", "Événement suivi", events.map((e) => [e.id, `${e.name}, ${dateShort(e.starts_at)}`]))}
            {sel("statut", "Statut", [["actif", "Actif"], ["desinscrit", "Désinscrit"], ["inactif", "Inactif"]])}
            <label className="field"><span>Inactif depuis (mois, si « Inactif »)</span><input type="number" name="mois" min={1} max={36} defaultValue={f.mois ?? 6} /></label>
            {sel("consent", "Consentements", [["alertes", "Alertes seules"], ["partenaires", "Alertes et offres partenaires"]])}
            {sel("achats", "Achats", [["0", "Jamais acheté"], ["1", "1 achat"], ["2+", "2 achats et plus"]])}
            {sel("reactivite", "Réactivité", [["clic", "A ouvert une alerte ces 30 jours"], ["sansclic", "Aucune alerte ouverte ces 30 jours"]])}
            <div className="row" style={{ alignItems: "stretch" }}>
              <label className="field" style={{ flex: 1 }}><span>Inscrit du</span><input type="date" name="du" defaultValue={f.du} /></label>
              <label className="field" style={{ flex: 1 }}><span>au</span><input type="date" name="au" defaultValue={f.au} /></label>
            </div>
            <div className="row"><button className="btn">Filtrer</button>{query && <Link href="/admin/membres" className="linkish">Effacer</Link>}</div>
          </form>

          <h3 style={{ marginTop: 40 }}>Segments</h3>
          {segments.length ? <ul className="segment-list">{segments.map((g) => (
            <li key={g.id}><Link href={`/admin/membres?segment=${g.id}`} aria-current={segment?.id === g.id ? "page" : undefined}>{g.name}</Link>
              <form action={deleteSegment}><input type="hidden" name="id" value={g.id} /><button className="linkish" aria-label={`Supprimer le segment ${g.name}`}>Retirer</button></form></li>
          ))}</ul> : <p className="muted small">Enregistrez un filtre pour le réutiliser au moment de cibler une alerte.</p>}
          {query && !segment && (
            <ActionForm action={saveSegment} submit="Enregistrer comme segment">
              <input type="hidden" name="query" value={query} />
              <label className="field"><span>Nom du segment</span><input type="text" name="name" required placeholder="ex. Rugby, acheteurs" /></label>
            </ActionForm>
          )}
        </aside>

        <div className="crm-main">
          <InView className="grow crm-split">
            <div>
              <h3>Par sport</h3>
              <ul className="bars">{s.bySport.slice(0, 6).map(([k, n], i) => (
                <li key={k}><div className="bars-label"><span>{SPORT_LABELS[k] ?? k}</span></div>
                  <div className="bars-track"><div className="bar" style={{ width: `${(n / sportMax) * 100}%`, "--i": i } as React.CSSProperties} /><strong>{n}</strong></div></li>
              ))}</ul>
            </div>
            <div>
              <h3>Par canal</h3>
              <ul className="bars">{s.byChannel.slice(0, 6).map(([k, n], i) => (
                <li key={k}><div className="bars-label"><span>{k}</span></div>
                  <div className="bars-track"><div className="bar" style={{ width: `${(n / chanMax) * 100}%`, "--i": i } as React.CSSProperties} /><strong>{n}</strong></div></li>
              ))}</ul>
            </div>
          </InView>

          {!nominative ? (
            <p className="empty" style={{ marginTop: 40 }}>La liste nominative des membres est réservée à l&apos;équipe du club. Les chiffres ci-dessus, les segments et l&apos;export restent disponibles.</p>
          ) : shown.length === 0 ? (
            <p className="empty" style={{ marginTop: 40 }}>Aucun membre ne correspond à ces filtres. Élargissez la sélection ou effacez les filtres.</p>
          ) : (
            <div style={{ marginTop: 40 }}>
              <SortTable label="Membres" initial={3}
                columns={[{ label: "Membre" }, { label: "Canal" }, { label: "Sports" }, { label: "Inscription", num: true }, { label: "Achats", num: true },
                  { label: "Montant", num: true }, { label: "Dernier clic", num: true }, { label: "Consentements" }]}
                rows={[...shown].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 200).map((m) => ({
                  key: m.id,
                  cells: [<Link key="n" href={`/admin/membres/${m.id}`}>{m.first_name} {m.last_name}</Link>, m.channel,
                    m.sports.map((x) => SPORT_LABELS[x] ?? x).join(", ") || "—", dateShort(m.created_at), m.purchases, m.amount ? euros(m.amount) : "—",
                    m.lastClick ? dateShort(m.lastClick) : "—",
                    m.status !== "active" ? "Désinscrit" : m.partner ? "Alertes et partenaires" : "Alertes"],
                  sort: [`${m.last_name} ${m.first_name}`, m.channel, m.sports.length, m.created_at, m.purchases, m.amount, m.lastClick, m.status !== "active" ? 0 : m.partner ? 2 : 1],
                }))} />
              {shown.length > 200 && <p className="muted small">Les 200 membres inscrits le plus récemment sont affichés ; affinez les filtres pour voir les autres.</p>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
