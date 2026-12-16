# PACT · Supplier negotiation assistant

This is a single-user HackWithHyderabad demonstration. Choose a quote, compare the strategy with memory off and on, edit a counteroffer, simulate the supplier’s response and record the agreed terms. No email is sent and no real purchase is placed.

See [the live walkthrough and methodology](submission/JUDGES.md), [supplementary 58-second test replay](public/PACT-Demo.mp4), [historical results](public/replay.json) and [one-page Hindsight explanation](submission/PACT-Hindsight.pdf).

The 90-second team demo is distributed separately as `PACT-Judges-Cut.mp4`. The shorter in-app replay illustrates separate test runs.

## Start with Groq and Hindsight Cloud

On the configured Mac, double-click Start-Cloud.command in the original pact folder. Keep the Terminal window open. Visit http://127.0.0.1:8733 in Brave. Press Control+C in that window to stop. The page immediately offers a quote-only estimate while the live review runs. Wait for Hindsight and the order references before claiming memory was used. Reviews can take a minute. After 75 seconds the browser stops waiting and offers a retry. If you typed your own draft, the review leaves it intact. Toggling back to the same round can reuse its last successful review for two minutes. Use the refresh icon for a fresh request.

For another installation, extract the ZIP and use Python 3.13. This source archive requires a frontend build using Node 22. Create your own Hindsight bank and obtain a key from each provider. Verify the Groq plan is Free and check that Hindsight has promotional credits with automatic recharging disabled. In the extracted pact folder run the following.

```sh
cp -n .cloud.env.example .cloud.env
chmod 600 .cloud.env
```

Edit .cloud.env privately, filling in both keys and the bank name. Set the two confirmations to yes after checking the accounts. For a new bank, follow the setup below. For an already prepared bank, run bash Start-Cloud.command. The confirmations record your checks. They cannot detect later billing changes or enforce spending caps. Cloud requests consume credits and free-tier allowances. Renew expiring keys in each service, update the private file and restart. Never share this file.

### First run with a new, empty cloud bank

Use separate banks for independent workspaces. Order IDs are stable within a workspace. Do not share a live bank between unrelated installations. For a source checkout or this ZIP, install Node 22 and run `npm ci` followed by `npm run build` in the project directory. The cloud launcher can also build it on the first run.

```sh
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python preload.py
.venv/bin/python preload.py --add 6
```

Check Hindsight billing and run preload.py without arguments again after processing. If there is ample promotional credit and no pending jobs, use `.venv/bin/python preload.py --add 150` to queue the missing records. Recheck until 150 are verified. Existing orders with the same ID, text hash and supplier scope are skipped. Conflicting records stop the import. The account used in the original walkthrough already has all 150. No further preload is necessary there.

```sh
bash Start-Cloud.command
```

Choose **Memory replay** for the recorded test. **Verify bank now** independently checks the current bank. For a new evaluation run `.venv/bin/python replay.py` then `npm ci && npm run build`. The replay uses 20 Hindsight searches. Watching the existing video or viewing the saved report makes no AI requests.

### What the cloud version does

- PACT stores demo records in cloud.sqlite, separate from the offline workspace. Hindsight Cloud remembers comparable purchases and newly recorded deals. It finds relevant orders and explains risks. PACT matches the returned references against its own records before using the prices.
- Groq runs OpenAI's GPT-OSS 120B model to suggest a negotiation approach and a question for your editable draft. In a separate call the supplier selects a firm, moderate, strong or final response. PACT converts that move into a price between the last counter and the lowest valid price for this round. It rejects invalid moves and indicates when it uses rules instead. A failed call shows a warning or a fallback. No draft is sent.
- Use fictional data only. Hindsight receives matching purchase records including notes, and supplier, product and quantity for the review. Groq receives quote details, up to five rounds of prices and tactics, the memory review and up to six matching records. The private budget field and message drafts stay on the Mac. Turning off memory excludes prior orders from the review. Groq still receives the current negotiation, and recording a deal saves the outcome to Hindsight.
- To check both services use `.venv/bin/python verify_cloud.py` from the project folder. This consumes some credits, uses temporary local records and leaves a fictional TEST-PACT-01 in the bank under a separate supplier. The built-in Vertex demonstration is unaffected.

## Start with local AI instead

On an Apple silicon Mac with Python 3.13 and Node 22 or 23 with npm, keep the extracted pact folder together and double-click Start-Pact.command, or run the following in the project folder.

```sh
bash Start-Pact.command
```

