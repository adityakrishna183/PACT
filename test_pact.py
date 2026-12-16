import unittest, tempfile, os
from pathlib import Path
from unittest.mock import patch
from fastapi.testclient import TestClient
from server import app, memory


class Workflow(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.enterContext(patch.dict(os.environ, PACT_DB=temp.name + "/test.sqlite"))
        self.enterContext(patch.object(memory, "LIVE", False))
        self.enterContext(patch.object(memory, "LOCAL", False))
        memory._seen.clear()
        self.enterContext(patch.object(memory, "GROQ", ""))
        self.client = TestClient(app, headers={"X-Pact": "1"})

    def post(self, p, **data):
        return self.client.post("/api/" + p, json=data)

    def test_lifecycle(self):
        self.assertEqual(self.post("strategy/NEG-151?on=false").json()["target"], 57000)
        s = self.post("strategy/NEG-151").json()
        self.assertEqual((s["target"], len(s["hits"])), (52900, 2))
        q = self.post(
            "action/NEG-151",
            action="offer",
            amount=s["opening"],
            tactic=s["tactic"],
            revision=0,
        ).json()
        self.assertEqual(q["events"][0]["reply"], 53500)
        self.assertEqual(
            self.post("action/NEG-151", action="close", revision=0).status_code, 409
        )
        self.assertTrue(
            self.post(
                "action/NEG-151", action="close", revision=1, note="Confirm schedule"
            ).json()["closed"]
        )
        self.assertEqual(
            self.post("action/NEG-151", action="close", revision=1).status_code, 409
        )
        nextq = self.post("new", **q).json()
        self.assertEqual(nextq["id"], "NEG-156")
        ids = [r["id"] for r in self.client.get("/api/state").json()["quotes"]]
        self.assertEqual(len(ids), len(set(ids)))
        result = self.post("strategy/" + nextq["id"]).json()
        self.assertEqual(result["target"], 53500)
        self.assertEqual(result["hits"][0]["id"], "NEG-151")
        self.assertEqual(len(TestClient(app).get("/api/state").json()["rows"]), 151)

    def test_budget_and_unknown_vendor(self):
        key = self.post(
            "new",
            vendor="Example",
            product="Chair",
            ask=1000,
            qty=25,
            days=30,
            warranty=2,
            budget=18000,
        ).json()["id"]
        s = self.post("strategy/" + key).json()
        self.assertEqual((s["target"], s["hits"]), (720, []))
        self.assertEqual(
            self.post(
                "action/" + key, revision=0, action="offer", amount=900
            ).status_code,
            400,
        )

    def test_whole_rupee_budget_boundary(self):
        quote = {
            "vendor": "Supplier",
            "product": "Pens",
            "qty": 10,
            "ask": 100,
            "days": 7,
            "warranty": 1,
        }
        before = self.client.get("/api/state").json()["quotes"]
        invalid = self.post("new", **quote, budget=9)
        self.assertEqual(invalid.status_code, 422)
        self.assertIn("₹10", invalid.json()["detail"])
        self.assertEqual(self.client.get("/api/state").json()["quotes"], before)
        for budget, target in ((10, 1), (19, 1), (None, 95)):
            key = self.post("new", **quote, budget=budget).json()["id"]
            strategy = self.post("strategy/" + key + "?on=false").json()
            self.assertEqual(strategy["target"], target)
            result = self.post(
                "action/" + key, action="offer", revision=0, amount=strategy["opening"]
            )
            self.assertEqual(result.status_code, 200)
            if budget:
                self.assertEqual(
                    self.post("action/" + key, action="close", revision=1).status_code,
                    400,
                )

    def test_legacy_budget_rejected_before_memory_lookup(self):
        from server import store

        with store() as data:
            data["quotes"][0]["budget"] = 1
            key = data["quotes"][0]["id"]
        with patch.object(memory, "recall") as recall:
            self.assertEqual(self.post("strategy/" + key).status_code, 422)
            recall.assert_not_called()

    def test_import(self):
        def upload(name):
            return self.client.post(
                "/api/import",
                files={"file": (name, Path("public/" + name).read_bytes())},
            ).json()

        self.assertIn("Vertex Electronics", upload("quotation.pdf")["text"])
        self.assertEqual(upload("example.csv")["count"], 1)
        self.assertEqual(upload("example.csv")["count"], 0)
        self.assertEqual(
            self.post("strategy/NEG-151").json()["tactic"], "Early payment"
        )
        self.assertEqual(
            self.client.post(
                "/api/import", files={"file": ("bad.csv", b"a,b\n1,2")}
            ).status_code,
            400,
        )

    def test_hindsight_mock(self):
        with (
            patch.object(memory, "LIVE", True),
            patch.object(
                memory,
                "post",
                side_effect=[
                    {"success": True},
                    {"results": [{"document_id": "PO-003"}]},
                    {"text": "Cite PO-003"},
                ],
            ) as send,
        ):
            s = self.post("strategy/NEG-151").json()
            self.assertEqual(s["source"], "Hindsight")
            self.assertEqual(s["tactic"], "Competing quote")
            self.assertEqual(s["reflection"], "Cite PO-003")
            self.assertEqual(
                [c.args[0] for c in send.call_args_list],
                ["/memories", "/memories/recall", "/reflect"],
            )

    def test_unavailable(self):
        with (
            patch.object(memory, "LIVE", True),
            patch.object(
                memory, "post", side_effect=memory.httpx.ConnectError("offline")
            ),
        ):
            self.assertEqual(
                self.post("strategy/NEG-151").json()["source"], "Local records"
            )
            self.assertEqual(self.post("strategy/NEG-151?on=false").json()["hits"], [])


class CloudPrivacy(unittest.TestCase):
    def test_groq_message(self):
        import seed
        import json

        q = seed.initial()[0]
        q.update(
            budget=987654321,
            events=[
                dict(
                    offer=51300,
                    reply=53500,
                    tactic="Volume commitment",
                    note="PRIVATE DRAFT",
                )
            ],
        )
        with (
            patch.object(memory, "GROQ", "test"),
            patch.object(memory, "_cloud") as client,
        ):
            client.post.return_value.json.return_value = {
                "choices": [
                    {
                        "message": {
                            "content": json.dumps(
                                dict(
                                    advice="Check timing",
                                    question="Could you confirm the shipping date?",
                                )
                            )
                        }
                    }
                ]
            }
            advice, question = memory.advise(q, [], "Check delivery")
            self.assertEqual(question, "Could you confirm the shipping date?")
            request = client.post.call_args.kwargs["json"]["messages"][1]["content"]
            self.assertIn("53500", request)
            self.assertNotIn("987654321", request)
            self.assertNotIn("PRIVATE DRAFT", request)
            self.assertNotIn("budget", request)
            client.post.return_value.json.return_value = {
                "choices": [
                    {
                        "message": {
                            "content": json.dumps(
                                dict(
                                    advice="Check timing",
                                    question="Could you accept 100 dollars?",
                                )
                            )
                        }
                    }
                ]
            }
            self.assertFalse(memory.advise(q, [])[1])
