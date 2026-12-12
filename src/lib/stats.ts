export type OfferStat = {
  id: string; event_name: string; event_starts_at: string; category: string; price_cents: number; stock_initial: number;
  status: string; starts_at: string; ends_at: string; seats_sold: number; revenue_cents: number; orders_paid: number;
  sms_sent: number; sms_clicks: number; first_sms_at: string | null; last_sale_at: string | null;
  buyers_from_sms: number; // membres qui ont payé après avoir cliqué le SMS de la vente
};

export function pct(a: number, b: number) {
  if (!b) return "—";
  const r = (a / b) * 100;
  return `${r.toLocaleString("fr-FR", { maximumFractionDigits: r < 10 ? 1 : 0 })} %`;
}

/** Délai de vente : du premier SMS à la dernière place vendue, si la vente est complète. */
export function sellTime(o: OfferStat) {
  if (!o.first_sms_at || !o.last_sale_at || o.seats_sold < o.stock_initial) return "—";
  const min = Math.max(0, Math.round((+new Date(o.last_sale_at) - +new Date(o.first_sms_at)) / 60000));
  return min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, "0")}`;
}

export const STATUS_LABEL: Record<string, string> = { draft: "Brouillon", published: "Publiée", closed: "Clôturée", cancelled: "Annulée" };
