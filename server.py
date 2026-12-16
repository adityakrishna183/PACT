import sqlite3, json, os, re, csv, io, uuid
from contextlib import contextmanager
from datetime import date
from fastapi import FastAPI, HTTPException, UploadFile, Request
from fastapi.staticfiles import StaticFiles
from starlette.middleware.trustedhost import TrustedHostMiddleware
from pydantic import BaseModel, Field, ValidationError, ConfigDict
from pypdf import PdfReader
import seed, memory, decisions, preload

app = FastAPI()
app.add_middleware(
    TrustedHostMiddleware, allowed_hosts=["127.0.0.1", "localhost", "testserver"]
)


@app.middleware("http")
async def local(request: Request, call_next):
    if request.method == "POST" and request.headers.get("x-pact") != "1":
        from fastapi.responses import JSONResponse

        return JSONResponse({"detail": "Local UI only"}, 403)
    return await call_next(request)


@contextmanager
def store():
    db = sqlite3.connect(os.getenv("PACT_DB", "pact.sqlite"), timeout=10)
    try:
        with db:
            db.execute(
                "create table if not exists state(id integer primary key, body text)"
            )
            db.execute("begin immediate")
            entry = db.execute("select body from state where id=1").fetchone()
            data = (
                json.loads(entry[0])
                if entry
                else {"quotes": seed.initial(), "rows": seed.history().copy()}
            )
            yield data
            db.execute("insert or replace into state values(1,?)", (json.dumps(data),))
    finally:
        db.close()


