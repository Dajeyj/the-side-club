import { test } from "node:test";
import assert from "node:assert/strict";
import { applyFilters, crmStats, parseFilters, toQuery, type CrmMember } from "./crm.ts";

const NOW = Date.parse("2026-12-13T12:00:00Z");
const m = (id: string, o: Partial<CrmMember>): CrmMember => ({
  id, first_name: id, last_name: "X", channel_id: "c1", channel: "CE A", sports: ["rugby"], cities: ["toulouse"], events: [],
  created_at: "2026-11-01T10:00:00Z", status: "active", partner: false, purchases: 0, amount: 0, sent: 2, clicks: 0,
  lastClick: null, lastActivity: "2026-11-01T10:00:00Z", ...o,
});
const rows = [
  m("a", { partner: true, purchases: 2, amount: 20000, clicks: 1, lastClick: "2026-12-10T10:00:00Z", lastActivity: "2026-12-10T10:00:00Z" }),
  m("b", { channel_id: "c2", channel: "CE B", sports: ["football"], purchases: 1, amount: 6000, created_at: "2026-12-05T10:00:00Z" }),
  m("c", { status: "unsubscribed", sent: 0, lastActivity: "2026-01-01T10:00:00Z" }),
  m("d", { lastActivity: "2026-03-01T10:00:00Z", created_at: "2026-03-01T10:00:00Z" }),
];

test("filtres lus depuis l'URL, valeurs inconnues ignorées, aller-retour", () => {
  const f = parseFilters({ sport: "rugby", statut: "nimporte", achats: "2+", du: "2026-12-01", mois: "99" });
  assert.deepEqual(f, { sport: "rugby", achats: "2+", du: "2026-12-01" });
  assert.deepEqual(parseFilters(Object.fromEntries(new URLSearchParams(toQuery(f)))), f);
});

test("chaque filtre", () => {
  const ids = (f: Parameters<typeof applyFilters>[1]) => applyFilters(rows, f, NOW).map((x) => x.id);
  assert.deepEqual(ids({ canal: "c2" }), ["b"]);
  assert.deepEqual(ids({ sport: "rugby", statut: "actif" }), ["a", "d"]);
  assert.deepEqual(ids({ statut: "inactif", mois: 6 }), ["d"]); // actif mais sans activité depuis plus de 6 mois
  assert.deepEqual(ids({ consent: "partenaires" }), ["a"]);
  assert.deepEqual(ids({ consent: "alertes" }), ["b", "d"]);
  assert.deepEqual(ids({ achats: "0" }), ["c", "d"]);
  assert.deepEqual(ids({ achats: "2+" }), ["a"]);
  assert.deepEqual(ids({ reactivite: "clic" }), ["a"]);
  assert.deepEqual(ids({ du: "2026-12-01" }), ["b"]);
});

test("statistiques recalculées sur la sélection", () => {
  const s = crmStats(rows, NOW);
  assert.equal(s.active, 3);
  assert.equal(s.recent, 1);
  assert.equal(s.partnerShare, 0.25);
  assert.equal(s.buyers, 2);
  assert.equal(s.revenuePerBuyer, 13000);
  assert.equal(s.clickRate, 1 / 3); // a cliqué ÷ membres ayant reçu au moins une alerte (a, b, d)
  assert.equal(s.unsubRate, 0.25);
  assert.deepEqual(s.byChannel[0], ["CE A", 3]);
  assert.equal(crmStats([]).buyRate, null);
});
