import { db, must } from "@/lib/db";
import type { OrderRow, SaleRow } from "@/lib/insights";

/** PostgREST plafonne à 1000 lignes par requête : on lit page par page. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- les constructeurs PostgREST ont des types trop profonds pour être nommés ici
export async function all(query: (from: number, to: number) => PromiseLike<any>): Promise<unknown[]> {
  const out: unknown[] = [];
  for (let from = 0; ; from += 1000) {
    const page = must(await query(from, from + 999)) as unknown[];
    out.push(...page);
    if (page.length < 1000) return out;
  }
}

export type MemberRow = { id: string; channel_id: string | null; created_at: string; status: string; sports: string[] };
export type ChannelStat = { id: string; name: string; type: string; invite_code: string; relay_token: string; audience_size: number | null;
  members: number; unsubscribed: number; seats_sold: number; revenue_cents: number };

/** Tout ce que les tableaux de bord lisent, filtré sur la période [since, until[ et éventuellement un canal. */
export async function loadDashboard(since: string | null, channelId?: string, until?: string) {
  const offersQ = (f: number, t: number) => {
    let q = db.from("offer_stats").select("*").neq("status", "draft");
    if (since) q = q.gte("ends_at", since);
    if (until) q = q.lt("ends_at", until);
    return q.order("ends_at", { ascending: false }).range(f, t);
  };
  const ordersQ = (f: number, t: number) => {
    let q = db.from("orders").select("offer_id, channel_id, member_id, quantity, amount_cents, paid_at").eq("status", "paid");
    if (since) q = q.gte("paid_at", since);
    if (until) q = q.lt("paid_at", until);
    if (channelId) q = q.eq("channel_id", channelId);
    return q.range(f, t);
  };
  const campaignsQ = (f: number, t: number) => {
    let q = db.from("campaign_stats").select("sent, unsubscribed_48h, sent_at");
    if (since) q = q.gte("sent_at", since);
    if (until) q = q.lt("sent_at", until);
    return q.range(f, t);
  };
  const membersQ = (f: number, t: number) => {
    let q = db.from("members").select("id, channel_id, created_at, status, sports");
    if (channelId) q = q.eq("channel_id", channelId);
    return q.range(f, t);
  };

  const [offerStats, events, orders, channels, smsByChannel, campaigns, members] = await Promise.all([
    all(offersQ) as Promise<(SaleRow & { event_id: string })[]>,
    all((f, t) => db.from("events").select("id, sport, city").range(f, t)) as Promise<{ id: string; sport: string; city: string }[]>,
    all(ordersQ) as Promise<OrderRow[]>,
    db.from("channel_stats").select("*").order("members", { ascending: false }).then(must) as Promise<ChannelStat[]>,
    db.from("channel_sms_stats").select("*").then(must) as Promise<{ channel_id: string | null; sent: number; clickers: number; reached: number }[]>,
    all(campaignsQ) as Promise<{ sent: number; unsubscribed_48h: number; sent_at: string }[]>,
    all(membersQ) as Promise<MemberRow[]>,
  ]);
  const ev = new Map(events.map((e) => [e.id, e]));
  const sales: SaleRow[] = offerStats.map((o) => ({ ...o, sport: ev.get(o.event_id)?.sport ?? "", city: ev.get(o.event_id)?.city ?? "" }));
  return { sales, orders, channels, smsByChannel, campaigns, members };
}
