"""Exercise the networked memory cycle without altering any user deals."""

import os, tempfile
from pathlib import Path
from fastapi.testclient import TestClient

os.environ["PACT_LOCAL_AI"] = "1"
from server import app, memory


def verify():
    assert memory.LOCAL and memory.LIVE, "Start local AI and Hindsight first"
    memory.BANK = "pact-acceptance-synthetic"
    with tempfile.TemporaryDirectory() as tmp:
        os.environ["PACT_DB"] = str(Path(tmp) / "acceptance.sqlite")
        client = TestClient(app, headers={"X-Pact": "1"})

        def post(route, **body):
            result = client.post("/api/" + route, json=body)
            result.raise_for_status()
            return result.json()

        first = post("strategy/NEG-151?on=false")
        assert not first["hits"] and first["question"] and first["target"] == 57000
        before = post("strategy/NEG-151")
        print("History off/on", first["question"], before["question"], flush=True)
        assert (
            before["source"] == "Hindsight"
            and before["reflection"]
            and before["question"]
            and not before["warn"]
        ), before
        assert {e["id"] for e in before["hits"]} == {"PO-003", "PO-004"}
        data = post(
            "action/NEG-151",
            action="offer",
            revision=0,
            amount=before["opening"],
            tactic=before["tactic"],
        )
        assert data["events"][0]["reply"] == 53500
        closed = post(
            "action/NEG-151",
            action="close",
            revision=1,
            note="Verification scenario. Confirm delivery schedule.",
            delay=3,
        )
        assert closed["synced"]
        # Confirm durable storage without retaining the outcome again.
        stored = memory.post(
            "/memories/recall", dict(query="Vertex NEG-151", budget="low")
        )["results"]
        assert "NEG-151" in {f["document_id"] for f in stored}
        nextid = post("new", **closed)["id"]
        assert nextid != closed["id"]
        after = post("strategy/" + nextid)
        assert (
            after["source"] == "Hindsight"
            and after["hits"][0]["id"] == "NEG-151"
            and after["target"] == 53500
            and not after["warn"]
        ), after
        print(
            "Success. Before and after target:",
            before["target"],
            after["target"],
            after["reflection"],
            after["question"],
        )


if __name__ == "__main__":
    verify()