The first run needs internet for Python and Node packages, llama.cpp, Qwen3 0.6B Q8 and MiniLM. Allow a few gigabytes of disk space. Optional uv speeds up installation. Later launches reuse the local installation. Open http://127.0.0.1:8732 and look for Local AI · Demo. Click it to see the health checks. Keep the terminal open. Control+C stops the services. If startup fails, see local/db.log, local/model.log, local/memory.log and local/pact.log. Do not run multiple copies. The launcher uses ports 8732, 8741, 8753 and 8754 on localhost.

## What the sample data represents

The app starts with 150 fictional purchases, 20 suppliers and five open quotes. The seeded orders are generated by seed.py. They are not evidence of actual savings. The Memory explorer shows local records. It is not a count of documents stored in Hindsight. Cloud mode queries Hindsight before looking up the returned references in local records. It checks supplier, item and quantity. The newest comparable match sets the target and tactic. The trace links delivery and warranty checks to their sources. Hindsight’s review is reused in memory for identical requests and references. Local imports and new deals may be synced on review. Closing a new deal sends that outcome too. If Hindsight is unavailable, PACT labels the local fallback.

## Demo script

1. Open Vertex Electronics. A fresh copy has a ₹3 crore quote for 500 laptops. If already closed, select it under Negotiations and use New quote for supplier.
2. Turn memory off. Explain that the opening strategy uses a generic 5% target reduction. Show the ₹57,000 target per laptop.
3. Turn memory on. Show the Hindsight label, click PO-004 and explain the 12-day delay on the previous 400-unit order. Wait for the review to finish. Show the new ₹52,900 target, Hindsight’s review and the suggested question from Groq or local Qwen. The actual wording can vary.
4. Simulate a volume commitment. The Groq supplier can choose different counters. The offline rules give ₹53,500 on the initial Vertex offer. Select Record deal, enter a fictional lesson and confirm. The displayed reductions are simulated.
5. Create another quote with identical details. The saved deal now appears in Evidence and becomes the reference price. Repeat with a different product to show the limits of matching.

The sample quotation PDF and example CSV are available under Data sources. Text PDF and pasted message fields must be labeled. Check prices and quantities before saving. Scans, currency conversion, tax adjustments and different product configurations are outside this demo.

## What runs locally

- The React frontend and FastAPI server read the user workspace from pact.sqlite. The seed contains 150 fictional purchases and 20 suppliers. The Memory Explorer lists business records, including those not yet synced.
- Hindsight 1.3.2 retains matched purchase records verbatim with document IDs and a supplier/product tag. New agreements sync immediately. Older records sync on review. MiniLM encodes text for retrieval. PACT accepts recalled IDs only from comparable orders at half to twice the current quantity. Turning memory off excludes history from strategy generation.
- Hindsight Reflect receives relevant evidence and uses Qwen to select a review priority from allowed options. The explanation for that priority is fixed. Qwen then writes the question inserted in the editable draft. This constrained approach limits numerical errors. Always check the draft.
- Arithmetic is explicit. The latest matching close is the reference. A larger order tests a rounded 2% adjustment. The opening offer is about 3% below target. The simulator uses price, quantity and selected tactic. It does not read the draft or determine real supplier behavior.
- PGlite hosts PostgreSQL locally. engine/hindsight_local.py adapts Hindsight's bulk database writes to ordinary inserts for the PGlite socket. This is for a single trusted user and synthetic data. No public hosting, authentication or team isolation. Keep sensitive data out of this demo. The local launcher disables cloud model calls.
- Hindsight data lives in local/pact-memory. This ZIP contains the source, seed generator and setup scripts. It excludes installed packages, weights, secrets and saved user records.

## Offline version verification

With PACT open, run these commands from the project folder.

```sh
node --test test_preview.mjs
.venv/bin/python -m unittest -v
.venv/bin/python verify_live.py
.venv/bin/python evaluate_demo.py
```

The live check uses its own Hindsight bank and temporary SQLite file. It tests a fresh negotiation, the two source orders, local model outputs, supplier response, saving and retrieving a new outcome and applying it to a distinct new quote. The final script measures only programmed simulator rules. For UI development run npm ci and npm run build, then reload the browser. Restart for Python changes.

## Testing and submission

Run the unit tests with Python 3.13 and Node 22. The two commands above for unit tests do not use credits. The cloud verification script uses real services. The public replay contains synthetic outcomes only. For a live demo, follow [the walkthrough](submission/JUDGES.md).
