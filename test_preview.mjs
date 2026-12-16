import test from "node:test";
import assert from "node:assert/strict";
import { quotePreview } from "./src/preview.mjs";
const vertex = { ask: 60000, qty: 500, events: [] };
test("The first render has a usable offer and no invented memory", () => {
  const result = quotePreview(vertex, true);
  assert.equal(result.target, 57000);
  assert.equal(result.opening, 55300);
  assert.equal(result.source, "Quote only");
  assert.deepEqual(result.hits, []);
  assert.equal(quotePreview(vertex, false).source, "Memory off");
});
test("The preview respects the latest counter and private budget", () => {
  assert.equal(
    quotePreview({ ...vertex, events: [{ reply: 53500 }] }, true).target,
    53500,
  );
  assert.equal(
    quotePreview({ ...vertex, budget: 25000000 }, true).target,
    50000,
  );
});
