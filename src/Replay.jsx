import React, { useState, useEffect } from "react";
import { ArrowRight, CheckCircle2, RefreshCw } from "lucide-react";
const money = (n) =>
  "₹" + n.toLocaleString("en-IN", { maximumFractionDigits: 2 });
export function Replay({ inspect, rows, groq, status }) {
  const [data, set] = useState(),
    [vendor, pick] = useState("Vertex Electronics"),
    [check, update] = useState(""),
    [matchOnly, filter] = useState(false);
  useEffect(() => {
    fetch("/replay.json")
      .then((r) => r.json())
      .then((report) => {
        if (
          !Number.isInteger(report.verified) ||
          report.verified <= 0 ||
          report.retrieved !== report.verified ||
          report.cases?.length !== report.verified
        ) {
          set({ incomplete: true });
          return;
        }
        set(report);
      })
      .catch(() => set(null));
  }, []);
  async function verify() {
    update("Checking Hindsight…");
    try {
      const r = await fetch("/api/coverage", {
        method: "POST",
        headers: { "X-Pact": "1" },
      });
      if (!r.ok) throw Error();
      const d = await r.json();
      update(
        d.verified +
          " / " +
          d.total +
          " verified now" +
          (d.verified === d.total ? "" : " · check Data sources"),
      );
    } catch {
      update("Check failed. See Data sources.");
    }
  }
  if (!data)
    return (
      <p>
        {data === null
          ? "Run replay.py to generate the sample report."
          : "Reading the replay…"}
      </p>
    );
  if (data.incomplete)
    return (
      <p role="alert" className="notice">
        The replay is incomplete. Check the sample orders and rerun replay.py
        before comparing estimates.
      </p>
    );
  const summary = matchOnly ? data.eligible : data.all;
  const list = data.cases.filter((x) => x.vendor === vendor);
  const options = [...new Set(data.cases.map((x) => x.vendor))];
  return (
    <>
      <div className="pagehead">
        <h1>Memory replay</h1>
        <p>
          Sample orders reviewed on{" "}
          {new Date(data.generated).toLocaleDateString("en-GB", {
            day: "numeric",
            month: "long",
            year: "numeric",
          })}
        </p>
      </div>
      <section className="replay-head">
        <div>
          <h2>
            Hindsight found {data.retrieved} of {data.verified} orders
          </h2>
          <p>
            For each estimate, PACT looked at earlier orders for the same item
            from the same supplier. It compared quantities between half and
            twice the order size.
          </p>
        </div>
        {groq && status?.release === 2 && (
          <div>
            <button
              className="btn"
              onClick={verify}
              disabled={check === "Checking Hindsight…"}
            >
              <RefreshCw /> Verify bank now
            </button>
            <p role="status">{check}</p>
          </div>
        )}
      </section>
      <section className="card replay">
        <div className="between flex-wrap gap-3">
          <h2>How close were the estimates?</h2>
          <select
            aria-label="Replay sample"
            value={matchOnly ? "eligible" : "all"}
            onChange={(e) => filter(e.target.value === "eligible")}
          >
            <option value="all">All {data.all.n} orders</option>
            <option value="eligible">
              {data.eligible.n} with prior orders
            </option>
          </select>
        </div>
        <p>
          The bars show how far each estimate was from the agreed unit price, on
          average. Shorter is better.
        </p>
        {[
          ["Memory off", summary.before],
          ["Memory on", summary.after],
        ].map(([label, n]) => (
          <div key={label} className="measure">
            <span>{label}</span>
            <i>
              <b
                style={{
                  width:
                    (n / Math.max(1, summary.before, summary.after)) * 100 +
                    "%",
                }}
              />
            </i>
            <strong>{money(n)}</strong>
          </div>
        ))}
        <div className="results">
          <b>{summary.closer} closer</b>
          <span>{summary.same} unchanged</span>
          <span>{summary.further} further away</span>
        </div>
        <small>
          This compares estimates with past prices. It measures accuracy, not
          savings.
        </small>
      </section>
      <section className="card replay">
        <div className="between flex-wrap gap-3">
          <h2>Order history by supplier</h2>
          <select
            aria-label="Replay supplier"
            value={vendor}
            onChange={(e) => pick(e.target.value)}
          >
            {options.map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </div>
        <p>Open a reference to see the previous deal used in each estimate.</p>
        <div className="replay-scroll">
          <table>
            <thead>
              <tr>
                {[
                  "Order",
                  "Units",
                  "Memory off",
                  "Memory on",
                  "Agreed",
                  "Reference",
                ].map((h) => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {list.map((x) => (
                <tr key={x.order}>
                  <td>
                    {x.order}
                    <p>{x.date}</p>
                  </td>
                  <td>{x.qty}</td>
                  <td>{money(x.without)}</td>
                  <td>
                    <strong>{money(x.withMemory)}</strong>
                  </td>
                  <td>{money(x.actual)}</td>
                  <td>
                    {x.source ? (
                      <button
                        className="link"
                        onClick={() =>
                          inspect(rows.find((r) => r.id === x.source))
                        }
                      >
                        {x.source} ↗
                      </button>
                    ) : (
                      "No match"
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <a href="/replay.json" download>
          Download all {data.all.n} results ↓
        </a>
      </section>
    </>
  );
}
export function Trace({ s, inspect }) {
  if (!s.baseline || !s.trace?.length) return null;
  return (
    <div className="why">
      <h3>
        <CheckCircle2 /> What changed the decision?
      </h3>
      <p>Same quote, same round</p>
      <div className="compare">
        <div>
          <small>Without history</small>
          <strong>{money(s.baseline.target)}</strong>
        </div>
        <ArrowRight />
        <div>
          <small>
            With {s.source === "Hindsight" ? "Hindsight" : "local history"}
          </small>
          <strong>{money(s.target)}</strong>
        </div>
      </div>
      {s.trace.map((x) => (
        <div key={x.label} className="trace-row">
          <strong>{x.label}</strong>
          <p>{x.detail}</p>
          {x.ids.map((id) => (
            <button
              key={id}
              className="chip"
              onClick={() => inspect(s.hits.find((v) => v.id === id))}
            >
              {id} ↗
            </button>
          ))}
        </div>
      ))}
    </div>
  );
}
