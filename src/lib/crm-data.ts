import { db, must } from "@/lib/db";
import { all } from "@/lib/dashboard-data";
import type { CrmMember } from "@/lib/crm";

/** Une ligne par membre (hors comptes supprimés), avec ses achats, ses alertes et ses événements suivis. */
export async function loadCrm(): Promise<{ rows: CrmMember[]; channels: { id: string; name: string }[] }> {
  type M = { id: string; first_name: string; last_name: string; channel_id: string | null; sports: string[]; cities: string[]; event_ids: string[];
    created_at: string; status: "active" | "unsubscribed"; partner_consent_at: string | null };
  const [members, orders, sms, interests, channels] = await Promise.all([
    all((f, t) => db.from("members").select("id, first_name, last_name, channel_id, sports, cities, event_ids, created_at, status, partner_consent_at").is("deleted_at", null).range(f, t)) as Promise<M[]>,
    all((f, t) => db.from("orders").select("member_id, amount_cents, paid_at").eq("status", "paid").range(f, t)) as Promise<{ member_id: string; amount_cents: number; paid_at: string }[]>,
    all((f, t) => db.from("sms_messages").select("member_id, created_at, clicked_at").eq("kind", "campaign").range(f, t)) as Promise<{ member_id: string; created_at: string; clicked_at: string | null }[]>,
    all((f, t) => db.from("event_interests").select("member_id, event_id").range(f, t)) as Promise<{ member_id: string; event_id: string }[]>,
    db.from("channels").select("id, name").order("name").then(must),
  ]);
  const names = new Map(channels.map((c) => [c.id, c.name]));
  const by = <T extends { member_id: string }>(xs: T[]) => {
    const m = new Map<string, T[]>();
    for (const x of xs) (m.get(x.member_id) ?? m.set(x.member_id, []).get(x.member_id)!).push(x);
    return m;
  };
  const o = by(orders), s = by(sms), i = by(interests);
  const rows = members.map((m): CrmMember => {
    const mo = o.get(m.id) ?? [], ms = s.get(m.id) ?? [];
    const clicks = ms.filter((x) => x.clicked_at).map((x) => x.clicked_at!).sort();
    const lastClick = clicks.at(-1) ?? null;
    const lastPaid = mo.map((x) => x.paid_at).sort().at(-1) ?? null;
    return {
      id: m.id, first_name: m.first_name, last_name: m.last_name, channel_id: m.channel_id, channel: m.channel_id ? names.get(m.channel_id) ?? "—" : "—",
      sports: m.sports, cities: m.cities, events: [...new Set([...m.event_ids, ...(i.get(m.id) ?? []).map((x) => x.event_id)])],
      created_at: m.created_at, status: m.status, partner: !!m.partner_consent_at,
      purchases: mo.length, amount: mo.reduce((a, x) => a + x.amount_cents, 0), sent: ms.length, clicks: clicks.length, lastClick,
      lastActivity: [m.created_at, lastClick, lastPaid].filter(Boolean).sort().at(-1)!,
    };
  });
  return { rows, channels };
}
