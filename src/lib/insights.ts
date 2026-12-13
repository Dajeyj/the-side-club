// Calculs du tableau de bord : purs (aucun accès base), pour rester testables.
import { euros } from "./format.ts";

export type SaleRow = {
  id: string; event_name: string; category: string; sport: string; city: string; price_cents: number; stock_initial: number;
  status: string; ends_at: string; seats_sold: number; revenue_cents: number; sms_sent: number; sms_clicks: number;
  buyers_from_sms: number; first_sms_at: string | null; last_sale_at: string | null;
};
export type OrderRow = { offer_id: string; channel_id: string | null; member_id: string; quantity: number; amount_cents: number; paid_at: string };

/** Estimation Brevo : un SMS vers la France = 4,5 crédits, soit environ 0,045 €. */
export const SMS_COST_CENTS = 4.5;

const HOUR = 36e5;
const sum = <T,>(xs: T[], f: (x: T) => number) => xs.reduce((a, x) => a + f(x), 0);

/** 45 min, 2 h 10, 1 j 4 h */
export function duration(hours: number) {
  const min = Math.round(hours * 60);
  if (min < 60) return `${min} min`;
  if (min < 24 * 60) return `${Math.floor(min / 60)} h${min % 60 ? ` ${String(min % 60).padStart(2, "0")}` : ""}`;
  const h = Math.round(hours);
  return `${Math.floor(h / 24)} j${h % 24 ? ` ${h % 24} h` : ""}`;
}

export function times(a: number, b: number) {
  return b ? `${(a / b).toLocaleString("fr-FR", { maximumFractionDigits: a / b < 10 ? 1 : 0 })}` : "—";
}

/** Chiffre d'affaires cumulé, une marche par commande payée. */
export function cumulative(orders: OrderRow[], names: Map<string, string>) {
  let total = 0;
  return [...orders].sort((a, b) => a.paid_at.localeCompare(b.paid_at)).map((o) => {
    total += o.amount_cents;
    return { t: +new Date(o.paid_at), total, amount: o.amount_cents, quantity: o.quantity, name: names.get(o.offer_id) ?? "" };
  });
}

/** Heures écoulées entre l'alerte d'une vente et chaque place vendue, triées. */
export function saleDelays(sales: SaleRow[], orders: OrderRow[]) {
  const first = new Map(sales.filter((s) => s.first_sms_at).map((s) => [s.id, +new Date(s.first_sms_at!)]));
  return orders.flatMap((o) => {
    const f = first.get(o.offer_id);
    return f === undefined ? [] : [{ h: Math.max(0, (+new Date(o.paid_at) - f) / HOUR), q: o.quantity }];
  }).sort((a, b) => a.h - b.h);
}

/** Heure à laquelle une part p des places vendues après une alerte l'a été. */
export function hoursToShare(delays: { h: number; q: number }[], p: number) {
  const total = sum(delays, (d) => d.q);
  let acc = 0;
  for (const d of delays) if ((acc += d.q) >= p * total) return d.h;
  return null;
}

/** Part cumulée des places vendues, heure par heure après l'alerte (0 à maxH). */
export function speedCurve(delays: { h: number; q: number }[], maxH = 48) {
  const total = sum(delays, (d) => d.q) || 1;
  return Array.from({ length: maxH * 4 + 1 }, (_, i) => {
    const h = i / 4;
    return { h, share: sum(delays.filter((d) => d.h <= h), (d) => d.q) / total };
  });
}

const DAYS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
export const BANDS = [
  { label: "Matin", from: 8, to: 11, words: "matin" },
  { label: "Midi", from: 11, to: 14, words: "midi" },
  { label: "Après-midi", from: 14, to: 18, words: "après-midi" },
  { label: "Soir", from: 18, to: 24, words: "soir" },
];

export function parisParts(iso: string) {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: "Europe/Paris", weekday: "short", hour: "numeric", hourCycle: "h23" }).formatToParts(new Date(iso));
  const wd = parts.find((p) => p.type === "weekday")!.value;
  return { day: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(wd), hour: Number(parts.find((p) => p.type === "hour")!.value) };
}

/** Grille jour × créneau d'envoi : acheteurs issus du SMS ÷ SMS envoyés. Lundi (1) à samedi (6). */
export function sendGrid(sales: SaleRow[]) {
  const cells = new Map<string, { day: number; band: number; sent: number; buyers: number }>();
  for (const s of sales) {
    if (!s.first_sms_at || !s.sms_sent) continue;
    const { day, hour } = parisParts(s.first_sms_at);
    const band = BANDS.findIndex((b) => hour >= b.from && hour < b.to);
    if (band < 0 || day === 0) continue;
    const k = `${day}-${band}`;
    const c = cells.get(k) ?? { day, band, sent: 0, buyers: 0 };
    c.sent += s.sms_sent; c.buyers += s.buyers_from_sms;
    cells.set(k, c);
  }
  return [...cells.values()].map((c) => ({ ...c, rate: c.buyers / c.sent }));
}
/** Seuil d'échantillon : une case avec trop peu de SMS ne dit rien (ex. une vente de test à 3 SMS). */
export const minSample = (totalSent: number) => Math.max(60, totalSent / 25);

