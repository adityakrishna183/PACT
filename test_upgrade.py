import json, unittest
from pathlib import Path
from unittest.mock import patch
import decisions, preload, memory, seed, server, replay


class CloudDemo(unittest.TestCase):
    def setUp(self):
        self.q = seed.initial()[0]
        self.q["budget"] = 29999999
        self.a = server.Action(
            action="offer",
            amount=51300,
            revision=0,
            tactic="Volume commitment",
            note="Private draft",
        )

    def test_only_recalled_order_ids_influence_pricing(self):
        with (
            patch.multiple(memory, KEY="testing", LOCAL=False, LIVE=True, GROQ=""),
            patch.object(
                memory,
                "post",
                return_value={
                    "results": [
                        {"document_id": key}
                        for key in ["PO-003", "PO-001", "PO-145", "UNKNOWN"]
                    ]
                },
            ) as ask,
            patch.object(memory, "cloud_review", return_value="Watch delivery"),
        ):
            result = server.strategy(self.q, seed.history(), True)
            self.assertEqual(ask.call_count, 1)
            self.assertEqual(ask.call_args.args[0], "/memories/recall")
            self.assertEqual([r["id"] for r in result["hits"]], ["PO-003"])
            self.assertEqual(result["target"], 53900)
            self.assertEqual(result["baseline"]["target"], 57000)
            self.assertEqual({k for t in result["trace"] for k in t["ids"]}, {"PO-003"})
            self.assertNotIn("PO-003", str(ask.call_args))

    def test_no_unknown_sources(self):
        with (
            patch.multiple(memory, KEY="testing", LOCAL=False, LIVE=True, GROQ=""),
            patch.object(
                memory, "post", return_value={"results": [{"document_id": "WRONG"}]}
            ),
        ):
            result = server.strategy(self.q, seed.history(), True)
            self.assertFalse(result["hits"])
            self.assertFalse(result["trace"])
            self.assertEqual(result["target"], 57000)
            self.assertTrue(result["warn"])

    def test_supplier_moves_and_privacy(self):
        with (
            patch.object(memory, "GROQ", "testing"),
            patch.object(memory, "_cloud") as c,
        ):
            moves = []
            for move in ("firm", "moderate", "strong", "final", "invented"):
                c.post.return_value.json.return_value = {
                    "choices": [
                        {
                            "message": {
                                "content": json.dumps(
                                    dict(
                                        move=move,
                                        question="Could you confirm the delivery window?",
                                    )
                                )
                            }
                        }
                    ]
                }
                e = server.simulate(self.q, self.a)
                self.assertEqual(e["seller"], "Groq" if move != "invented" else "Rules")
                self.assertTrue(53500 <= e["reply"] <= 60000)
                moves.append(e["reply"])
                data = json.loads(
                    c.post.call_args.kwargs["json"]["messages"][1]["content"]
                )
                for f in (
                    "budget",
                    "29999999",
                    "Private draft",
                    "PO-004",
                    "records",
                    "memory_review",
                ):
                    self.assertNotIn(f, str(data))
            self.assertEqual(len(set(moves)), 4)

    def test_counter_cannot_increase(self):
        self.q["events"] = [dict(offer=52000, reply=53000, tactic="Negotiation")]
        with patch.object(memory, "GROQ", ""):
            self.assertEqual(server.simulate(self.q, self.a)["reply"], 53000)

    def test_verify_hash_and_scope(self):
        import hashlib

        docs = {}
        for r in seed.history():
            item = preload.item(r)
            docs[r["id"]] = dict(
                content_hash=hashlib.sha256(item["content"].encode()).hexdigest(),
                tags=item["tags"],
                memory_unit_count=1,
            )
        self.assertEqual(len(preload.audit(docs)[0]), 150)
        docs["PO-002"]["tags"] = []
        docs["PO-003"]["memory_unit_count"] = 0
        del docs["PO-004"]
        good, pending, missing, conflicts = preload.audit(docs)
        self.assertEqual(
            (len(good), pending, [x["id"] for x in missing], conflicts),
            (147, ["PO-003"], ["PO-004"], ["PO-002"]),
        )

    def test_replay_cannot_use_future_orders(self):
        data = json.loads(Path("public/replay.json").read_text())
        source = {r["id"]: r for r in seed.history()}
        self.assertEqual(len(data["cases"]), 150)
        self.assertEqual(data["all"], replay.summary(data["cases"]))
        for x in data["cases"]:
            if x["source"]:
                r = source[x["source"]]
                self.assertLess(r["date"], x["date"])
                self.assertEqual(r["vendor"], x["vendor"])
                self.assertTrue(x["qty"] / 2 <= r["qty"] <= x["qty"] * 2)

    def test_partial_replay_keeps_previous_report(self):
        from contextlib import chdir
        from tempfile import TemporaryDirectory

        import cloud

        rows = seed.history()
        first = [r for r in rows if r["vendor"] == seed.SUPPLIERS[0]]
        oldest = min(first, key=lambda r: r["date"])
        partial = [{"document_id": r["id"]} for r in first if r != oldest]
        with (
            TemporaryDirectory() as folder,
            chdir(folder),
            patch.object(cloud, "configure"),
            patch.object(preload, "inventory", return_value={}),
            patch.object(preload, "audit", return_value=(rows, [], [], [])),
            patch.object(memory, "post", return_value={"results": partial}) as post,
        ):
            output = Path("public/replay.json")
            output.parent.mkdir()
            output.write_text("previous report")
            with self.assertRaisesRegex(SystemExit, oldest["id"]):
                replay.run()
            self.assertEqual(output.read_text(), "previous report")
            self.assertEqual(post.call_count, 1)

    def test_replay_reproduces_every_saved_case(self):
        saved = json.loads(Path("public/replay.json").read_text())
        cases = []
        for vendor in seed.SUPPLIERS:
            rows = [r for r in seed.history() if r["vendor"] == vendor]
            cases.extend(replay.score(rows, {r["id"] for r in rows}))
        self.assertEqual(cases, saved["cases"])

    def test_history_switch_disables_retrieval(self):
        with (
            patch.object(memory, "post") as request,
            patch.object(memory, "GROQ", ""),
            patch.object(memory, "LOCAL", False),
        ):
            self.assertFalse(server.strategy(self.q, seed.history(), False)["trace"])
            request.assert_not_called()
