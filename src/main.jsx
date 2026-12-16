import { createRecordSync } from "./records.mjs";
import { Replay, Trace } from "./Replay.jsx";
import React, { useState as use, useEffect, useRef } from "react";
import { budgetTooSmall, offerLimit, quotePreview } from "./preview.mjs";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/inter/index.css";
import "./style.css";
import {
  LayoutDashboard,
  Handshake,
  Building2,
  BrainCircuit,
  CloudUpload,
  Plus,
  ChevronRight,
  ArrowUpRight,
  ArrowRight,
  ArrowDownRight,
  ChevronDown,
  PanelLeft,
  Activity,
  Search,
  CalendarDays,
  Check,
  FileText,
  Clock3,
  X,
  Boxes,
  TrendingDown,
  Settings2,
  History,
  AlertTriangle,
  Truck,
  Lightbulb,
  Network,
  IndianRupee,
  BookOpen,
  Laptop,
  Database,
  ArrowLeft,
  Copy,
  Send,
  RefreshCw,
  ShieldCheck,
  LoaderCircle,
  CheckCircle2,
  Scale,
  Upload,
  ArrowDownToLine,
} from "lucide-react";
const money = (n) => "₹" + Number(n).toLocaleString("en-IN"),
  short = (n) =>
    n >= 1e7
      ? "₹" + +(n / 1e7).toFixed(2) + " Cr"
      : n >= 1e5
        ? "₹" + +(n / 1e5).toFixed(2) + " L"
        : money(n);
const sum = (rows, fn) => rows.reduce((s, r) => s + fn(r), 0),
  saving = (r) => (r.ask - r.price) * r.qty;
const date = (s) =>
  new Date(s + "T12:00:00").toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
