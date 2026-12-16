"""Test with fictional orders, using credits. Keep the user workspace untouched."""

import os, tempfile, time
from pathlib import Path
from fastapi.testclient import TestClient
import cloud


def verify():
    cloud.configure()
    import server, memory

    assert memory.GROQ and memory.KEY and not memory.LOCAL
    with tempfile.TemporaryDirectory() as tmp:
        os.environ["PACT_DB"] = str(Path(tmp) / "test.sqlite")
        client = TestClient(server.app, headers={"X-Pact": "1"})

        def post(route, **data):
            r = client.post("/api/" + route, json=data)
            r.raise_for_status()
            return r.json()

        def check(s):
            print(
                s["source"],
                s["target"],
                [r["id"] for r in s["hits"]],
                s["warn"],
                s["reflection"][:450],
                s["advice"][:350],
                s["question"],
                flush=True,
            )
            assert s["advice"] and "unavailable" not in s["advice"] and s["question"]
            assert s["source"] == "Hindsight" and s["reflection"] and not s["warn"]

        first = post("strategy/NEG-151?on=false")
        print(first["target"], first["advice"], first["question"], flush=True)
        assert not first["hits"] and first["target"] == 57000
        before = post("strategy/NEG-151")
        check(before)
        assert {r["id"] for r in before["hits"]} == {"PO-003", "PO-004"} and before[
            "target"
        ] == 52900
        # Separate supplier and stable test document ID prevent collisions with the demo.
        with server.store() as db:
            q = db["quotes"][0]
            q.update(
                id="TEST-PACT-01", vendor="PACT Synthetic Check", product="Test Laptop"
            )
        result = post(
            "action/TEST-PACT-01",
            revision=0,
            action="offer",
            amount=before["opening"],
            tactic="Early payment",
        )
        event = result["events"][0]
        print(
            "Supplier", event["seller"], event["reply"], event["followUp"], flush=True
        )
        assert event["seller"] == "Groq" and 53500 <= event["reply"] <= 60000
        closed = post(
            "action/TEST-PACT-01",
            revision=1,
            action="close",
            delay=3,
            note="Synthetic verification only.",
        )
        assert closed["synced"]
        for attempt in range(4):
            docs = memory.post(
                "/memories/recall",
                dict(query="PACT Synthetic Check Test Laptop", budget="low"),
            )["results"]
            if any(r.get("document_id") == closed["id"] for r in docs):
                break
            time.sleep(2)
        else:
            raise AssertionError("Saved document was not recalled")
        new = post("new", **closed)
        after = post("strategy/" + new["id"])
        check(after)
        assert (
            after["hits"][0]["id"] == closed["id"] and after["target"] == event["reply"]
        )
        print(
            "Passed: memory off/on, Groq, offer, close, durable recall, repeat order."
        )


if __name__ == "__main__":
    verify()
