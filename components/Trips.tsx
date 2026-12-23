"use client";
import { useState, type FormEvent } from "react";
import { TRIP_CATEGORIES, byCategory, lastMonths, localDate, money, newId, parseAmount, sum, tripCsv, tripStatus, tripTotals, type Trip } from "../lib/data";
import { saveFile } from "../lib/files";
import { Bar, Columns, Donut, Empty, Field, Sheet, Stat, useApp } from "./ui";
import { monthName } from "./Insights";

const form = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); return Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>; };

function TripForm({ trip, onClose }: { trip?: Trip; onClose: () => void }) {
  const { data, update, toast, go } = useApp();
  const [error, setError] = useState("");
  function submit(e: FormEvent<HTMLFormElement>) {
    const v = form(e), target = parseAmount(v.target, true);
    if (!v.name.trim() || target === null) return setError("Enter a trip name and a collection target.");
    if (v.startDate && v.endDate && v.endDate < v.startDate) return setError("Return date cannot be before departure date.");
    const next: Trip = { ...(trip ?? { id: newId(), contributors: [], payments: [], expenses: [] }), name: v.name.trim(), target, startDate: v.startDate, endDate: v.endDate };
    if (!update({ trips: trip ? data.trips.map((t) => (t.id === trip.id ? next : t)) : [...data.trips, next] })) return;
    toast(trip ? "Trip updated" : "Trip created"); onClose();
    if (!trip) go(`trips/${next.id}`);
  }
  return (
    <Sheet title={trip ? "Edit trip" : "New trip"} onClose={onClose}>
      <form onSubmit={submit} className="stack" noValidate>
        <Field label="Trip name"><input name="name" maxLength={60} defaultValue={trip?.name} autoFocus /></Field>
        <Field label="Collection target (₹)"><input name="target" inputMode="decimal" defaultValue={trip?.target} /></Field>
        <Field label="Departure date"><input type="date" name="startDate" defaultValue={trip?.startDate} /></Field>
        <Field label="Return date"><input type="date" name="endDate" defaultValue={trip?.endDate} /></Field>
        {error && <p role="alert" className="bad">{error}</p>}
        <button className="btn">Save trip</button>
      </form>
    </Sheet>
  );
}

