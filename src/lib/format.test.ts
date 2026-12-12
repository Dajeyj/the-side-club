// node --test src/lib/format.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizePhone, toGsm } from "./format.ts";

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
