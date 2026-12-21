"use client";
import { useTx } from "../../components/ui";
import { inr, localDate, totals } from "../../lib/money";

export default function Reports() {
  const { txs, ready, error } = useTx();
  if (!ready) return <p role="status">{error || "Loading…"}</p>;
  const now = new Date();
  const month = localDate(now).slice(0, 7);
  const last = localDate(new Date(now.getFullYear(), now.getMonth() - 1, 1)).slice(0, 7);
  const a = totals(txs, month), b = totals(txs, last);
  const spend = txs.filter((t) => t.type === "expense");
  const rows = [...new Set(spend.map((t) => t.category))]
    .map((c) => { const s = totals(spend.filter((t) => t.category === c), month).spent; return { c, now: s, before: totals(spend.filter((t) => t.category === c), last).spent }; })
    .sort((x, y) => y.now - x.now);

  return (<>
    <h1 className="text-2xl">Reports</h1>
    <section className="card p-4">
      <p>You received {inr(a.income)} and spent {inr(a.spent)} this month.</p>
      <p className="text-muted">Last month: received {inr(b.income)}, spent {inr(b.spent)}.</p>
    </section>
    {!rows.length && <p className="card p-5 text-muted">Add an expense to see where your money goes.</p>}
    {rows.map((r) => (
      <section key={r.c} className="card space-y-2 p-4">
        <div className="flex justify-between"><h2>{r.c}</h2><b className="num">{inr(r.now)}</b></div>
        <div className="h-2 rounded bg-mint"><div className="h-2 rounded bg-good" style={{ width: `${a.spent ? (r.now / a.spent) * 100 : 0}%` }} /></div>
        {b.spent > 0 && <p className="text-sm text-muted">So far {inr(Math.abs(r.now - r.before))} {r.now >= r.before ? "more" : "less"} than all of last month.</p>}
      </section>
    ))}
  </>);
}
