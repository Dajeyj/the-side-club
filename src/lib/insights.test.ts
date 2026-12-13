import { test } from "node:test";
import assert from "node:assert/strict";
import { duration, hoursToShare, insights, parisParts, saleDelays, sendGrid, type OrderRow, type SaleRow } from "./insights.ts";

const sale = (id: string, o: Partial<SaleRow>): SaleRow => ({
  id, event_name: id, category: "Cat 1", sport: "rugby", city: "toulouse", price_cents: 5000, stock_initial: 20, status: "closed",
  ends_at: "2026-11-01T18:00:00Z", seats_sold: 0, revenue_cents: 0, sms_sent: 0, sms_clicks: 0, buyers_from_sms: 0,
  first_sms_at: null, last_sale_at: null, ...o,
});
const order = (offer: string, paid: string, q = 1): OrderRow => ({ offer_id: offer, channel_id: "c", member_id: "m", quantity: q, amount_cents: q * 5000, paid_at: paid });

test("durées lisibles", () => {
  assert.equal(duration(0.75), "45 min");
  assert.equal(duration(2 + 10 / 60), "2 h 10");
  assert.equal(duration(28), "1 j 4 h");
});

test("délais de vente et part écoulée", () => {
  const s = [sale("a", { first_sms_at: "2026-11-03T11:00:00Z" })];
  const d = saleDelays(s, [order("a", "2026-11-03T12:00:00Z", 2), order("a", "2026-11-03T15:00:00Z", 2), order("x", "2026-11-03T12:00:00Z")]);
  assert.deepEqual(d.map((x) => x.h), [1, 4]); // la commande d'une vente sans alerte est ignorée
  assert.equal(hoursToShare(d, 0.5), 1);
  assert.equal(hoursToShare(d, 0.8), 4);
});

test("créneaux à l'heure de Paris", () => {
  assert.deepEqual(parisParts("2026-11-03T11:30:00Z"), { day: 2, hour: 12 }); // mardi, 12 h à Paris (UTC+1)
  const g = sendGrid([sale("a", { first_sms_at: "2026-11-03T11:30:00Z", sms_sent: 100, buyers_from_sms: 10 }), sale("b", { first_sms_at: "2026-11-02T18:30:00Z", sms_sent: 100, buyers_from_sms: 2 })]);
  assert.deepEqual(g.map((c) => [c.day, c.band, c.rate]), [[2, 1, 0.1], [1, 3, 0.02]]);
});

test("constats : seulement ceux que les données soutiennent", () => {
  assert.deepEqual(insights([], [], [], {}), []);
  const sales = [
    sale("a", { first_sms_at: "2026-11-03T11:30:00Z", sms_sent: 200, buyers_from_sms: 20, revenue_cents: 100000, seats_sold: 20 }),
    sale("b", { first_sms_at: "2026-11-02T18:30:00Z", sms_sent: 200, buyers_from_sms: 4, revenue_cents: 20000, seats_sold: 4, sport: "handball" }),
  ];
  const orders = Array.from({ length: 24 }, (_, i) => order(i < 20 ? "a" : "b", `2026-11-0${i < 20 ? 3 : 2}T2${i % 4}:00:00Z`));
  const out = insights(sales, orders, [], { rugby: "Le rugby", handball: "Le handball" });
  assert.ok(out[0].text.includes("Chaque euro"));
  assert.ok(out.some((i) => i.text.includes("mardi midi") && i.text.includes("lundi soir")));
  assert.ok(out.some((i) => i.text.startsWith("Le rugby pèse")));
});
