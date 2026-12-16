from random import Random
from datetime import date, timedelta
from functools import lru_cache

PRODUCTS = [
    "Business Laptop Pro 14",
    "27-inch Monitor",
    "USB-C Dock",
    "Office Chair",
    "Wi-Fi 6 Router",
]
SUPPLIERS = [
    "Vertex Electronics",
    "Nova Office Systems",
    "Atlas Components",
    "Orion Digital",
    "Zenith Solutions",
    "Prime Electronics",
    "BluePeak Systems",
    "Summit Works",
    "Cedar Networks",
    "Alto Devices",
    "Juniper Office",
    "Pioneer Labs",
    "Helix Supply",
    "Meridian Systems",
    "Pinecrest IT",
    "Coastal Digital",
    "Orbit Supply",
    "Pixel North",
    "Terra Networks",
    "Willow Office",
]
TACTICS = [
    "Volume commitment",
    "Extended warranty",
    "Early payment",
    "Quarter-end order",
    "Bundled freight",
    "Fixed delivery date",
    "Competing quote",
]
SPECIAL = [
    (100, 62000, 59000, 0, "Pilot order secured a modest discount."),
    (
        200,
        61000,
        56500,
        4,
        "Early payment was rejected. A larger order unlocked a lower price.",
    ),
    (300, 61000, 55000, 8, "A competing quote reopened talks after a “final” offer."),
    (
        400,
        62000,
        54000,
        12,
        "Vertex accepted a volume commitment. Further cuts were refused, but a second warranty year was included.",
    ),
]


def quote(i, v, p, q, ask, days=30, warranty=1):
    return dict(
        id=f"NEG-{i:03}",
        vendor=v,
        product=p,
        qty=q,
        ask=ask,
        days=days,
        warranty=warranty,
        budget=None,
        events=[],
        closed=False,
    )


@lru_cache
def history():
    r = Random(42)
    rows = []
    for i, (qty, ask, price, delay, note) in enumerate(SPECIAL):
        rows.append(
            dict(
                id=f"PO-{i + 1:03}",
                vendor=SUPPLIERS[0],
                product=PRODUCTS[0],
                qty=qty,
                ask=ask,
                price=price,
                delay=delay,
                note=note,
                tactic=[
                    "Pilot order",
                    "Volume commitment",
                    "Competing quote",
                    "Volume commitment",
                ][i],
                date=f"{2022 + i}-11-12",
            )
        )
    for i in range(4, 150):
        k = (i - 4) % 19 + 1
        p = [0, 3, 1, 2, 4][(k - 1) % 5]
        base = [56000, 14500, 6200, 12300, 8100][p]
        ask = base + r.randint(1, 8) * 100
        tactic = TACTICS[k % 7] if r.random() < 0.78 else r.choice(TACTICS)
        note = {
            "Early payment": "A shorter payment window helped secure a discount.",
            "Extended warranty": "The supplier agreed to another year of cover.",
            "Quarter-end order": "Placing the order before quarter end improved terms.",
            "Bundled freight": "The final price included shipping.",
            "Volume commitment": "A firm quantity helped the buyer secure better terms.",
            "Fixed delivery date": "A delivery schedule was agreed in writing.",
            "Competing quote": "A documented alternative offer helped reopen pricing.",
        }[tactic]
        rows.append(
            dict(
                id=f"PO-{i + 1:03}",
                vendor=SUPPLIERS[k],
                product=PRODUCTS[p],
                qty=r.choice([20, 40, 50, 100, 120, 150, 200]),
                ask=ask,
                price=round(ask * (1 - r.uniform(0.025, 0.15)) / 50) * 50,
                delay=r.choice([0, 0, 0, 0, 0, 2, 4, 7]),
                note=note,
                tactic=tactic,
                date=str(date(2024, 1, 1) + timedelta(days=int((i - 4) * 1070 / 146))),
            )
        )
    return rows


def initial():
    return [
        quote(151, SUPPLIERS[0], PRODUCTS[0], 500, 60000),
        quote(152, SUPPLIERS[1], PRODUCTS[0], 80, 60000),
        quote(153, SUPPLIERS[2], PRODUCTS[3], 650, 12500),
        quote(154, SUPPLIERS[3], PRODUCTS[1], 180, 15000),
        quote(155, SUPPLIERS[4], PRODUCTS[2], 100, 6700),
    ]
