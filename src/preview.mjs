// Quote-only preview. Never mark locally calculated figures as a Hindsight result.
function nearestEven(value) {
  const floor = Math.floor(value);
  return value - floor === 0.5 ? floor + (floor % 2) : Math.round(value);
}
export function budgetTooSmall({ qty, budget }) {
  return budget != null && budget !== "" && Number(budget) < Number(qty);
}

export function offerLimit(q) {
  const current = q.events.at(-1)?.reply ?? q.ask;
  return q.budget == null || q.budget === ""
    ? current
    : Math.min(current, Math.floor(q.budget / q.qty));
}

export function quotePreview(q, on) {
  if (budgetTooSmall(q)) return null;
  const target = Math.max(
    1,
    Math.min(offerLimit(q), nearestEven(q.ask * 0.95)),
  );
  const step = target >= 5000 ? 100 : 1;
  return {
    target,
    opening: Math.max(1, nearestEven((target * 0.97) / step) * step),
    tactic: "Price discussion",
    source: on ? "Quote only" : "Memory off",
    hits: [],
    preview: true,
    question: "",
  };
}
