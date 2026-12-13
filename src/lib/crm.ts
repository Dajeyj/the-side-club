// F18 : filtres et statistiques de l'écran CRM. Purs (aucun accès base) pour rester testables ; le chargement est dans crm-data.ts.

export type CrmMember = {
  id: string; first_name: string; last_name: string; channel_id: string | null; channel: string;
  sports: string[]; cities: string[]; events: string[]; created_at: string; status: "active" | "unsubscribed";
  partner: boolean; purchases: number; amount: number; sent: number; clicks: number; lastClick: string | null; lastActivity: string;
};

export type CrmFilters = {
  canal?: string; sport?: string; ville?: string; evenement?: string;
  statut?: "actif" | "desinscrit" | "inactif"; mois?: number;
  consent?: "alertes" | "partenaires"; achats?: "0" | "1" | "2+"; reactivite?: "clic" | "sansclic";
  du?: string; au?: string;
};

const KEYS = ["canal", "sport", "ville", "evenement", "statut", "mois", "consent", "achats", "reactivite", "du", "au"] as const;

/** Lit les filtres d'une URL (ou d'un segment enregistré) en ignorant les valeurs inconnues. */
export function parseFilters(q: Record<string, string | string[] | undefined>): CrmFilters {
  const v = (k: string) => { const x = q[k]; return (Array.isArray(x) ? x[0] : x)?.trim() || undefined; };
  const f: CrmFilters = {};
  for (const k of ["canal", "sport", "ville", "evenement"] as const) if (v(k)) f[k] = v(k);
  const statut = v("statut"); if (statut === "actif" || statut === "desinscrit" || statut === "inactif") f.statut = statut;
  const mois = Number(v("mois")); if (Number.isInteger(mois) && mois > 0 && mois <= 36) f.mois = mois;
  const consent = v("consent"); if (consent === "alertes" || consent === "partenaires") f.consent = consent;
  const achats = v("achats"); if (achats === "0" || achats === "1" || achats === "2+") f.achats = achats;
  const r = v("reactivite"); if (r === "clic" || r === "sansclic") f.reactivite = r;
  for (const k of ["du", "au"] as const) { const d = v(k); if (d && /^\d{4}-\d{2}-\d{2}$/.test(d)) f[k] = d; }
  return f;
}

export const toQuery = (f: CrmFilters) =>
  new URLSearchParams(KEYS.flatMap((k) => (f[k] !== undefined ? [[k, String(f[k])]] : []))).toString();

const DAY = 864e5;

export function applyFilters(rows: CrmMember[], f: CrmFilters, now = Date.now()) {
  return rows.filter((m) => {
    if (f.canal && m.channel_id !== f.canal) return false;
    if (f.sport && !m.sports.includes(f.sport)) return false;
    if (f.ville && !m.cities.includes(f.ville)) return false;
    if (f.evenement && !m.events.includes(f.evenement)) return false;
    if (f.statut === "actif" && m.status !== "active") return false;
    if (f.statut === "desinscrit" && m.status !== "unsubscribed") return false;
    if (f.statut === "inactif" && (m.status !== "active" || +new Date(m.lastActivity) > now - (f.mois ?? 6) * 30 * DAY)) return false;
    if (f.consent === "alertes" && (m.status !== "active" || m.partner)) return false;
    if (f.consent === "partenaires" && !m.partner) return false;
    if (f.achats === "0" && m.purchases !== 0) return false;
    if (f.achats === "1" && m.purchases !== 1) return false;
    if (f.achats === "2+" && m.purchases < 2) return false;
    const recent = !!m.lastClick && +new Date(m.lastClick) > now - 30 * DAY;
    if (f.reactivite === "clic" && !recent) return false;
    if (f.reactivite === "sansclic" && recent) return false;
    if (f.du && m.created_at.slice(0, 10) < f.du) return false;
    if (f.au && m.created_at.slice(0, 10) > f.au) return false;
    return true;
  });
}

const count = <T,>(xs: T[], f: (x: T) => boolean) => xs.reduce((a, x) => a + (f(x) ? 1 : 0), 0);

/** Le bandeau du CRM, recalculé sur les membres filtrés. Taux : null quand le dénominateur est vide. */
export function crmStats(rows: CrmMember[], now = Date.now()) {
  const active = count(rows, (m) => m.status === "active");
  const buyers = rows.filter((m) => m.purchases > 0);
  const sent = rows.reduce((a, m) => a + m.sent, 0), reached = count(rows, (m) => m.sent > 0);
  const tally = (keys: (m: CrmMember) => string[]) => {
    const t = new Map<string, number>();
    for (const m of rows) for (const k of keys(m)) t.set(k, (t.get(k) ?? 0) + 1);
    return [...t].sort((a, b) => b[1] - a[1]);
  };
  return {
    total: rows.length, active,
    recent: count(rows, (m) => +new Date(m.created_at) > now - 30 * DAY),
    partnerShare: rows.length ? count(rows, (m) => m.partner) / rows.length : null,
    buyers: buyers.length, buyRate: rows.length ? buyers.length / rows.length : null,
    revenuePerBuyer: buyers.length ? buyers.reduce((a, m) => a + m.amount, 0) / buyers.length : null,
    clickRate: reached ? count(rows, (m) => m.clicks > 0) / reached : null,
    unsubRate: rows.length ? count(rows, (m) => m.status === "unsubscribed") / rows.length : null,
    sent,
    bySport: tally((m) => m.sports),
    byChannel: tally((m) => [m.channel]),
  };
}
