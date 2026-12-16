"""Paired simulation for the offline rules. No vendor calls or database changes."""

from statistics import mean
from server import strategy, simulate, Action, memory, seed


def evaluate():
    memory.LIVE = False
    memory.LOCAL = False
    memory.GROQ = ""
    rows = seed.history()
    cases = []
    for i in range(30):
        vendor = seed.SUPPLIERS[i % 20]
        previous = next(r for r in rows if r["vendor"] == vendor)
        q = seed.quote(
            500 + i,
            vendor,
            previous["product"],
            500 if i % 20 == 0 else [50, 100, 160][i % 3],
            previous["ask"] + 100 * i,
        )
        reductions = []
        for on in (False, True):
            guidance = strategy(q, rows, on)
            result = simulate(
                q,
                Action(
                    action="offer",
                    amount=guidance["opening"],
                    tactic=guidance["tactic"],
                    revision=0,
                ),
            )
            reductions.append(100 * (q["ask"] - result["reply"]) / q["ask"])
        cases.append(reductions)
    print("30 synthetic one-round comparisons with a rule-based simulator")
    print(
        "Mean quoted price reduction, history off/on: %.2f%% / %.2f%%"
        % tuple(mean(x) for x in zip(*cases))
    )
    print(
        "Better / equal / worse with history:",
        sum(y > x for x, y in cases),
        sum(y == x for x, y in cases),
        sum(y < x for x, y in cases),
    )
    print(
        "Only tests these scripted rules. Does not evaluate real savings or Hindsight."
    )


if __name__ == "__main__":
    evaluate()
