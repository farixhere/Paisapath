"use client";
import { useState, type FormEvent } from "react";
import { TX_CATEGORIES, localDate, money, newId, parseAmount, txCsv, type Tx } from "../lib/data";
import { saveFile } from "../lib/files";
import { Empty, Field, Sheet, useApp } from "./ui";

export function TxForm({ tx, type = "expense", onClose }: { tx?: Tx; type?: "income" | "expense"; onClose: () => void }) {
  const { data, update, toast } = useApp();
  const [kind, setKind] = useState(tx ? (tx.amount > 0 ? "income" : "expense") : type);
  const [error, setError] = useState("");
  const categories = tx && tx.amount < 0 && !TX_CATEGORIES.includes(tx.category) ? [...TX_CATEGORIES, tx.category] : TX_CATEGORIES;
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    const value = parseAmount(v.amount);
    if (!value) return setError("Enter an amount above zero, with up to 2 decimals.");
    if (!v.name.trim()) return setError("Add a short description.");
    const next: Tx = { id: tx?.id ?? newId(), name: v.name.trim(), amount: kind === "income" ? value : -value, category: kind === "income" ? "Income" : v.category, date: v.date || undefined, note: v.note.trim() };
    const list = tx ? data.transactions.map((t) => (t.id === tx.id ? next : t)) : [next, ...data.transactions];
    if (update({ transactions: list })) { toast(tx ? "Transaction updated" : "Transaction added"); onClose(); }
  }
  return (
    <Sheet title={tx ? "Edit transaction" : "Add transaction"} onClose={onClose}>
      <form onSubmit={submit} className="stack" noValidate>
        <div className="segment">{(["expense", "income"] as const).map((k) => <button type="button" key={k} aria-pressed={kind === k} onClick={() => setKind(k)}>{k === "income" ? "Income" : "Expense"}</button>)}</div>
        <Field label="Amount (₹)"><input name="amount" inputMode="decimal" className="big" defaultValue={tx ? Math.abs(tx.amount) : ""} autoFocus /></Field>
        <Field label="Description"><input name="name" maxLength={80} defaultValue={tx?.name} placeholder="e.g. College lunch" /></Field>
        {kind === "expense" && <Field label="Category"><select name="category" defaultValue={tx && tx.amount < 0 ? tx.category : "Food"}>{categories.map((c) => <option key={c}>{c}</option>)}</select></Field>}
        <Field label="Date"><input type="date" name="date" defaultValue={tx ? tx.date ?? "" : localDate()} /></Field>
        <Field label="Note (optional)"><input name="note" maxLength={200} defaultValue={tx?.note} /></Field>
        {error && <p role="alert" className="bad">{error}</p>}
        <button className="btn">Save</button>
      </form>
    </Sheet>
  );
}

export function TxList({ items, onOpen }: { items: Tx[]; onOpen: (t: Tx) => void }) {
  return <div className="card list">{items.map((t) => (
    <button key={t.id} className="item" onClick={() => onOpen(t)}>
      <span className={`dot ${t.amount > 0 ? "in" : "out"}`}>{t.category.slice(0, 1)}</span>
      <span className="grow"><b className="clip">{t.name}</b><small>{t.category} · {t.date ?? "No date"}</small></span>
      <b className={`num ${t.amount > 0 ? "good" : "bad"}`}>{t.amount > 0 ? "+" : "−"}{money(Math.abs(t.amount))}</b>
    </button>
  ))}</div>;
}

export function TxDetails({ tx, onClose }: { tx: Tx; onClose: () => void }) {
  const { data, update, ask, toast } = useApp();
  const [editing, setEditing] = useState(false);
  if (editing) return <TxForm tx={tx} onClose={onClose} />;
  async function remove() {
    if (!(await ask(`Delete “${tx.name}”?`, "Delete"))) return;
    if (update({ transactions: data.transactions.filter((t) => t.id !== tx.id) })) { toast("Transaction deleted"); onClose(); }
  }
  return (
    <Sheet title="Transaction" onClose={onClose}>
      <p className={`hero-amount num ${tx.amount > 0 ? "good" : "bad"}`}>{money(Math.abs(tx.amount))}</p>
      <dl>{[["Description", tx.name], ["Type", tx.amount > 0 ? "Income" : "Expense"], ["Category", tx.category], ["Date", tx.date ?? "Not recorded"], ["Note", tx.note || "None"]].map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      <div className="row"><button className="btn" onClick={() => setEditing(true)}>Edit</button><button className="btn danger" onClick={remove}>Delete</button></div>
    </Sheet>
  );
}

export function Transactions() {
  const { data, toast } = useApp();
  const [q, setQ] = useState(""), [type, setType] = useState("all"), [category, setCategory] = useState("all");
  const [from, setFrom] = useState(""), [to, setTo] = useState(""), [sort, setSort] = useState("new");
  const [adding, setAdding] = useState(false), [open, setOpen] = useState<Tx | null>(null);
  const list = data.transactions
    .filter((t) => (type === "all" || (type === "income") === t.amount > 0) && (category === "all" || t.category === category) &&
      (!from || (!!t.date && t.date >= from)) && (!to || (!!t.date && t.date <= to)) &&
      `${t.name} ${t.category} ${t.note ?? ""}`.toLowerCase().includes(q.trim().toLowerCase()))
    .sort((a, b) => sort === "high" ? Math.abs(b.amount) - Math.abs(a.amount) : sort === "low" ? Math.abs(a.amount) - Math.abs(b.amount)
      : (sort === "new" ? 1 : -1) * (b.date ?? "").localeCompare(a.date ?? ""));
  const categories = [...new Set(data.transactions.map((t) => t.category))];
  const exportCsv = () => saveFile("paisapath-transactions.csv", txCsv(list), "text/csv").catch(() => toast("Export failed"));
  return (<>
    <header className="row between"><h1>Transactions</h1><button className="btn small" onClick={() => setAdding(true)}>+ Add</button></header>
    <input type="search" aria-label="Search transactions" placeholder="Search description, category or note" value={q} onChange={(e) => setQ(e.target.value)} />
    <details className="card pad"><summary>Filter and sort</summary>
      <div className="grid two">
        <Field label="Type"><select value={type} onChange={(e) => setType(e.target.value)}><option value="all">All</option><option value="income">Income</option><option value="expense">Expense</option></select></Field>
        <Field label="Category"><select value={category} onChange={(e) => setCategory(e.target.value)}><option value="all">All</option>{categories.map((c) => <option key={c}>{c}</option>)}</select></Field>
        <Field label="From"><input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
        <Field label="To"><input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></Field>
        <Field label="Sort by"><select value={sort} onChange={(e) => setSort(e.target.value)}><option value="new">Newest</option><option value="old">Oldest</option><option value="high">Largest</option><option value="low">Smallest</option></select></Field>
      </div>
    </details>
    <div className="row between"><small className="muted">{list.length} of {data.transactions.length}</small><button className="link" disabled={!list.length} onClick={exportCsv}>Export CSV</button></div>
    {list.length ? <TxList items={list} onOpen={setOpen} /> : <Empty title="Nothing to show" hint={data.transactions.length ? "Try clearing a filter." : "Add your first income or expense."} />}
    {adding && <TxForm onClose={() => setAdding(false)} />}
    {open && <TxDetails tx={open} onClose={() => setOpen(null)} />}
  </>);
}
