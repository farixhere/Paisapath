"use client";
import { useState } from "react";
import { byCategory, localDate, money, totals, tripStatus, tripTotals, type Tx } from "../lib/data";
import { Bar, Donut, Empty, Stat, useApp } from "./ui";
import { TxDetails, TxForm, TxList } from "./Transactions";
import { budgetRows } from "./Insights";

export function Home() {
  const { data, go } = useApp();
  const [adding, setAdding] = useState<"income" | "expense" | null>(null), [open, setOpen] = useState<Tx | null>(null);
  const month = localDate().slice(0, 7), all = totals(data.transactions), now = totals(data.transactions, month);
  const alerts = budgetRows(data, month).filter((r) => r.spent >= r.limit * 0.8);
  const spending = byCategory(data.transactions.filter((t) => t.amount < 0 && t.date?.startsWith(month)).map((t) => ({ category: t.category, amount: -t.amount })));
  const active = data.trips.filter((t) => tripStatus(t) !== "Completed").slice(0, 3);
  return (<>
    <header><h1>{data.settings.name ? `Hi, ${data.settings.name}` : "Your money"}</h1><p className="muted">Your money, on the right path.</p></header>
    <section className="hero">
      <span>Total balance</span><p className="hero-amount num">{money(all.balance)}</p>
      <div className="grid two"><div><span>Income this month</span><b className="num">{money(now.income)}</b></div><div><span>Spent this month</span><b className="num">{money(now.spent)}</b></div></div>
    </section>
    <div className="grid two"><button className="btn ghost" onClick={() => setAdding("expense")}>− Expense</button><button className="btn" onClick={() => setAdding("income")}>+ Income</button></div>
    {alerts.map((r) => <button key={r.name} className="alert" onClick={() => go("insights")}>{r.spent > r.limit ? `${r.name}: ${money(r.spent - r.limit)} over budget` : `${r.name}: ${Math.floor((r.spent / r.limit) * 100)}% of budget used`}</button>)}
    <div className="grid two"><Stat label="All-time income" value={all.income} tone="good" /><Stat label="All-time expenses" value={all.spent} tone="bad" /></div>
    <section className="card pad"><h2>This month’s spending</h2><Donut items={spending} /></section>
    {active.length > 0 && <section className="card pad stack"><div className="row between"><h2>Trips</h2><button className="link" onClick={() => go("trips")}>See all</button></div>
      {active.map((t) => { const s = tripTotals(t); return <button key={t.id} className="plain" onClick={() => go(`trips/${t.id}`)}><Bar label={t.name} value={s.collected} max={t.target} note={`${money(s.collected)} of ${money(t.target)}`} /></button>; })}</section>}
    <div className="row between"><h2>Recent transactions</h2><button className="link" onClick={() => go("transactions")}>See all</button></div>
    {data.transactions.length ? <TxList items={[...data.transactions].sort((a, b) => (b.date ?? "").localeCompare(a.date ?? "")).slice(0, 5)} onOpen={setOpen} />
      : <Empty title="No transactions yet" hint="Add income or an expense to see your balance." />}
    {adding && <TxForm type={adding} onClose={() => setAdding(null)} />}
    {open && <TxDetails tx={open} onClose={() => setOpen(null)} />}
  </>);
}
