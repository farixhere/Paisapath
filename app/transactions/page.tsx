"use client";
import Link from "next/link";
import { useState } from "react";
import { TxRow, useTx } from "../../components/ui";
import { toCsv } from "../../lib/money";

export default function Transactions() {
  const { txs, ready, error, save } = useTx();
  const [q, setQ] = useState(""), [type, setType] = useState("all");
  const [from, setFrom] = useState(""), [to, setTo] = useState("");
  if (!ready) return <p role="status">{error || "Loading…"}</p>;

  const list = txs
    .filter((t) => (type === "all" || t.type === type) && (!from || t.date >= from) && (!to || t.date <= to) &&
      `${t.title} ${t.category}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => b.date.localeCompare(a.date));

  function exportCsv() {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["\ufeff" + toCsv(list)], { type: "text/csv" }));
    a.download = "paisapath.csv"; a.click(); URL.revokeObjectURL(a.href);
  }

  return (<>
    <h1 className="text-2xl">Transactions</h1>
    <button className="underline" onClick={exportCsv}>Export CSV</button>
    <input className="field" aria-label="Search" placeholder="Search by name or category" value={q} onChange={(e) => setQ(e.target.value)} />
    <div className="grid grid-cols-3 gap-2 text-sm">
      <label>Type<select className="field" value={type} onChange={(e) => setType(e.target.value)}>
        <option value="all">All</option><option value="expense">Spending</option><option value="income">Income</option>
      </select></label>
      <label>From<input type="date" className="field" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
      <label>To<input type="date" className="field" value={to} onChange={(e) => setTo(e.target.value)} /></label>
    </div>
    {error && <p role="alert" className="text-bad">{error}</p>}
    {!list.length && <p className="card p-5 text-muted">No transactions to show.</p>}
    {list.map((t) => (
      <div key={t.id}>
        <TxRow t={t} />
        <div className="flex justify-end gap-4 px-2 pt-1 text-sm">
          <Link href={`/add?id=${t.id}`}>Edit</Link>
          <button className="text-bad" onClick={() => confirm(`Delete “${t.title}”?`) && save(txs.filter((x) => x.id !== t.id))}>Delete</button>
        </div>
      </div>
    ))}
  </>);
}
