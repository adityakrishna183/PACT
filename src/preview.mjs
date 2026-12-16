// Quote-only preview. Never mark locally calculated figures as a Hindsight result.
function nearestEven(value) {
  const floor = Math.floor(value);
  return value - floor === 0.5 ? floor + (floor % 2) : Math.round(value);
}
export function quotePreview(q, on) {
  const current = q.events.at(-1)?.reply ?? q.ask;
  const cap = q.budget ? Math.floor(q.budget / q.qty) : current;
  const target = Math.max(1, Math.min(current, cap, nearestEven(q.ask * 0.95)));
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