function TripDetail({ trip }: { trip: Trip }) {
  const { data, update, ask, toast, go } = useApp();
  const [sheet, setSheet] = useState<"edit" | "person" | "payment" | "expense" | null>(null), [error, setError] = useState("");
  const s = tripTotals(trip), close = () => { setSheet(null); setError(""); };
  const open = (k: typeof sheet) => { setError(""); setSheet(k); };
  const save = (next: Trip, note: string) => { if (update({ trips: data.trips.map((t) => (t.id === trip.id ? next : t)) })) { toast(note); close(); } };
  const who = (id: string) => trip.contributors.find((c) => c.id === id)?.name ?? "Unknown";

  function addPerson(e: FormEvent<HTMLFormElement>) {
    const v = form(e), expected = parseAmount(v.expected, true), name = v.name.trim();
    if (!name || expected === null) return setError("Enter a name and an expected amount.");
    if (trip.contributors.some((c) => c.name.toLowerCase() === name.toLowerCase())) return setError("Someone with that name is already on this trip.");
    save({ ...trip, contributors: [...trip.contributors, { id: newId(), name, expected }] }, "Contributor added");
  }
  function addPayment(e: FormEvent<HTMLFormElement>) {
    const v = form(e), amount = parseAmount(v.amount);
    if (!v.who || !amount) return setError("Choose a contributor and enter an amount above zero.");
    save({ ...trip, payments: [...trip.payments, { id: newId(), contributorId: v.who, amount, date: v.date || localDate() }] }, "Payment recorded");
  }
  function addExpense(e: FormEvent<HTMLFormElement>) {
    const v = form(e), amount = parseAmount(v.amount);
    if (!v.title.trim() || !amount) return setError("Enter what it was and an amount above zero.");
    save({ ...trip, expenses: [...trip.expenses, { id: newId(), title: v.title.trim(), category: v.category, amount, date: v.date || localDate() }] }, "Expense added");
  }
  async function remove(kind: "payments" | "expenses", id: string, label: string) {
    if (await ask(`Delete ${label}?`, "Delete")) save({ ...trip, [kind]: trip[kind].filter((x: { id: string }) => x.id !== id) }, "Deleted");
  }
  async function removeTrip() {
    if (!(await ask(`Delete “${trip.name}” and all its records? This cannot be undone.`, "Delete trip"))) return;
    if (update({ trips: data.trips.filter((t) => t.id !== trip.id) })) { toast("Trip deleted"); go("trips"); }
  }
  const exportCsv = () => saveFile(`${trip.name.replace(/[^\p{L}\p{N}]+/gu, "_")}_report.csv`, tripCsv(trip), "text/csv").catch(() => toast("Export failed"));
  const dateField = <Field label="Date"><input type="date" name="date" defaultValue={localDate()} /></Field>;
  const problem = error && <p role="alert" className="bad">{error}</p>;

  return (<>
    <button className="link start" onClick={() => go("trips")}>← All trips</button>
    <header><h1>{trip.name}</h1><p className="muted"><span className="tag">{tripStatus(trip)}</span> {trip.startDate || "Departure not set"}{trip.endDate && ` → ${trip.endDate}`}</p></header>
    <div className="row wrap"><button className="btn small ghost" onClick={() => open("edit")}>Edit trip</button><button className="btn small ghost" onClick={exportCsv}>Export CSV</button><button className="btn small danger" onClick={removeTrip}>Delete trip</button></div>
    <div className="grid two"><Stat label="Target" value={trip.target} /><Stat label="Collected" value={s.collected} tone="good" /><Stat label="Spent" value={s.spent} tone="bad" /><Stat label="Remaining" value={s.remaining} tone={s.remaining < 0 ? "bad" : ""} /></div>
    <section className="card pad"><Bar label="Collection progress" value={s.collected} max={trip.target} note={`${Math.round(s.progress)}%`} /><p className="muted">Pending contributions: <b className="num">{money(s.pending)}</b></p></section>

    <section className="card pad stack"><div className="row between"><h2>Contributors</h2><button className="link" onClick={() => open("person")}>+ Add</button></div>
      {!s.people.length && <p className="muted">No contributors yet.</p>}
      {s.people.map((p) => <Bar key={p.id} label={p.name} value={p.paid} max={p.expected} note={p.due ? `${money(p.paid)} paid · ${money(p.due)} due` : `${money(p.paid)} paid`} />)}
    </section>
    <section className="card pad"><div className="row between"><h2>Payments</h2><button className="link" disabled={!trip.contributors.length} onClick={() => open("payment")}>+ Record</button></div>
      {!trip.payments.length && <p className="muted">{trip.contributors.length ? "No payments yet." : "Add a contributor first."}</p>}
      {trip.payments.map((p) => <div key={p.id} className="item"><span className="grow"><b className="clip">{who(p.contributorId)}</b><small>{p.date || "No date"}</small></span><b className="num good">+{money(p.amount)}</b><button className="link bad" onClick={() => remove("payments", p.id, `the ${money(p.amount)} payment from ${who(p.contributorId)}`)}>Delete</button></div>)}
    </section>
    <section className="card pad"><div className="row between"><h2>Expenses</h2><button className="link" onClick={() => open("expense")}>+ Add</button></div>
      {!trip.expenses.length && <p className="muted">No expenses yet.</p>}
      {trip.expenses.map((x) => <div key={x.id} className="item"><span className="grow"><b className="clip">{x.title}</b><small>{x.category} · {x.date || "No date"}</small></span><b className="num bad">−{money(x.amount)}</b><button className="link bad" onClick={() => remove("expenses", x.id, `“${x.title}”`)}>Delete</button></div>)}
    </section>
    <section className="card pad"><h2>Expense categories</h2><Donut items={byCategory(trip.expenses)} /></section>

    {sheet === "edit" && <TripForm trip={trip} onClose={close} />}
    {sheet === "person" && <Sheet title="Add contributor" onClose={close}><form className="stack" onSubmit={addPerson} noValidate><Field label="Name"><input name="name" maxLength={60} autoFocus /></Field><Field label="Expected contribution (₹)"><input name="expected" inputMode="decimal" /></Field>{problem}<button className="btn">Add contributor</button></form></Sheet>}
    {sheet === "payment" && <Sheet title="Record payment" onClose={close}><form className="stack" onSubmit={addPayment} noValidate><Field label="Contributor"><select name="who" defaultValue=""><option value="">Select contributor</option>{trip.contributors.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field><Field label="Amount received (₹)"><input name="amount" inputMode="decimal" /></Field>{dateField}{problem}<button className="btn">Record payment</button></form></Sheet>}
    {sheet === "expense" && <Sheet title="Add trip expense" onClose={close}><form className="stack" onSubmit={addExpense} noValidate><Field label="Description"><input name="title" maxLength={80} autoFocus /></Field><Field label="Category"><select name="category">{TRIP_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></Field><Field label="Amount (₹)"><input name="amount" inputMode="decimal" /></Field>{dateField}{problem}<button className="btn">Add expense</button></form></Sheet>}
  </>);
}

export function Trips({ id }: { id?: string }) {
  const { data, go } = useApp();
  const [q, setQ] = useState(""), [status, setStatus] = useState("All"), [adding, setAdding] = useState(false);
  const selected = data.trips.find((t) => t.id === id);
  if (selected) return <TripDetail key={selected.id} trip={selected} />;
  const list = data.trips.filter((t) => t.name.toLowerCase().includes(q.trim().toLowerCase()) && (status === "All" || tripStatus(t) === status));
  const all = data.trips.map((t) => ({ t, s: tripTotals(t) }));
  const collected = sum(all.map((a) => a.s.collected)), spent = sum(all.map((a) => a.s.spent)), target = sum(data.trips.map((t) => t.target));
  const expenses = data.trips.flatMap((t) => t.expenses);
  const activity = data.trips.flatMap((t) => [
    ...t.payments.map((p) => ({ id: p.id, trip: t, date: p.date, label: `${t.contributors.find((c) => c.id === p.contributorId)?.name ?? "Unknown"} paid`, amount: p.amount })),
    ...t.expenses.map((e) => ({ id: e.id, trip: t, date: e.date, label: e.title, amount: -e.amount })),
  ]).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8);
  return (<>
    <header className="row between"><h1>Trips</h1><button className="btn small" onClick={() => setAdding(true)}>+ New trip</button></header>
    {!data.trips.length ? <Empty title="No trips yet" hint="Create a trip to track collections and expenses." /> : (<>
      <div className="grid two"><Stat label="Collected" value={collected} tone="good" /><Stat label="Spent" value={spent} tone="bad" /><Stat label="Remaining" value={sum([collected, -spent])} /><Stat label="Total target" value={target} /></div>
      <input type="search" aria-label="Search trips" placeholder="Search trips by name" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="chips">{["All", "Planned", "Ongoing", "Completed", "Dates not set"].map((x) => <button key={x} aria-pressed={status === x} onClick={() => setStatus(x)}>{x}</button>)}</div>
      {!list.length && <Empty title="No matching trips" hint="Try another name or status." />}
      {list.map((t) => { const s = tripTotals(t); return (
        <button key={t.id} className="card pad stack trip" onClick={() => go(`trips/${t.id}`)}>
          <span className="row between"><b className="clip">{t.name}</b><span className="tag">{tripStatus(t)}</span></span>
          <Bar label="Collected" value={s.collected} max={t.target} note={`${money(s.collected)} of ${money(t.target)}`} />
          <span className="row between muted"><span>Spent <span className="num">{money(s.spent)}</span></span><span>Left <span className="num">{money(s.remaining)}</span></span></span>
        </button>); })}
      <section className="card pad"><h2>Collected vs spent</h2><Columns names={["Collected", "Spent"]} rows={all.slice(-6).map(({ t, s }) => ({ label: t.name, a: s.collected, b: s.spent }))} />{all.length > 6 && <p className="muted">Showing the 6 newest trips.</p>}</section>
      <section className="card pad"><h2>Trip expenses, 6 months</h2><Columns names={["Expenses"]} rows={lastMonths(6).map((m) => ({ label: monthName(m), a: sum(expenses.filter((e) => e.date.startsWith(m)).map((e) => e.amount)) }))} /></section>
      <section className="card pad"><h2>Expense categories</h2><Donut items={byCategory(expenses)} /></section>
      <section className="card pad"><h2>Recent activity</h2>{!activity.length && <p className="muted">No payments or expenses yet.</p>}
        {activity.map((a) => <button key={a.id} className="item" onClick={() => go(`trips/${a.trip.id}`)}><span className="grow"><b className="clip">{a.label}</b><small>{a.trip.name} · {a.date || "No date"}</small></span><b className={`num ${a.amount > 0 ? "good" : "bad"}`}>{a.amount > 0 ? "+" : "−"}{money(Math.abs(a.amount))}</b></button>)}
      </section>
    </>)}
    {adding && <TripForm onClose={() => setAdding(false)} />}
  </>);
}
