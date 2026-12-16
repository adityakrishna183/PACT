"""Price guidance is auditable and independent of the language model."""


def comparable(q, rows):
    return sorted(
        [
            r
            for r in rows
            if all(r[k].casefold() == q[k].casefold() for k in ("vendor", "product"))
            and q["qty"] / 2 <= r["qty"] <= 2 * q["qty"]
        ],
        key=lambda r: r["date"],
        reverse=True,
    )


def budget_error(qty, budget):
    if budget is not None and budget < qty:
        return f"Enter at least ₹{qty:,} for {qty:,} units (₹1 per unit), or leave the budget blank."


def prices(q, hits):
    if problem := budget_error(q["qty"], q["budget"]):
        raise ValueError(problem)
    current = q["events"][-1]["reply"] if q["events"] else q["ask"]
    ref = hits[0] if hits else None
    target = round(q["ask"] * 0.95)
    if ref:
        target = min(ref["price"], q["ask"])
        if q["qty"] > ref["qty"]:
            step = 100 if target >= 5000 else 1
            target = round(target * 0.98 / step) * step
    if q["budget"]:
        target = min(target, q["budget"] // q["qty"])
    target = max(1, min(target, current))
    step = 100 if target >= 5000 else 1
    return dict(
        target=target,
        opening=max(1, round(target * 0.97 / step) * step),
        tactic=ref["tactic"] if ref else "Price discussion",
    )


def reasons(q, hits):
    if not hits:
        return []
    ref = hits[0]
    proof = [
        dict(
            label="Price and tactic",
            ids=[ref["id"]],
            detail=f"The latest comparable order closed at ₹{ref['price']:,} per unit using {ref['tactic'].lower()}.",
        )
    ]
    if q["qty"] > ref["qty"]:
        proof.append(
            dict(
                label="Volume adjustment",
                ids=[ref["id"]],
                detail=f"{q['qty']} units exceed the previous {ref['qty']}. PACT tests a rounded 2% discount before applying limits.",
            )
        )
    late = [r for r in hits if r.get("delay")]
    if late:
        proof.append(
            dict(
                label="Delivery protection",
                ids=[r["id"] for r in late],
                detail=f"The longest recorded delay was {max(r['delay'] for r in late)} days. Request a written delivery commitment.",
            )
        )
    warranty = [
        r["id"] for r in hits if "warranty" in (r["tactic"] + " " + r["note"]).lower()
    ]
    if warranty:
        proof.append(
            dict(
                label="Warranty check",
                ids=warranty,
                detail="Warranty came up before. Confirm coverage and exclusions in writing.",
            )
        )
    return proof