const nav = [
  ["Overview", LayoutDashboard],
  ["Negotiations", Handshake],
  ["Suppliers", Building2],
  ["Memory explorer", BookOpen],
  ["Data sources", Database],
  ["Memory replay", Activity],
];
const tactics = [
  "Volume commitment",
  "Early payment",
  "Extended warranty",
  "Competing quote",
  "Bundled freight",
  "Fixed delivery date",
  "Quarter-end order",
  "Price discussion",
];
const amt = (q) => q.events.at(-1)?.reply || q.ask;
async function api(path, body, signal) {
  const r = await fetch(
    "/api/" + path,
    body === undefined
      ? { signal }
      : {
          method: "POST",
          signal,
          headers: {
            "X-Pact": "1",
            ...(body instanceof FormData
              ? {}
              : { "Content-Type": "application/json" }),
          },
          body: body instanceof FormData ? body : JSON.stringify(body),
        },
  );
  const j = await r.json();
  if (!r.ok)
    throw Error(
      typeof j.detail === "string"
        ? j.detail
        : "Check each field and use whole numbers.",
    );
  return j;
}
function Logo() {
  return (
    <div className="logo">
      <svg width="34" height="34" viewBox="0 0 32 32">
        <path fill="#184b40" d="M3 6L14 0h11l5 6-6 6H11v13l-8 5z" />
        <path fill="#8da790" d="M13 14h11l6-6v8l-7 6H13z" />
      </svg>
      PACT
    </div>
  );
}
function Avatar({ name }) {
  return (
    <b className={"avatar t" + (name.charCodeAt(0) % 5)}>
      {name
        .split(" ")
        .slice(0, 2)
        .map((s) => s[0])
        .join("")}
    </b>
  );
}
function Title({ title, sub, children }) {
  return (
    <div className="flex items-center justify-between gap-3 flex-wrap pagehead">
      <div>
        <h1>{title}</h1>
        <p>{sub}</p>
      </div>
      {children}
    </div>
  );
}
function SearchBox({ v, set, placeholder }) {
  return (
    <div className="search">
      <Search />
      <input
        placeholder={placeholder}
        value={v}
        onChange={(e) => set(e.target.value)}
      />
    </div>
  );
}
function Modal({ title, close, children }) {
  useEffect(() => {
    const fn = (e) => e.key === "Escape" && close();
    window.addEventListener("keydown", fn);
    return () => window.removeEventListener("keydown", fn);
  }, []);
  return (
    <div
      className="overlay"
      onMouseDown={(e) => e.target === e.currentTarget && close()}
    >
      <section role="dialog" aria-modal="true" aria-label={title}>
        <div className="between">
          <h2>{title}</h2>
          <button aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </section>
    </div>
  );
}
function Empty({ children }) {
  return <p className="py-8 text-center">{children}</p>;
}
function Evidence({ r, open }) {
  return (
    <button className="evidence" onClick={() => open(r)}>
      <div className="between">
        <strong>{r.tactic}</strong>
        <small>{r.id} ↗</small>
      </div>
      <p>{r.note}</p>
      <small>
        {date(r.date)} · {r.qty} units · {money(r.price)} each
      </small>
    </button>
  );
}
function Metric({ label, value, sub, go }) {
  return (
    <button className="metric" onClick={go}>
      <span>{label}</span>
      <strong>{value}</strong>
      <small>{sub}</small>
    </button>
  );
}
function Graph({ rows }) {
  const [n, set] = use(6),
    [hover, show] = use(null);
  const latest = rows.reduce((l, r) => (r.date > l ? r.date : l), "");
  const m = Array.from({ length: n }, (_, i) => {
    let d = new Date(latest + "T12:00:00");
    d.setDate(1);
    d.setMonth(d.getMonth() + i + 1 - n);
    let rs = rows.filter((r) => r.date.startsWith(d.toISOString().slice(0, 7)));
    return {
      name: d.toLocaleString("en", { month: "short" }),
      ask: sum(rs, (r) => r.ask * r.qty),
      paid: sum(rs, (r) => r.price * r.qty),
    };
  });
  const max = Math.max(1, ...m.map((v) => v.ask)),
    unit = max > 2e7 ? 1e7 : 1e5,
    top = Math.ceil(max / 4 / unit) * 4 * unit;
  const x = (i) => 56 + (i * 520) / (n - 1),
    y = (v) => 171 - (v * 155) / top;
  function line(key) {
    return m
      .map((d, i) =>
        i
          ? "C" +
            (x(i) + x(i - 1)) / 2 +
            " " +
            y(m[i - 1][key]) +
            " " +
            (x(i) + x(i - 1)) / 2 +
            " " +
            y(d[key]) +
            " " +
            x(i) +
            " " +
            y(d[key])
          : "M" + x(i) + " " + y(d[key]),
      )
      .join(" ");
  }
  return (
    <section className="card graph">
      <div className="between">
        <h2>Purchase trends</h2>
        <select
          aria-label="Months"
          value={n}
          onChange={(e) => {
            show(null);
            set(+e.target.value);
          }}
        >
          <option value={6}>Last 6 months</option>
          <option value={12}>Last 12 months</option>
        </select>
      </div>
      <div className="legend">
        <span>Quoted value</span>
        <span>Final spend</span>
      </div>
      <div className="relative">
        <svg
          viewBox="0 0 600 207"
          onMouseLeave={() => show(null)}
          className="plot"
        >
          {[0, 1, 2, 3, 4].map((i) => (
            <g key={i}>
              <text x="1" y={y((top * i) / 4) + 4}>
                {i ? short((top * i) / 4) : "₹0"}
              </text>
              <path
                d={"M56 " + y((top * i) / 4) + "H580"}
                stroke="#e3e4dc"
                strokeDasharray="4 4"
              />
            </g>
          ))}
          <path
            d={line("ask")}
            fill="none"
            stroke="#b39b77"
            strokeWidth="2"
            strokeDasharray="5 4"
          />
          <path
            d={line("paid")}
            fill="none"
            stroke="#22644e"
            strokeWidth="2.4"
          />
          {m.map((d, i) => (
            <g key={i}>
              <circle
                cx={x(i)}
                cy={y(d.paid)}
                r="3.4"
                stroke="#22644e"
                strokeWidth="2.2"
                fill="white"
              />
              <text x={x(i)} y="197" textAnchor="middle">
                {d.name}
              </text>
              <rect
                x={x(i) - 24}
                width="48"
                height="200"
                fill="transparent"
                onMouseEnter={() => show(i)}
              />
            </g>
          ))}
        </svg>
        {m[hover] && (
          <div
            className="tip"
            style={{ left: Math.min(65, (hover / n) * 100) + "%" }}
          >
            {m[hover].name} · Quoted {money(m[hover].ask)}
            <br />
            Final {money(m[hover].paid)}
          </div>
        )}
      </div>
    </section>
  );
}
function Table({ list, open }) {
  return (
    <div className="tablewrap">
      <table>
        <thead>
          <tr>
            {["Supplier", "Item", "Order value", "Status", ""].map((t) => (
              <th key={t}>{t}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {list.map((q) => (
            <tr key={q.id} onClick={() => open(q)}>
              <td>
                <button>
                  <Avatar name={q.vendor} />
                  {q.vendor}
                </button>
              </td>
              <td>
                {q.product} <small> × {q.qty}</small>
              </td>
              <td>
                <strong>{money(amt(q) * q.qty)}</strong>
              </td>
              <td>
                <span
                  className={
                    "pill " +
                    (q.closed ? "green" : q.events.length ? "yellow" : "blue")
                  }
                >
                  {q.closed
                    ? "Closed"
                    : q.events.length
                      ? "In discussion"
                      : "New quote"}
                </span>
              </td>
              <td>
                <ChevronRight />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {!list.length && <Empty>No matching negotiations.</Empty>}
    </div>
  );
}
function Home({ rows, active, vendors, go, open, inspect, showVendor, start }) {
  const saved = sum(rows, saving),
    gross = sum(rows, (r) => r.ask * r.qty);
  const late = rows
      .filter((r) => r.delay > 0)
      .sort((a, b) => b.delay - a.delay)[0],
    best = [...rows].sort((a, b) => saving(b) - saving(a))[0],
    recent = rows[0];
  return (
    <>
      <Title
        title="Procurement overview"
        sub={
          recent ? "Latest order recorded on " + date(recent.date) : undefined
        }
      >
        {start}
      </Title>
      <div className="metrics card">
        <Metric
          label="Open negotiations"
          value={active.length}
          sub={short(sum(active, (q) => amt(q) * q.qty)) + " under review"}
          go={() => go(1)}
        />
        <Metric
          label="Total spend"
          value={short(gross - saved)}
          sub={rows.length + " completed orders"}
          go={() => go(3)}
        />
        <Metric
          label="Negotiated savings"
          value={short(saved)}
          sub={((100 * saved) / gross).toFixed(1) + "% below initial quotes"}
          go={() => go(3)}
        />
        <Metric
          label="Suppliers"
          value={vendors.length}
          sub={new Set(active.map((q) => q.vendor)).size + " with open quotes"}
          go={() => go(2)}
        />
      </div>
      <div className="twocol">
        <Graph rows={rows} />
        <section className="card signals">
          <div className="between">
            <h2>Supplier notes</h2>
            <button aria-label="View memory" onClick={() => go(3)}>
              <ArrowUpRight />
            </button>
          </div>
          {[
            [
              Truck,
              "Longest delay",
              late.vendor +
                " delivered " +
                late.delay +
                " days late on " +
                late.id +
                ".",
              late,
              4,
            ],
            [
              TrendingDown,
              "Biggest reduction",
              best.vendor +
                " agreed to " +
                short(saving(best)) +
                " below the initial quote.",
              best,
              2,
            ],
            [
              History,
              "Latest agreement",
              recent.vendor +
                " · " +
                recent.tactic +
                " at " +
                money(recent.price) +
                " per unit.",
              recent,
              1,
            ],
          ].map(([Icon, t, s, r, i]) => (
            <button
              className={"signal t" + i}
              key={t}
              onClick={() => inspect(r)}
            >
              <Icon className="note-icon" />
              <div>
                <strong>{t}</strong>
                <p>{s}</p>
              </div>
              <ChevronRight />
            </button>
          ))}
        </section>
      </div>
      <section className="card flush active">
        <div className="between">
          <h2>Active negotiations</h2>
          <button className="link" onClick={() => go(1)}>
            View all <ArrowRight />
          </button>
        </div>
        <Table list={active.slice(0, 5)} open={open} />
      </section>
    </>
  );
}
function Directory({
  page,
  active,
  rows,
  quotes,
  vendors,
  open,
  inspect,
  showVendor,
  start,
}) {
  const [query, set] = use(""),
    [filter, tab] = use("All");
  const match = (r) =>
    Object.values(r).join(" ").toLowerCase().includes(query.toLowerCase());
  return (
    <>
      <Title
        title={nav[page][0]}
        sub={
          [
            "",
            active.length +
              " open · " +
              (quotes.length - active.length) +
              " closed",
            vendors.length + " suppliers in your directory",
            "Find a past order by supplier, product or order number.",
          ][page]
        }
      >
        {start}
      </Title>
      <div className="between">
        <SearchBox
          v={query}
          set={set}
          placeholder={
            page === 2 ? "Search suppliers…" : "Search by supplier, item or ID…"
          }
        />
        {page === 1 && (
          <select value={filter} onChange={(e) => tab(e.target.value)}>
            {["All", "Open", "Closed"].map((f) => (
              <option key={f}>{f}</option>
            ))}
          </select>
        )}
      </div>
      {page === 1 ? (
        <div className="card flush">
          <Table
            list={quotes.filter(
              (q) =>
                match(q) &&
                (filter === "All" || (filter === "Closed") === q.closed),
            )}
            open={open}
          />
        </div>
      ) : page === 2 ? (
        <div className="gridlist">
          {vendors
            .filter((v) => match({ v }))
            .map((v) => {
              let rs = rows.filter((r) => r.vendor === v);
              return (
                <button
                  key={v}
                  className="card supplier"
                  onClick={() => showVendor(v)}
                >
                  <Avatar name={v} />
                  <h2>{v}</h2>
                  <p>
                    {rs.length} orders ·{" "}
                    {short(sum(rs, (r) => r.price * r.qty))} spent
                  </p>
                  <span className="link">
                    View history <ArrowRight />
                  </span>
                </button>
              );
            })}
        </div>
      ) : (
        <div className="card">
          <h2>{rows.filter(match).length} purchase records</h2>
          {rows.filter(match).map((r) => (
            <button key={r.id} className="record" onClick={() => inspect(r)}>
              <Avatar name={r.vendor} />
              <div>
                <strong>
                  {r.vendor} · {r.product}
                </strong>
                <p>
                  {r.tactic} · {money(r.price)} / unit · {r.id}
                </p>
              </div>
              <small>{date(r.date)}</small>
              <ChevronRight />
            </button>
          ))}
        </div>
      )}
    </>
  );
}
function NewQuote({ create, close, prefill }) {
  const [form, set] = use({
      vendor: prefill?.vendor || "",
      product: prefill?.product || "",
      qty: prefill?.qty || "",
      ask: prefill?.ask || "",
      days: 30,
      warranty: 1,
      budget: "",
    }),
    [raw, text] = use(""),
    [msg, say] = use(""),
    [busy, wait] = use(false);
  const invalidBudget = budgetTooSmall(form);
  function parse(s) {
    text(s);
    const find = (re) => s.match(re)?.[1]?.trim() || "";
    const num = (re) => find(re).replaceAll(",", "");
    set({
      ...form,
      vendor: find(/(?:supplier|vendor)\s*[:=-]\s*([^\n]+)/i),
      product: find(/(?:item|product)\s*[:=-]\s*([^\n]+)/i),
      ask: num(
        /(?:unit price|price per unit)\s*[:=-]?\s*(?:₹|INR|Rs\.?)?\s*([\d,]+)/i,
      ),
      qty: num(/(?:qty|quantity)\s*[:=-]?\s*([\d,]+)/i),
      days: num(/delivery\s*[:=-]?\s*(\d+)/i),
      warranty: num(/warranty\s*[:=-]?\s*(\d+)/i),
    });
    say(
      s.trim()
        ? "Review all extracted fields before saving."
        : "No readable text. Please enter the details manually.",
    );
  }
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (invalidBudget) return;
        wait(true);
        try {
          await create({ ...form, budget: form.budget || null });
        } catch (e) {
          say(e.message);
        } finally {
          wait(false);
        }
      }}
    >
      <div className="between my-4">
        <label className="btn">
          <Upload /> Upload PDF
          <input
            type="file"
            accept=".pdf"
            hidden
            onChange={async (e) => {
              if (!e.target.files[0]) return;
              let b = new FormData();
              b.append("file", e.target.files[0]);
              try {
                parse((await api("import", b)).text);
              } catch (e) {
                say(e.message);
              }
            }}
          />
        </label>
        <a href="/quotation.pdf" download>
          Sample PDF ↓
        </a>
      </div>
      <details>
        <summary>Paste a quotation email</summary>
        <textarea
          value={raw}
          onChange={(e) => text(e.target.value)}
          placeholder={
            "Supplier: Vertex Electronics\nProduct: Business Laptop Pro 14\nUnit price: INR 60,000\nQuantity: 500"
          }
        />
        <button type="button" className="link" onClick={() => parse(raw)}>
          Extract fields
        </button>
      </details>
      <div className="fields">
        {Object.entries({
          vendor: "Supplier",
          product: "Product",
          qty: "Quantity",
          ask: "Unit price (₹)",
          days: "Delivery (days)",
          warranty: "Warranty (years)",
          budget: "Private total budget (₹, optional)",
        }).map(([k, v], i) => (
          <label key={k}>
            {v}
            <input
              type={i < 2 ? "text" : "number"}
              min={
                k === "warranty"
                  ? 0
                  : k === "budget"
                    ? Number(form.qty) || 1
                    : 1
              }
              aria-invalid={k === "budget" && invalidBudget}
              aria-describedby={
                k === "budget" && invalidBudget ? "budget-hint" : undefined
              }
              required={k !== "budget"}
              value={form[k]}
              onChange={(e) => set({ ...form, [k]: e.target.value })}
            />
          </label>
        ))}
      </div>
      {invalidBudget ? (
        <p className="notice" id="budget-hint" role="alert">
          For {form.qty} units, enter at least {money(form.qty)} (₹1 per unit)
          or leave the budget blank.
        </p>
      ) : (
        <p>
          {msg || "Use fictional, comparable pre-tax INR quotes in this demo."}
        </p>
      )}
      <div className="between mt-5">
        <strong>{money(form.ask * form.qty)}</strong>
        <button className="primary" disabled={busy || invalidBudget}>
          Review strategy <ArrowRight />
        </button>
      </div>
    </form>
  );
}
function Workspace({ q, inspect, applyReceipt, go, repeat, live, groq }) {
  const [on, toggle] = use(true),
    [s, set] = use(null),
    [offer, price] = use(""),
    [tactic, choose] = use(""),
    [draft, edit] = use(""),
    [msg, say] = use(""),
    [pending, wait] = use(false),
    [count, inc] = use(0),
    [closing, close] = use(false);
  const dirty = useRef(false);
  const reviews = useRef(new Map());
  const [reviewing, setReviewing] = use(false);
  const last = q.events.at(-1),
    current = amt(q),
    limit = offerLimit(q),
    invalidBudget = budgetTooSmall(q);
  function letter(n, t, question = s?.question) {
    return (
      "Dear " +
      q.vendor +
      ",\n\nThank you for your quotation. Could you consider " +
      money(n) +
      " per unit for " +
      q.qty +
      " × " +
      q.product +
      "? " +
      ({
        "Volume commitment":
          "Would a firm volume commitment help secure this rate?",
        "Early payment": "Would an earlier payment date improve the price?",
        "Extended warranty": "Can you include an extra year of warranty?",
        "Competing quote":
          "Could you review your pricing against alternative suppliers?",
        "Bundled freight": "Can you include freight?",
        "Fixed delivery date": "Can you commit to a firm delivery date?",
        "Quarter-end order":
          "Would placing the order before quarter end improve terms?",
      }[t] || "") +
      (question
        ? " " + question
        : " Please confirm the price, delivery schedule and warranty in writing.") +
      "\n\nNexora Purchasing"
    );
  }
  useEffect(() => {
    if (q.closed || invalidBudget) return;
    const revision = q.events.length;
    const cacheKey = [revision, on, count].join("/");
    const recent = reviews.current.get(cacheKey);
    const controller = new AbortController();
    let active = true;
    if (dirty.current !== revision) dirty.current = false;
    function show(result) {
      set(result);
      if (dirty.current !== false) return;
      const n = last ? result.target : result.opening;
      price(n);
      choose(result.tactic);
      edit(letter(n, result.tactic, result.question));
    }
    say("");
    if (recent && Date.now() - recent.time < 120000) {
      show({ ...recent.result, cached: true });
      setReviewing(false);
      return;
    }
    show(quotePreview(q, on));
    setReviewing(true);
    const timer = setTimeout(() => controller.abort(), 75000);
    api("strategy/" + q.id + "?on=" + on, {}, controller.signal)
      .then((a) => {
        if (!active) return;
        if (!a.warn && !a.advice?.includes("unavailable")) {
          reviews.current.set(cacheKey, { result: a, time: Date.now() });
        }
        show(a);
      })
      .catch((e) => {
        if (!active) return;
        const why =
          e.name === "AbortError"
            ? "The AI review took too long."
            : "Could not load the review.";
        set({
          ...quotePreview(q, on),
          warn:
            why +
            " You can still edit and simulate your offer. Refresh the strategy to retry.",
        });
      })
      .finally(() => {
        clearTimeout(timer);
        if (active) setReviewing(false);
      });
    return () => {
      active = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [q.id, q.events.length, on, count, q.closed, invalidBudget]);
  async function act(action, extra = {}) {
    wait(true);
    say("");
    try {
      const receipt = await api("action/" + q.id, {
        action,
        revision: q.events.length,
        ...extra,
      });
      close(false);
      void applyReceipt(receipt);
      if (action === "close")
        say(
          receipt.synced === true
            ? "Hindsight saved " +
                q.id +
                ". Open a new quote to recall this agreement."
            : receipt.synced === false
              ? "Hindsight unavailable. Saved locally and ready for retry on next review."
              : "Saved locally.",
        );
    } catch (e) {
      say(e.message);
    } finally {
      wait(false);
    }
  }
  if (!q.closed && invalidBudget)
    return (
      <>
        <button className="link" onClick={() => go(1)}>
          <ArrowLeft /> Negotiations / {q.id}
        </button>
        <h1>{q.vendor}</h1>
        <p className="notice" role="alert">
          This quote needs at least {money(q.qty)} for {q.qty} units. Start a
          new quote with a higher budget or leave it blank.
        </p>
        <button className="primary" onClick={() => repeat(q)}>
          New quote for supplier
        </button>
      </>
    );
  const ref = s?.hits[0],
    late = s?.hits.filter((r) => r.delay > 0) || [];
  return (
    <>
      <button className="link" onClick={() => go(1)}>
        <ArrowLeft /> Negotiations / {q.id}
      </button>
      <Title
        title={q.vendor}
        sub={
          q.product +
          " · " +
          q.qty +
          " units · " +
          q.days +
          " days delivery · " +
          q.warranty +
          " yr warranty"
        }
      >
        {q.closed ? (
          <button className="primary" onClick={() => repeat(q)}>
            New quote for supplier <Plus />
          </button>
        ) : (
          <button
            className={"switch " + (on ? "enabled" : "")}
            role="switch"
            aria-checked={on}
            onClick={() => {
              set(null);
              toggle(!on);
            }}
          >
            Memory {on ? "on" : "off"} <i />
          </button>
        )}
      </Title>
      <section className="card values">
        {[
          ["Initial price / unit", money(q.ask)],
          ["Current price / unit", money(current)],
          ["Order value", money(current * q.qty)],
          [
            q.closed ? "Negotiated reduction" : "Reduction so far",
            money((q.ask - current) * q.qty),
          ],
        ].map(([k, v]) => (
          <div key={k}>
            <p>{k}</p>
            <h2>{v}</h2>
          </div>
        ))}
      </section>
      {msg && <div className="notice">{msg}</div>}
      <div className="workspace">
        <div className="stack">
          <section className="card">
            <div className="between">
              <h2>
                <Handshake /> Negotiation room
              </h2>
              <span className="pill blue">
                {q.closed ? "Completed" : "Simulator"}
              </span>
            </div>
            <div className="bubble">
              <strong>{q.vendor}</strong>
              <p>
                We can supply {q.qty} units at {money(q.ask)} each with delivery
                in {q.days} days.
              </p>
            </div>
            {q.events.map((e, i) => (
              <React.Fragment key={i}>
                <div className="bubble mine">
                  <strong>Buyer · {e.tactic}</strong>
                  <p>{e.note || money(e.offer)}</p>
                  <small>Structured offer · {money(e.offer)} per unit</small>
                </div>
                <div className="bubble">
                  <strong>{q.vendor}</strong>
                  <small>
                    {" "}
                    ·{" "}
                    {e.seller === "Groq"
                      ? "Groq supplier"
                      : e.seller === "Rules" && groq
                        ? "AI unavailable · rule fallback"
                        : "Rule simulator"}
                  </small>
                  <p>
                    {e.accepted ? "We can accept" : "Our revised offer is"}{" "}
                    {money(e.reply)} per unit for {q.qty} units. Other terms
                    remain unconfirmed.
                  </p>
                  {e.followUp && <p>{e.followUp}</p>}
                </div>
              </React.Fragment>
            ))}
            {q.closed ? (
              <div className="notice green">
                Deal recorded. Start another comparable quote to see how this
                outcome changes the strategy.
              </div>
            ) : (
              s && (
                <>
                  <div className="fields">
                    <label>
                      Offer / unit (₹)
                      <input
                        type="number"
                        min={1}
                        max={limit}
                        value={offer}
                        onChange={(e) => {
                          dirty.current = q.events.length;
                          price(e.target.value);
                          edit(letter(e.target.value, tactic));
                        }}
                      />
                    </label>
                    <label>
                      Strategy
                      <select
                        value={tactic}
                        onChange={(e) => {
                          dirty.current = q.events.length;
                          choose(e.target.value);
                          edit(letter(offer, e.target.value));
                        }}
                      >
                        {[...new Set([...tactics, tactic])].map((t) => (
                          <option key={t}>{t}</option>
                        ))}
                      </select>
                    </label>
                  </div>
                  {+offer > limit && (
                    <p role="alert" className="notice">
                      The maximum offer is {money(limit)} per unit
                      {limit < current
                        ? " within your budget"
                        : " at the current price"}
                      .
                    </p>
                  )}
                  {last && current > limit && (
                    <p className="hint">
                      The supplier’s price is over budget. Negotiate further
                      before recording this deal.
                    </p>
                  )}
                  <label>
                    Counteroffer draft
                    <textarea
                      rows="6"
                      value={draft}
                      maxLength={500}
                      onChange={(e) => {
                        dirty.current = q.events.length;
                        edit(e.target.value);
                      }}
                    />
                  </label>
                  <p className="hint">
                    The simulation uses the price and strategy fields. No email
                    is sent.
                  </p>
                  <div className="flex flex-wrap gap-2 mt-4">
                    <button
                      className="primary"
                      disabled={
                        pending ||
                        !Number.isInteger(+offer) ||
                        +offer < 1 ||
                        +offer > limit
                      }
                      onClick={() =>
                        act("offer", { amount: +offer, tactic, note: draft })
                      }
                    >
                      <Send />
                      {pending ? "Waiting for supplier…" : "Simulate offer"}
                    </button>
                    {last && (
                      <button
                        className="btn"
                        disabled={pending || current > limit}
                        onClick={() => close(true)}
                      >
                        Record deal
                      </button>
                    )}
                    <button
                      className="btn"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(draft);
                          say("Draft copied.");
                        } catch {
                          say("Select and copy the draft manually.");
                        }
                      }}
                    >
                      <Copy />
                      Copy
                    </button>
                  </div>
                </>
              )
            )}
          </section>
        </div>
        <div className="stack">
          {q.closed ? (
            <section className="card">
              <h2>
                <CheckCircle2 /> Outcome saved
              </h2>
              <p className="my-4">
                The final unit price, strategy and supplier replies are in your
                purchase records.
              </p>
              <button className="link" onClick={() => go(3)}>
                Explore records <ArrowRight />
              </button>
            </section>
          ) : !s ? (
            <section className="card">
              {msg ? (
                <button className="btn" onClick={() => inc(count + 1)}>
                  Retry
                </button>
              ) : (
                <h2>
                  <LoaderCircle className="animate-spin" />
                  {groq
                    ? on
                      ? "Checking past orders with Hindsight and preparing Groq advice…"
                      : "Reviewing this quote with Groq…"
                    : "Reviewing the quote…"}
                </h2>
              )}
            </section>
          ) : (
            <>
              <section className="card strategy">
                <div className="between">
                  <h2>
                    <Lightbulb /> Buyer strategy
                  </h2>
                  <small>{s.source}</small>
                </div>
                {reviewing && (
                  <p role="status" className="notice">
                    {on && live
                      ? "Checking past orders with Hindsight. "
                      : "Preparing advice. "}
                    You can edit or simulate now. Your changes will be kept.
                  </p>
                )}
                {s.cached && (
                  <small>
                    Recent review for this round. Refresh for a new review.
                  </small>
                )}
                {s.warn && <div className="notice">{s.warn}</div>}
                <div className="pair">
                  <div>
                    Opening offer<h2>{money(s.opening)}</h2>
                  </div>
                  <div>
                    Target per unit<h2>{money(s.target)}</h2>
                  </div>
                </div>
                <strong>
                  {money((q.ask - s.target) * q.qty)} potential reduction
                </strong>
                <p className="my-2">
                  {ref
                    ? "Try " +
                      s.tactic.toLowerCase() +
                      ". " +
                      ref.id +
                      " closed at " +
                      money(ref.price) +
                      " for " +
                      ref.qty +
                      " units. " +
                      (q.qty > ref.qty
                        ? "Test a 2% volume adjustment."
                        : "Use that close as a reference.")
                    : (s.preview && on
                        ? "Based on this quote alone. "
                        : on
                          ? "No comparable orders returned. "
                          : "History excluded. ") +
                      "Use a generic 5% reduction as a starting point."}
                </p>
                <small>
                  Calculated guide only. Opening is about 3% below target. Check
                  specifications and terms.
                  {q.budget ? " Private budget " + money(q.budget) + "." : ""}
                </small>
                {late.length > 0 && (
                  <div className="notice">
                    {late.length} of {s.hits.length} matched orders have
                    recorded delays. Ask for a written delivery date.
                  </div>
                )}
                <Trace s={s} inspect={inspect} />
                {s.reflection && (
                  <>
                    <h3>Hindsight · review priority</h3>
                    <p style={{ whiteSpace: "pre-line" }}>
                      {s.reflection
                        .replace(/^#+ +/gm, "")
                        .replaceAll("**", "")
                        .replace(/^\* /gm, "• ")}
                    </p>
                  </>
                )}
                {s.question && (
                  <div className="ai-note">
                    <strong>
                      <BrainCircuit />
                      {groq ? "Groq" : "Qwen"} · suggested question
                    </strong>
                    <p>{s.question}</p>
                    <small>
                      {draft.includes(s.question)
                        ? "Included in your editable draft"
                        : "Your edited draft was kept."}
                    </small>
                  </div>
                )}
                {s.advice && (
                  <>
                    <h3>Groq advice</h3>
                    <p>{s.advice}</p>
                  </>
                )}
              </section>
              <section className="card">
                <div className="between">
                  <h2>
                    <FileText /> Source orders ({s.hits.length})
                  </h2>
                  <button
                    aria-label="Refresh strategy"
                    title="Refresh strategy"
                    disabled={reviewing}
                    onClick={() => inc(count + 1)}
                  >
                    <RefreshCw />
                  </button>
                </div>
                {s.hits.map((r) => (
                  <Evidence key={r.id} r={r} open={inspect} />
                ))}
                {!ref && (
                  <Empty>
                    {on && s.preview
                      ? "This estimate uses no order history."
                      : on
                        ? "Same supplier and product, half to double the quantity."
                        : "Turn memory on to include past orders."}
                  </Empty>
                )}
              </section>
            </>
          )}
        </div>
      </div>
      {closing && (
        <Modal title="Record simulated agreement" close={() => close(false)}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.target);
              act("close", {
                note: f.get("note"),
                delay: f.get("delay") || null,
              });
            }}
          >
            <p className="my-4">
              {q.qty} units × {money(current)} = {money(q.qty * current)}. This
              saves the outcome locally. No purchase is placed.
            </p>
            <label>
              What did you learn?
              <textarea
                name="note"
                maxLength={400}
                placeholder="Which terms worked or were refused?"
              />
            </label>
            <label>
              Days late, if known
              <input
                type="number"
                min={0}
                max={9999}
                name="delay"
                placeholder="Leave blank if delivery is pending"
              />
            </label>
            {msg && <p>{msg}</p>}
            <button className="primary mt-5" disabled={pending}>
              Confirm & save
            </button>
          </form>
        </Modal>
      )}
    </>
  );
}
function Sources({ live, groq, refresh, status }) {
  const [msg, set] = use("");
  return (
    <>
      <Title
        title="Data sources"
        sub="Local demo workspace · use fictional business data only."
      />
      <section className="card prose">
        <h2>
          <Database /> Purchase records
        </h2>
        <p>
          150 sample purchases are included. Import a CSV to add historical
          agreements. Duplicate rows are skipped. Use whole rupees and
          YYYY-MM-DD dates.
        </p>
        <div className="flex flex-wrap items-center gap-5">
          <label className="btn">
            <Upload />
            Import CSV
            <input
              hidden
              type="file"
              accept=".csv"
              onChange={async (e) => {
                let f = e.target.files[0];
                if (!f) return;
                let b = new FormData();
                b.append("file", f);
                e.target.value = "";
                try {
                  let result = await api("import", b);
                  set(result.count + " records added.");
                  await refresh();
                } catch (e) {
                  set(e.message);
                }
              }}
            />
          </label>
          <a href="/example.csv" download>
            Example CSV ↓
          </a>
          <a href="/quotation.pdf" download>
            Sample quote ↓
          </a>
        </div>
        {msg && <div className="notice">{msg}</div>}
      </section>
      <section className="card prose">
        {status?.local ? (
          <>
            <h2>
              <BrainCircuit /> Hindsight{" "}
              <span className="pill">
                {status.hindsight ? "Online" : "Unavailable"}
              </span>
            </h2>
            <p>
              Hindsight saves closed deals on this Mac, recalls similar
              purchases and asks Qwen to identify a priority. Only records for
              the same supplier and product between half and twice the new order
              size are shown.
            </p>
            <h2>
              <Network /> Qwen3 · 0.6B{" "}
              <span className="pill">
                {status.qwen ? "Online" : "Unavailable"}
              </span>
            </h2>
            <p>
              Qwen selects a negotiation risk and drafts a question. PACT
              calculates the prices. The supplier replies are simulated. Review
              all suggested terms before use.
            </p>
          </>
        ) : (
          <p>
            {live ? "Hindsight Cloud configured" : "Local records only"} ·{" "}
            {groq ? "Groq · GPT-OSS 120B configured" : "No cloud assistant"}
          </p>
        )}
        <h2>
          <ShieldCheck /> Demo boundaries
        </h2>
        <p>
          {status?.cloud
            ? "The 150 sample purchases are fictional. Use preload.py once to index the samples in a new bank. Hindsight retrieves orders and saves new agreements. Groq advises the buyer and plays the supplier separately. The seller receives the structured offer and terms, never the buyer’s private budget or draft."
            : "Single-user workspace on this Mac."}{" "}
          No external emails or real purchases. Keep sensitive information out
          of uploads and notes.
        </p>
      </section>
    </>
  );
}
function App() {
  const [status, services] = use(null);
  useEffect(() => {
    let done = false;
    const check = () =>
      api("services")
        .then((s) => {
          if (!done) services(s);
        })
        .catch(() => services(null));
    check();
    const timer = setInterval(check, 20000);
    return () => {
      done = true;
      clearInterval(timer);
    };
  }, []);
  const online = status?.local && status?.qwen && status?.hindsight;

  const [data, set] = use(),
    [page, p] = use(0),
    [key, k] = use(null),
    [modal, m] = use(null),
    [vendor, v] = use(null),
    [slim, collapse] = use(false),
    [err, error] = use("");
  const [{ refresh, applyReceipt }] = use(() =>
    createRecordSync(
      () => api("state", undefined, AbortSignal.timeout(15000)),
      set,
      error,
    ),
  );
  useEffect(() => {
    void refresh();
  }, []);
  const refreshNotice = err && (
    <div className="notice" role="alert">
      {data && "Your changes were saved. "}
      {err}{" "}
      <button className="link" onClick={refresh}>
        <RefreshCw /> Retry refresh
      </button>
    </div>
  );
  if (!data)
    return <div className="p-12">{refreshNotice || "Opening PACT…"}</div>;
  let { rows, quotes, live, groq } = data;
  rows = [...rows].sort((a, b) => b.date.localeCompare(a.date));
  const vendors = [
      ...new Set([...quotes, ...rows].map((r) => r.vendor)),
    ].sort(),
    active = quotes.filter((q) => !q.closed),
    q = quotes.find((q) => q.id === key);
  const go = (i) => {
    if (window.innerWidth <= 760) collapse(false);
    p(i);
    k(null);
    v(null);
    m(null);
    window.scrollTo(0, 0);
  };
  const open = (q) => {
      go(1);
      k(q.id);
    },
    inspect = (r) => m({ r }),
    repeat = (item) => m({ item });
  const start = (
    <button className="primary" onClick={() => repeat(null)}>
      <Plus /> New negotiation
    </button>
  );
  const props = {
    rows,
    quotes,
    active,
    vendors,
    page,
    go,
    open,
    inspect,
    status,
    showVendor: v,
    start,
    refresh,
    live,
    groq,
  };
  return (
    <div className={slim ? "app slim" : "app"}>
      <aside>
        <Logo />

        {nav.map(([t, I], i) => (
          <button
            title={t}
            aria-current={page === i ? "page" : undefined}
            aria-label={t}
            key={t}
            className={page === i ? "selected" : ""}
            onClick={() => go(i)}
          >
            <I />
            <span>{t}</span>
            {i === 1 && <em>{active.length}</em>}
          </button>
        ))}
        <div className="grow" />
        <div className="account">
          <b>AK</b>
          <div>
            Aditya Krishna<p>Purchasing manager</p>
          </div>
        </div>
      </aside>
      <main>
        <header>
          <button aria-label="Toggle sidebar" onClick={() => collapse(!slim)}>
            <PanelLeft />
          </button>
          <b className="mobilelogo">PACT</b>
          <i />
          <span>Nexora Technologies</span>
          <ChevronRight />
          <strong>{nav[page][0]}</strong>
          <div className="grow" />
          <button
            title="View data sources and service status"
            className={"demo " + (online || status?.cloud ? "ready" : "")}
            onClick={() => go(4)}
          >
            {online
              ? "Sample workspace"
              : status?.local
                ? "Check local AI"
                : status?.cloud
                  ? "Sample workspace"
                  : "Demo workspace"}
          </button>
        </header>
        <article>
          {refreshNotice}
          {status?.cloud && status.release !== 2 && (
            <div className="notice">
              The earlier version is still running. In its Terminal window,
              press Control+C, then Up and Return to restart for the Groq
              supplier and decision details. Memory replay is available now.
            </div>
          )}
          {q ? (
            <Workspace
              key={key}
              {...{ q, inspect, applyReceipt, go, repeat, live, groq }}
            />
          ) : page === 0 ? (
            <Home {...props} />
          ) : page === 5 ? (
            <Replay {...props} />
          ) : page === 4 ? (
            <Sources {...props} />
          ) : (
            <Directory key={page} {...props} />
          )}
        </article>
      </main>
      {vendor && (
        <Modal title={vendor} close={() => v(null)}>
          {rows
            .filter((r) => r.vendor === vendor)
            .map((r) => (
              <Evidence key={r.id} r={r} open={inspect} />
            ))}
          {!rows.some((r) => r.vendor === vendor) && (
            <Empty>No purchases yet.</Empty>
          )}
        </Modal>
      )}
      {modal && (
        <Modal
          title={
            modal.r ? "Purchase record · " + modal.r.id : "New negotiation"
          }
          close={() => m(null)}
        >
          {modal.r ? (
            <div className="prose">
              <h3>
                {modal.r.vendor} · {date(modal.r.date)}
              </h3>
              <p>
                {modal.r.qty} × {modal.r.product}
              </p>
              <p>
                Quoted {money(modal.r.ask)} → agreed {money(modal.r.price)} per
                unit
              </p>
              <strong>{money(saving(modal.r))} negotiated reduction</strong>
              <p>
                Delivery ·{" "}
                {modal.r.delay == null
                  ? "Unknown"
                  : modal.r.delay
                    ? modal.r.delay + " days late"
                    : "On time"}
              </p>
              <h3>{modal.r.tactic}</h3>
              <p>{modal.r.note}</p>
              <button className="btn" onClick={() => repeat(modal.r)}>
                Use as quote template
              </button>
            </div>
          ) : (
            <NewQuote
              prefill={modal.item}
              create={async (f) => {
                const created = await api("new", f);
                void applyReceipt(created);
                open(created);
              }}
            />
          )}
        </Modal>
      )}
    </div>
  );
}
createRoot(document.getElementById("root")).render(<App />);
