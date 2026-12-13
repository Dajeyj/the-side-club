// node --test src/lib/format.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { frenchHolidays, isAllowedSmsTime, normalizePhone, toGsm } from "./format.ts";

test("toGsm garde les accents GSM et remplace les autres", () => {
  assert.equal(toGsm("Toulouse – Clermont, fête à l’été"), "Toulouse - Clermont, fete à l'été");
  assert.equal(toGsm("Garçon cœur 65 €"), "Garcon coeur 65 €");
  assert.equal(toGsm("STOP au [STOP_CODE]"), "STOP au [STOP_CODE]");
});

test("normalizePhone", () => {
  assert.equal(normalizePhone("06 12 34 56 78"), "+33612345678");
  assert.equal(normalizePhone("0033 7 12 34 56 78"), "+33712345678");
  assert.equal(normalizePhone("01 23 45 67 89"), null);
});

test("jours fériés : Pâques et dates fixes", () => {
  const h = frenchHolidays(2027); // Pâques 2027 : 28 mars
  for (const d of ["2027-03-29", "2027-05-06", "2027-05-17", "2027-07-14", "2027-12-25"]) assert.ok(h.has(d), d);
  assert.ok(frenchHolidays(2026).has("2026-04-06")); // lundi de Pâques 2026
  assert.ok(!h.has("2027-03-30"));
});

test("plage d'envoi des SMS commerciaux (heure de Paris)", () => {
  assert.equal(isAllowedSmsTime(new Date("2026-12-12T09:00:00Z")), true); // samedi 10h
  assert.equal(isAllowedSmsTime(new Date("2026-12-13T09:00:00Z")), false); // dimanche
  assert.equal(isAllowedSmsTime(new Date("2026-12-14T19:30:00Z")), false); // lundi 20h30
  assert.equal(isAllowedSmsTime(new Date("2026-12-25T10:00:00Z")), false); // Noël
});

test("heures au ton des SMS", async () => {
  const { dayHour, hourOnly } = await import("./format.ts");
  assert.equal(dayHour("2026-12-12T20:00:00Z"), "samedi 21 h");
  assert.equal(dayHour("2026-12-12T20:05:00Z"), "samedi 21 h 05");
  assert.equal(hourOnly("2026-12-12T17:30:00Z"), "18 h 30");
});