export const slotName = (c: { day: number; band: number }) => `${DAYS[c.day]} ${BANDS[c.band].words}`;

export function bySport(sales: SaleRow[], labels: Record<string, string>) {
  const m = new Map<string, { sport: string; label: string; revenue: number; sold: number; stock: number; sales: number }>();
  for (const s of sales) {
    const r = m.get(s.sport) ?? { sport: s.sport, label: labels[s.sport] ?? s.sport, revenue: 0, sold: 0, stock: 0, sales: 0 };
    r.revenue += s.revenue_cents; r.sold += s.seats_sold; r.stock += s.stock_initial; r.sales++;
    m.set(s.sport, r);
  }
  return [...m.values()].sort((a, b) => b.revenue - a.revenue);
}

export type ChannelRow = { id: string; name: string; members: number; revenue: number; buyers: number; clickRate: number | null; audience: number | null };
export type Insight = { figure: string; text: string };

/** Les constats chiffrés en tête du tableau de bord ; seuls ceux que les données soutiennent sont retenus. */
export function insights(sales: SaleRow[], orders: OrderRow[], channels: ChannelRow[], labels: Record<string, string>): Insight[] {
  const out: Insight[] = [];
  const revenue = sum(orders, (o) => o.amount_cents), sent = sum(sales, (s) => s.sms_sent);

  if (sent && revenue) {
    const cost = sent * SMS_COST_CENTS;
    out.push({ figure: `× ${times(revenue, cost)}`, text: `Chaque euro dépensé en SMS a rapporté ${Math.round(revenue / cost).toLocaleString("fr-FR")}\u00a0€ de ventes : ${sent.toLocaleString("fr-FR")} alertes, pour environ ${euros(Math.round(cost / 100) * 100)} d'envoi.` });
  }

  const delays = saleDelays(sales, orders);
  const h50 = hoursToShare(delays, 0.5), h80 = hoursToShare(delays, 0.8);
  if (h50 !== null && h80 !== null && delays.length >= 10) {
    out.push({ figure: duration(h50), text: `La moitié des places partent dans les ${duration(h50)} qui suivent l'alerte, 80 % en ${duration(h80)}. Au-delà, une relance fait mieux qu'attendre.` });
  }

  const grid = sendGrid(sales), floor = minSample(sent);
  const solid = grid.filter((c) => c.sent >= floor).sort((a, b) => b.rate - a.rate);
  if (solid.length >= 2 && solid[solid.length - 1].rate > 0) {
    const best = solid[0], worst = solid[solid.length - 1];
    out.push({ figure: `× ${times(best.rate, worst.rate)}`, text: `Une alerte envoyée le ${slotName(best)} convertit ${times(best.rate, worst.rate)} fois mieux qu'une alerte du ${slotName(worst)}. Le ${slotName(best)} est le créneau à privilégier.` });
  }

  const sports = bySport(sales, labels).filter((s) => s.stock >= 10);
  if (sports.length >= 2 && revenue) {
    const lead = sports[0], weak = [...sports].sort((a, b) => a.sold / a.stock - b.sold / b.stock)[0];
    const share = Math.round(lead.revenue / sum(sports, (s) => s.revenue) * 100);
    out.push({ figure: `${share} %`, text: weak.sport !== lead.sport
      ? `${lead.label} pèse ${share} % du chiffre d'affaires. ${weak.label} ne s'écoule qu'à ${Math.round(weak.sold / weak.stock * 100)} % : moins de places ou un autre créneau.`
      : `${lead.label} pèse ${share} % du chiffre d'affaires et s'écoule à ${Math.round(lead.sold / lead.stock * 100)} %.` });
  }

  const ranked = channels.filter((c) => c.members >= 20).map((c) => ({ ...c, per: c.revenue / c.members })).sort((a, b) => b.per - a.per);
  const allMembers = sum(channels, (c) => c.members);
  if (ranked.length >= 2 && allMembers && revenue) {
    const top = ranked[0], avg = sum(channels, (c) => c.revenue) / allMembers;
    out.push({ figure: euros(Math.round(top.per)), text: `Chaque inscrit de ${top.name} a rapporté ${euros(Math.round(top.per))}, contre ${euros(Math.round(avg))} en moyenne. C'est le canal le plus rentable par inscrit.` });
  }
  return out;
}
