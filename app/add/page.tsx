"use client";
import { FormEvent, Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useTx } from "../../components/ui";
import { Tx, localDate, toPaise } from "../../lib/money";

const CATS = ["Food", "Travel", "Education", "Shopping", "Health", "Entertainment", "Bills", "Transport", "Other"];

function Form() {
  const router = useRouter(), params = useSearchParams(), id = params.get("id");
  const { txs, ready, error, save } = useTx();
  const [f, setF] = useState({ type: params.get("type") === "income" ? "income" : "expense", amount: "", title: "", category: "Food", date: localDate(), method: "UPI", note: "" });
  const [msg, setMsg] = useState("");
  useEffect(() => {
    const t = txs.find((x) => x.id === id);
    if (t) setF({ ...t, amount: String(t.paise / 100), method: t.method ?? "UPI", note: t.note ?? "" });
  }, [txs, id]);
  const on = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });

  async function submit(e: FormEvent) {
    e.preventDefault();
    const paise = toPaise(f.amount);
    if (!paise) return setMsg("Enter an amount above zero, with up to 2 decimals.");
    if (!f.title.trim()) return setMsg("Add a short description.");
    const exists = txs.some((x) => x.id === id);
    const t: Tx = {
      id: exists ? id! : Date.now().toString(36) + Math.random().toString(36).slice(2),
      type: f.type as Tx["type"], paise, title: f.title.trim(), date: f.date, method: f.method, note: f.note,
      category: f.type === "income" ? "Income" : CATS.includes(f.category) ? f.category : "Other",
    };
    if (await save(exists ? txs.map((x) => (x.id === id ? t : x)) : [t, ...txs])) router.push("/transactions");
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <h1 className="text-2xl">{id ? "Edit" : "Add"} {f.type}</h1>
      <label className="block">Type<select className="field" value={f.type} onChange={on("type")}><option value="expense">Expense</option><option value="income">Income</option></select></label>
      <label className="block">Amount (₹)<input className="field num text-3xl" inputMode="decimal" value={f.amount} onChange={on("amount")} /></label>
      <label className="block">{f.type === "income" ? "Received from" : "Paid to"}<input className="field" value={f.title} onChange={on("title")} /></label>
      {f.type === "expense" && <label className="block">Category<select className="field" value={f.category} onChange={on("category")}>{CATS.map((c) => <option key={c}>{c}</option>)}</select></label>}
      <label className="block">Date<input type="date" required className="field" value={f.date} onChange={on("date")} /></label>
      <label className="block">Payment method<select className="field" value={f.method} onChange={on("method")}>{["UPI", "Cash", "Card", "Bank"].map((m) => <option key={m}>{m}</option>)}</select></label>
      <label className="block">Note (optional)<input className="field" value={f.note} onChange={on("note")} /></label>
      {(msg || error) && <p role="alert" className="text-bad">{msg || error}</p>}
      <button className="btn" disabled={!ready}>Save {f.type}</button>
    </form>
  );
}

export default function AddPage() {
  return <Suspense><Form /></Suspense>;
}
