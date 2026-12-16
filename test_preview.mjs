import { createRecordSync } from "./src/records.mjs";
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

test("A total budget must cover at least one whole rupee per unit", () => {
  const q = { ask: 100, qty: "10", budget: "9", events: [] };
  for (const on of [true, false]) {
    assert.equal(quotePreview(q, on), null);
    assert.equal(quotePreview({ ...q, budget: "10" }, on).opening, 1);
    assert.equal(quotePreview({ ...q, budget: "" }, on).target, 95);
  }
});

test("A refresh failure preserves the confirmed deal and retry only reads", async () => {
  const closed = { id: "NEG-151", closed: true };
  let state = { quotes: [{ id: closed.id, closed: false }], rows: [] };
  let warning = "",
    reads = 0;
  const sync = createRecordSync(
    async () => {
      if (++reads === 1) throw Error("offline");
      return { quotes: [closed], rows: [{ id: closed.id }] };
    },
    (next) => {
      state = typeof next === "function" ? next(state) : next;
    },
    (msg) => {
      warning = msg;
    },
  );
  const pending = sync.applyReceipt(closed);
  assert.deepEqual(state.quotes, [closed]);
  await pending;
  assert.match(warning, /refresh/i);
  assert.deepEqual(state.quotes, [closed]);
  await sync.refresh();
  assert.equal(warning, "");
  assert.equal(state.rows.length, 1);
  assert.equal(reads, 2);
});

test("A delayed older response cannot undo a new quote or an offer", async () => {
  let state = { quotes: [] },
    resolveOld;
  const sync = createRecordSync(
    () =>
      new Promise((resolve) => {
        resolveOld = resolve;
      }),
    (next) => {
      state = typeof next === "function" ? next(state) : next;
    },
    () => {},
  );
  const created = { id: "NEG-156", events: [] };
  const first = sync.applyReceipt(created);
  const finishFirst = resolveOld;
  const offer = { ...created, events: [{ reply: 100 }] };
  const second = sync.applyReceipt(offer);
  resolveOld({ quotes: [offer] });
  await second;
  finishFirst({ quotes: [created] });
  await first;
  assert.deepEqual(state.quotes, [offer]);
});
