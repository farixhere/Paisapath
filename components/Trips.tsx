"use client";
import { useState, type FormEvent } from "react";
import { TRIP_CATEGORIES, byCategory, lastMonths, localDate, money, newId, parseAmount, sum, tripCsv, tripStatus, tripTotals, type Trip } from "../lib/data";
import { saveFile } from "../lib/files";
import { Amount, Bar, Columns, Donut, Empty, Field, Icon, Sheet, Tabs, niceDate, useApp } from "./ui";
import { PipSays } from "./Pip";
import { monthName } from "./Insights";
import { ContactButton, NudgeSheet } from "./Nudge";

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
  const [tab, setTab] = useState<"People" | "Payments" | "Expenses">("People");
  const [person, setPerson] = useState(""), [phone, setPhone] = useState(""), [nudge, setNudge] = useState("");
  const s = tripTotals(trip), close = () => { setSheet(null); setError(""); };
  const open = (k: typeof sheet) => { setError(""); setPerson(""); setPhone(""); setSheet(k); };
  const save = (next: Trip, note: string) => { if (update({ trips: data.trips.map((t) => (t.id === trip.id ? next : t)) })) { toast(note); close(); } };
  const who = (id: string) => trip.contributors.find((c) => c.id === id)?.name ?? "Unknown";

  function addPerson(e: FormEvent<HTMLFormElement>) {
    const v = form(e), expected = parseAmount(v.expected, true), name = person.trim();
    if (!name || expected === null) return setError("Enter a name and an expected amount.");
    if (trip.contributors.some((c) => c.name.toLowerCase() === name.toLowerCase())) return setError("Someone with that name is already on this trip.");
    save({ ...trip, contributors: [...trip.contributors, { id: newId(), name, expected, phone: phone.trim() || undefined }] }, "Contributor added");
  }
  function addPayment(e: FormEvent<HTMLFormElement>) {
    const v = form(e), amount = parseAmount(v.amount);
    if (!v.who || !amount) return setError("Choose a contributor and enter an amount above zero.");
    save({ ...trip, payments: [...trip.payments, { id: newId(), contributorId: v.who, amount, date: v.date || localDate() }] }, "Payment recorded"); setTab("Payments");
  }
  function addExpense(e: FormEvent<HTMLFormElement>) {
    const v = form(e), amount = parseAmount(v.amount);
    if (!v.title.trim() || !amount) return setError("Enter what it was and an amount above zero.");
    save({ ...trip, expenses: [...trip.expenses, { id: newId(), title: v.title.trim(), category: v.category, amount, date: v.date || localDate() }] }, "Expense added"); setTab("Expenses");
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
    <section className="hero center">
      <div className="row between"><button className="round glass" aria-label="All trips" onClick={() => go("trips")}><Icon name="back" /></button><span className="chip">{tripStatus(trip)}</span></div>
      <h1>{trip.name}</h1>
      <span className="label">{trip.startDate ? niceDate(trip.startDate) : "Dates not set"}{trip.endDate && ` – ${niceDate(trip.endDate)}`}</span>
      <p className="hero-amount num"><Amount value={s.remaining} /></p>
      <span className="label">Money remaining</span>
      <div className="stack-cards">
        <div><span>Collected</span><b className="num"><Amount value={s.collected} /></b></div>
        <div><span>Spent</span><b className="num"><Amount value={s.spent} /></b></div>
      </div>
    </section>
    <div className="actions">
      <button className="pill" disabled={!trip.contributors.length} onClick={() => open("payment")}><Icon name="down" />Payment</button>
      <button className="pill" onClick={() => open("expense")}><Icon name="up" />Expense</button>
    </div>
    <section className="card pad"><Bar label={`Target ${money(trip.target)}`} value={s.collected} max={trip.target} note={`${Math.round(s.progress)}%`} /><p className="muted small">Pending contributions: <b className="num">{money(s.pending)}</b></p></section>
    {s.progress >= 100 && <PipSays mood="celebrating" title="Target reached">The whole amount is collected. Enjoy the trip.</PipSays>}
    <Tabs items={["People", "Payments", "Expenses"] as const} value={tab} onChange={setTab} />

    {tab === "People" && <section className="card pad stack"><div className="row between"><h2>Contributors</h2><button className="link" onClick={() => open("person")}>+ Add</button></div>
      {!s.people.length && <p className="muted">Add who is paying.</p>}
      {s.people.map((p) => <div key={p.id}><Bar label={p.name} value={p.paid} max={p.expected} note={p.due ? `${money(p.paid)} paid · ${money(p.due)} due` : `${money(p.paid)} paid`} />
        {p.due > 0 && <button type="button" className="link remind" aria-label={`Remind ${p.name}`} onClick={() => setNudge(p.id)}><Icon name="alert" />Remind</button>}</div>)}
    </section>}
    {tab === "Payments" && <section className="rows">
      {!trip.payments.length && <Empty mood="reminding" title="No payments yet" hint={trip.contributors.length ? "Tap Payment to record one." : "Add a contributor first."} />}
      {trip.payments.map((p) => <div key={p.id} className="item"><span className="dot"><Icon name="Income" /></span><span className="grow"><b className="clip">{who(p.contributorId)}</b><small>{niceDate(p.date)}</small></span><b className="num good">+{money(p.amount)}</b><button className="link bad" onClick={() => remove("payments", p.id, `the ${money(p.amount)} payment from ${who(p.contributorId)}`)}>Delete</button></div>)}
    </section>}
    {tab === "Expenses" && <>
      <section className="rows">
        {!trip.expenses.length && <Empty mood="happy" title="No expenses yet" hint="Tap Expense to add one." />}
        {trip.expenses.map((x) => <div key={x.id} className="item"><span className="dot"><Icon name={x.category} /></span><span className="grow"><b className="clip">{x.title}</b><small>{x.category} · {niceDate(x.date)}</small></span><b className="num">−{money(x.amount)}</b><button className="link bad" onClick={() => remove("expenses", x.id, `“${x.title}”`)}>Delete</button></div>)}
      </section>
      {trip.expenses.length > 0 && <section className="card pad"><h2>By category</h2><Donut items={byCategory(trip.expenses)} /></section>}
    </>}
    <div className="actions"><button className="pill" onClick={() => open("edit")}>Edit trip</button><button className="pill" onClick={exportCsv}>Export CSV</button><button className="pill danger" onClick={removeTrip}>Delete trip</button></div>

    {s.people.filter((p) => p.id === nudge).map((p) => <NudgeSheet key={p.id} name={p.name} phone={p.phone} amount={p.due} since={`the ${trip.name} trip`} onClose={() => setNudge("")}
      onPhone={(next) => update({ trips: data.trips.map((x) => (x.id === trip.id ? { ...trip, contributors: trip.contributors.map((c) => (c.id === p.id ? { ...c, phone: next || undefined } : c)) } : x)) })} />)}
    {sheet === "edit" && <TripForm trip={trip} onClose={close} />}
    {sheet === "person" && <Sheet title="Add contributor" onClose={close}><form className="stack" onSubmit={addPerson} noValidate><Field label="Name"><input name="name" maxLength={60} value={person} onChange={(e) => setPerson(e.target.value)} /></Field><ContactButton onPick={(n, p) => { if (n) setPerson(n.slice(0, 60)); setPhone(p); }} /><Field label="Mobile number (optional)"><input type="tel" inputMode="tel" maxLength={20} value={phone} onChange={(e) => setPhone(e.target.value)} /></Field><Field label="Expected contribution (₹)"><input name="expected" inputMode="decimal" /></Field>{problem}<button className="btn">Add contributor</button></form></Sheet>}
    {sheet === "payment" && <Sheet title="Record payment" onClose={close}><form className="stack" onSubmit={addPayment} noValidate><Field label="Contributor"><select name="who" defaultValue=""><option value="">Select contributor</option>{trip.contributors.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field><Field label="Amount received (₹)"><input name="amount" inputMode="decimal" /></Field>{dateField}{problem}<button className="btn">Record payment</button></form></Sheet>}
    {sheet === "expense" && <Sheet title="Add trip expense" onClose={close}><form className="stack" onSubmit={addExpense} noValidate><Field label="Description"><input name="title" maxLength={80} autoFocus /></Field><Field label="Category"><select name="category">{TRIP_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></Field><Field label="Amount (₹)"><input name="amount" inputMode="decimal" /></Field>{dateField}{problem}<button className="btn">Add expense</button></form></Sheet>}
  </>);
}

export function Trips({ id }: { id?: string }) {
  const { data, go } = useApp();
  const [view, setView] = useState<"Trips" | "Analytics" | "Activity">("Trips");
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
    <section className="hero center">
      <div className="row between"><h1>Trips</h1><button className="round glass" aria-label="New trip" onClick={() => setAdding(true)}><Icon name="plus" /></button></div>
      <span className="label">Total collected</span>
      <p className="hero-amount num"><Amount value={collected} /></p>
      <span className="chip">of {money(target)} target</span>
      <div className="stack-cards">
        <div><span>Spent</span><b className="num"><Amount value={spent} /></b></div>
        <div><span>Remaining</span><b className="num"><Amount value={sum([collected, -spent])} /></b></div>
      </div>
    </section>
    {!data.trips.length ? <Empty title="No trips yet" hint="Tap + to create your first trip." /> : (<>
      <Tabs items={["Trips", "Analytics", "Activity"] as const} value={view} onChange={setView} />
      {view === "Trips" && <>
        <input type="search" aria-label="Search trips" placeholder="Search trips" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="chips">{["All", "Planned", "Ongoing", "Completed", "Dates not set"].map((x) => <button key={x} aria-pressed={status === x} onClick={() => setStatus(x)}>{x}</button>)}</div>
        {!list.length && <Empty mood="thinking" title="No matching trips" hint="Try another name or status." />}
        {list.map((t) => { const s = tripTotals(t); return (
          <button key={t.id} className="card pad stack trip" onClick={() => go(`trips/${t.id}`)}>
            <span className="row between"><b className="clip">{t.name}</b><span className="tag">{tripStatus(t)}</span></span>
            <Bar label="Collected" value={s.collected} max={t.target} note={`${money(s.collected)} of ${money(t.target)}`} />
            <span className="row between muted small"><span>Spent <span className="num">{money(s.spent)}</span></span><span>Left <span className="num">{money(s.remaining)}</span></span></span>
          </button>); })}
      </>}
      {view === "Analytics" && <>
        <section className="card pad"><h2>Collected vs spent</h2><Columns names={["Collected", "Spent"]} rows={all.slice(-6).map(({ t, s }) => ({ label: t.name, a: s.collected, b: s.spent }))} />{all.length > 6 && <p className="muted small">6 newest trips.</p>}</section>
        <section className="card pad"><h2>Expenses, 6 months</h2><Columns names={["Expenses"]} rows={lastMonths(6).map((m) => ({ label: monthName(m), a: sum(expenses.filter((e) => e.date.startsWith(m)).map((e) => e.amount)) }))} /></section>
        <section className="card pad"><h2>Categories</h2><Donut items={byCategory(expenses)} /></section>
      </>}
      {view === "Activity" && <section className="rows">{!activity.length && <Empty title="No activity yet" hint="Payments and expenses appear here." />}
        {activity.map((a) => <button key={a.id} className="item" onClick={() => go(`trips/${a.trip.id}`)}><span className="dot"><Icon name={a.amount > 0 ? "Income" : "Other"} /></span><span className="grow"><b className="clip">{a.label}</b><small>{a.trip.name} · {niceDate(a.date)}</small></span><b className={`num ${a.amount > 0 ? "good" : ""}`}>{a.amount > 0 ? "+" : "−"}{money(Math.abs(a.amount))}</b></button>)}
      </section>}
    </>)}
    {adding && <TripForm onClose={() => setAdding(false)} />}
  </>);
}
