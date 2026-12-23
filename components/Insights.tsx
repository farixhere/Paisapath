"use client";
import { useState, type FormEvent } from "react";
import { TX_CATEGORIES, byCategory, lastMonths, localDate, money, parseAmount, totals, type Data } from "../lib/data";
import { Bar, Columns, Donut, Field, Sheet, useApp } from "./ui";

export function budgetRows(data: Data, month: string) {
  const spent = data.transactions.filter((t) => t.amount < 0 && t.date?.startsWith(month));
  const total = (name?: string) => totals(spent.filter((t) => !name || t.category === name)).spent;
  return [
    ...(data.budgets.monthly ? [{ name: "Monthly budget", limit: data.budgets.monthly, spent: total() }] : []),
    ...Object.entries(data.budgets.categories).map(([name, limit]) => ({ name, limit, spent: total(name) })),
  ];
}
export const monthName = (m: string, long = false) => new Date(`${m}-02T00:00:00`).toLocaleDateString("en-IN", { month: long ? "long" : "short", ...(long && { year: "numeric" }) });

function BudgetForm({ onClose }: { onClose: () => void }) {
  const { data, update, toast } = useApp();
  const [error, setError] = useState("");
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const v = new FormData(e.currentTarget);
    let bad = false;
    const read = (key: string) => { const raw = String(v.get(key) ?? "").trim(); if (!raw) return 0; const n = parseAmount(raw, true); if (n === null) bad = true; return n ?? 0; };
    const monthly = read("monthly");
    const categories = Object.fromEntries(TX_CATEGORIES.map((c) => [c, read(c)]).filter(([, n]) => (n as number) > 0));
    if (bad) return setError("Use plain amounts, such as 1500 or 1500.50.");
    if (update({ budgets: { monthly, categories } })) { toast("Budgets saved"); onClose(); }
  }
  return (
    <Sheet title="Monthly budgets" onClose={onClose}>
      <form onSubmit={submit} className="stack">
        <Field label="Total for the month (₹)"><input name="monthly" inputMode="decimal" defaultValue={data.budgets.monthly || ""} /></Field>
        {TX_CATEGORIES.map((c) => <Field key={c} label={`${c} (₹)`}><input name={c} inputMode="decimal" defaultValue={data.budgets.categories[c] ?? ""} placeholder="No limit" /></Field>)}
        {error && <p role="alert" className="bad">{error}</p>}
        <button className="btn">Save budgets</button>
      </form>
    </Sheet>
  );
}

export function Insights() {
  const { data } = useApp();
  const [month, setMonth] = useState(localDate().slice(0, 7)), [editing, setEditing] = useState(false);
  const now = totals(data.transactions, month), rows = budgetRows(data, month);
  const spending = byCategory(data.transactions.filter((t) => t.amount < 0 && t.date?.startsWith(month)).map((t) => ({ category: t.category, amount: -t.amount })));
  const undated = data.transactions.filter((t) => !t.date).length;
  return (<>
    <header className="row between"><h1>Insights</h1><input type="month" aria-label="Month" className="auto" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} /></header>
    <section className="card pad">
      <h2>{monthName(month, true)}</h2>
      <p>Received <b className="good num">{money(now.income)}</b>, spent <b className="bad num">{money(now.spent)}</b>, leaving <b className="num">{money(now.balance)}</b>.</p>
      {spending[0] && <p className="muted">Highest spending: {spending[0].name} ({money(spending[0].total)}).</p>}
      {undated > 0 && <p className="muted">{undated} older transaction(s) have no date and aren’t counted by month. Open one and add a date to include it.</p>}
    </section>
    <section className="card pad stack">
      <div className="row between"><h2>Budgets</h2><button className="link" onClick={() => setEditing(true)}>{rows.length ? "Edit" : "Set budgets"}</button></div>
      {!rows.length && <p className="muted">Set a monthly or category limit to track what’s left.</p>}
      {rows.map((r) => <Bar key={r.name} label={r.name} value={r.spent} max={r.limit} tone={r.spent > r.limit ? "over" : r.spent >= r.limit * 0.8 ? "warn" : ""}
        note={r.spent > r.limit ? `${money(r.spent - r.limit)} over` : `${money(r.limit - r.spent)} left of ${money(r.limit)}`} />)}
    </section>
    <section className="card pad"><h2>Spending by category</h2><Donut items={spending} /></section>
    <section className="card pad"><h2>Income and expenses, 6 months</h2>
      <Columns names={["Income", "Expenses"]} rows={lastMonths(6).map((m) => { const t = totals(data.transactions, m); return { label: monthName(m), a: t.income, b: t.spent }; })} />
    </section>
    {editing && <BudgetForm onClose={() => setEditing(false)} />}
  </>);
}
