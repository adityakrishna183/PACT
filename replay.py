"""Replay historical quotes, excluding the current and future outcomes from calculations."""

import json, statistics
from pathlib import Path
from datetime import datetime, timezone
import seed, decisions, preload


def summary(cases):
    old = [abs(x["without"] - x["actual"]) for x in cases]
    new = [abs(x["withMemory"] - x["actual"]) for x in cases]
    return dict(
        n=len(cases),
        before=round(statistics.mean(old), 2),
        after=round(statistics.mean(new), 2),
        closer=sum(y < x for x, y in zip(old, new)),
        same=sum(y == x for x, y in zip(old, new)),
        further=sum(y > x for x, y in zip(old, new)),
    )


def score(rows, found):
    # A later order must never crowd an earlier one out of the candidate pool.
    # Require complete supplier coverage, then filter by date before ranking.
    missing = {r["id"] for r in rows} - found
    if missing:
        raise ValueError(
            f"Incomplete replay for {rows[0]['vendor']}. Missing orders: "
            + ", ".join(sorted(missing))
        )
    cases = []
    for r in sorted(rows, key=lambda v: v["date"]):
        q = seed.quote(0, r["vendor"], r["product"], r["qty"], r["ask"])
        hits = decisions.comparable(q, [x for x in rows if x["date"] < r["date"]])
        cases.append(
            dict(
                order=r["id"],
                vendor=r["vendor"],
                date=r["date"],
                qty=r["qty"],
                actual=r["price"],
                ask=r["ask"],
                without=decisions.prices(q, [])["target"],
                withMemory=decisions.prices(q, hits)["target"],
                source=hits[0]["id"] if hits else None,
                eligible=len(hits),
            )
        )
    return cases


def run():
    import cloud

    cloud.configure()
    import memory

    docs = preload.inventory(memory)
    ok, _, _, _ = preload.audit(docs)
    if len(ok) != 150:
        raise SystemExit("Check the seed bank with preload.py first.")
    cases = []
    returned = set()
    for vendor in seed.SUPPLIERS:
        rows = [r for r in seed.history() if r["vendor"] == vendor]
        response = memory.post(
            "/memories/recall",
            dict(
                query="Retrieve the previous purchase orders with pricing, quantities, tactics and delivery results for "
                + vendor
                + " "
                + rows[0]["product"],
                tags=preload.tags(rows[0]),
                tags_match="all",
                budget="low",
                max_tokens=4096,
            ),
        )
        ids = {f.get("document_id") for f in response["results"]} & {
            r["id"] for r in rows
        }
        returned.update(ids)
        try:
            cases += score(rows, ids)
        except ValueError as exc:
            raise SystemExit(f"{exc}. Previous report left unchanged.") from exc
        print(vendor, len(ids), "of", len(rows), flush=True)
    report = dict(
        verified=len(ok),
        retrieved=len(returned),
        generated=datetime.now(timezone.utc).isoformat(),
        all=summary(cases),
        eligible=summary([x for x in cases if x["eligible"]]),
        cases=cases,
    )
    print(report["all"], report["eligible"], len(returned))
    output = Path("public/replay.json")
    temporary = output.with_suffix(".json.tmp")
    temporary.write_text(json.dumps(report, indent=2))
    temporary.replace(output)


if __name__ == "__main__":
    run()