class Names(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    vendor: str = Field(min_length=2, max_length=85)
    product: str = Field(min_length=2, max_length=100)
    qty: int = Field(gt=0, le=1000000)
    ask: int = Field(gt=0, le=100000000)


class Quote(Names):
    days: int = Field(gt=0, le=999)
    warranty: int = Field(ge=0, le=50)
    budget: int | None = Field(default=None, gt=0, le=10**14)


class Record(Names):
    price: int = Field(gt=0, le=100000000)
    delay: int | None = Field(default=None, ge=0, le=9999)
    note: str = Field(max_length=500)
    tactic: str = Field(min_length=1, max_length=80)
    date: date


class Action(BaseModel):
    action: str
    amount: int = Field(default=0, ge=0, le=100000000)
    tactic: str = Field(default="Price discussion", min_length=1, max_length=80)
    note: str = Field(default="", max_length=500)
    delay: int | None = Field(default=None, ge=0, le=9999)
    revision: int


def lookup(data, key):
    for q in data["quotes"]:
        if q["id"] == key:
            return q
    raise HTTPException(404, "Quote not found")


@app.get("/api/state")
def state():
    with store() as data:
        return dict(
            **data, live=memory.LIVE, groq=bool(memory.GROQ), localAI=memory.LOCAL
        )


@app.get("/api/services")
def services():
    return dict(
        release=2,
        local=memory.LOCAL,
        cloud=bool(memory.KEY and memory.GROQ and not memory.LOCAL),
        hindsight=memory.online(memory.URL) if memory.LOCAL else None,
        hindsightCloudConfigured=bool(memory.KEY and not memory.LOCAL),
        groqConfigured=bool(memory.GROQ),
        qwen=memory.LOCAL and memory.online(memory.QWEN),
    )


def next_id(data):
    return 1 + max(
        [150]
        + [
            int(q["id"][4:])
            for q in data["quotes"] + data["rows"]
            if re.fullmatch(r"NEG-[0-9]+", q["id"])
        ]
    )


@app.post("/api/coverage")
def coverage():
    if not memory.KEY:
        raise HTTPException(400, "Cloud memory is not configured.")
    try:
        docs = preload.inventory(memory)
        confirmed, waiting, absent, conflicts = preload.audit(docs)
        return dict(
            verified=len(confirmed),
            total=len(seed.history()),
            waiting=len(waiting),
            missing=len(absent),
            conflicts=len(conflicts),
        )
    except (memory.httpx.HTTPError, ValueError, KeyError, TypeError, AttributeError):
        raise HTTPException(503, "Could not check the bank. Try again later.")


@app.post("/api/new")
def new(q: Quote):
    if problem := decisions.budget_error(q.qty, q.budget):
        raise HTTPException(422, problem)
    with store() as data:
        n = seed.quote(next_id(data), q.vendor, q.product, q.qty, q.ask)
        n.update(q.model_dump())
        data["quotes"].insert(0, n)
        return n


def strategy(q, rows, on):
    # Earlier versions could store a quote with less than ₹1 per unit.
    if problem := decisions.budget_error(q["qty"], q["budget"]):
        raise HTTPException(422, problem)
    hits, source, reflection, warn = (
        memory.recall(q, rows) if on else ([], "Memory off", "", "")
    )
    guide = decisions.prices(q, hits)
    advice, question = memory.advise(q, hits, reflection)
    if memory.LOCAL:
        try:
            question = memory.draft_question(q, reflection)
        except (
            memory.httpx.HTTPError,
            KeyError,
            ValueError,
            AttributeError,
            TypeError,
            IndexError,
        ):
            warn += " The local model could not supply a checked question. Review the template."
    return dict(
        question=question,
        hits=hits,
        source=source,
        reflection=reflection,
        warn=warn,
        **guide,
        advice=advice,
        baseline=decisions.prices(q, []),
        trace=decisions.reasons(q, hits),
    )


@app.post("/api/strategy/{key}")
def plan(key: str, on: bool = True):
    with store() as data:
        q = lookup(data, key)
    return strategy(q, data["rows"], on)


def simulate(q, a):
    # Seller rules are private to this function; the buyer never receives them.
    rules = [
        "Volume commitment",
        "Extended warranty",
        "Early payment",
        "Quarter-end order",
        "Bundled freight",
    ]
    index = seed.SUPPLIERS.index(q["vendor"]) if q["vendor"] in seed.SUPPLIERS else 2
    preferred = rules[index % 5]
    matched = a.tactic == preferred and (
        preferred != "Volume commitment" or q["qty"] >= 100
    )
    floor = max(1, round(q["ask"] * (0.89166667 if matched else 0.95)))
    previous = q["events"][-1]["reply"] if q["events"] else q["ask"]
    if not 0 < a.amount <= previous:
        raise HTTPException(
            400, "Offer must be positive and no higher than the current quote."
        )
    minimum = min(previous, max(floor, a.amount))
    decision = memory.supplier(q, a.amount, a.tactic, minimum, previous, preferred)
    reply, follow_up, move = decision or (minimum, "", "")

    return dict(
        seller="Groq" if decision else "Rules",
        followUp=follow_up,
        move=move,
        offer=a.amount,
        reply=reply,
        tactic=a.tactic,
        note=a.note,
        accepted=reply == a.amount,
    )


@app.post("/api/action/{key}")
def update(key: str, a: Action):
    if a.action == "offer":
        with store() as data:
            quote = lookup(data, key)
            if quote["closed"] or a.revision != len(quote["events"]):
                raise HTTPException(
                    409, "The negotiation changed. Refresh before continuing."
                )
            if quote["budget"] and a.amount * quote["qty"] > quote["budget"]:
                raise HTTPException(400, "This offer exceeds your total budget.")
        # Never hold SQLite's write lock across a supplier request.
        event = simulate(quote, a)
    with store() as data:
        q = lookup(data, key)
        if q["closed"] or a.revision != len(q["events"]):
            raise HTTPException(
                409, "The negotiation changed. Refresh before continuing."
            )
        if a.action == "offer":
            q["events"].append(event)
        elif a.action == "close" and q["events"]:
            e = q["events"][-1]
            if q["budget"] and e["reply"] * q["qty"] > q["budget"]:
                raise HTTPException(
                    400, "Supplier price exceeds budget. Continue negotiating."
                )
            summary = " ".join(
                f"{v['tactic']} at {v['offer']}: supplier replied {v['reply']}."
                for v in q["events"]
            )
            data["rows"].insert(
                0,
                dict(
                    id=key,
                    **{k: q[k] for k in ("vendor", "product", "ask", "qty")},
                    price=e["reply"],
                    delay=a.delay,
                    date=str(date.today()),
                    note=(a.note + " " + summary)[:1500],
                    tactic=e["tactic"],
                ),
            )
            q["closed"] = True
        else:
            raise HTTPException(400, "Run a simulation first.")
    if a.action == "close" and memory.LIVE:
        try:
            memory.retain(q, [data["rows"][0]])
            q["synced"] = True
        except (
            memory.httpx.HTTPError,
            ValueError,
            KeyError,
            TypeError,
            AttributeError,
        ):
            q["synced"] = False
    return q


@app.post("/api/import")
def upload(file: UploadFile):
    blob = file.file.read(4000001)
    if len(blob) > 4000000:
        raise HTTPException(400, "Please use a file under 4 MB.")
    if file.filename.lower().endswith(".csv"):
        try:
            parsed = []
            for r in csv.DictReader(io.StringIO(blob.decode("utf-8-sig"))):
                if not r.get("delay"):
                    r["delay"] = None
                row = Record(**r).model_dump(mode="json")
                if row["price"] > row["ask"] or len(parsed) >= 500:
                    raise ValueError()
                parsed.append(row)
            if not parsed:
                raise ValueError()
        except (ValueError, ValidationError, csv.Error, TypeError):
            raise HTTPException(
                400,
                "Check CSV headings, dates, prices and quantities. Maximum 500 rows.",
            )
        with store() as data:
            seen = {tuple(r[k] for k in parsed[0]) for r in data["rows"]}
            count = 0
            for row in parsed:
                if tuple(row.values()) not in seen:
                    seen.add(tuple(row.values()))
                    data["rows"].insert(0, dict(row, id="IMP-" + uuid.uuid4().hex[:10]))
                    count += 1
            return {"count": count}
    try:
        pdf = PdfReader(io.BytesIO(blob))
        return {
            "text": "\n".join(p.extract_text() or "" for p in pdf.pages[:5])[:15000]
        }
    except Exception:
        raise HTTPException(400, "Use a readable, unencrypted PDF.")


if os.path.isdir("dist"):
    app.mount("/", StaticFiles(directory="dist", html=True))
