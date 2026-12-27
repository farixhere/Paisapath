"use client";
import { useState, type FormEvent } from "react";
import { loanTotals, localDate, money, nameForPhone, newId, offsetBatches, owed, parseAmount, people, personKey, settle, sum, undoBatches, type Loan, type Person } from "../lib/data";
import { ContactButton, NudgeSheet } from "./Nudge";
import { Amount, Empty, Field, Icon, Sheet, Tabs, niceDate, useApp } from "./ui";
import { Pip } from "./Pip";

const fields = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); return Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>; };

function LoanForm({ loan, who, onClose }: { loan?: Loan; who?: Person; onClose: () => void }) {
  const { data, update, ask, toast } = useApp();
  const [direction, setDirection] = useState<Loan["direction"]>(loan?.direction ?? "lent"), [error, setError] = useState("");
  const known = people(data.loans);
  const [person, setPerson] = useState(loan?.person ?? who?.name ?? ""), [phone, setPhone] = useState(loan?.phone ?? who?.phone ?? "");
  const match = known.find((p) => p.key === personKey(person));
  const suggestions = match ? [] : known.filter((p) => p.key.includes(personKey(person))).slice(0, 6);
  // Picking a known name brings their saved number along.
  const typed = (value: string) => { setPerson(value); const found = known.find((p) => p.key === personKey(value)); if (found?.phone) setPhone(found.phone); };
  function submit(e: FormEvent<HTMLFormElement>) {
    const v = fields(e), amount = parseAmount(v.amount), name = match?.name ?? person.trim();
    if (!name || !amount) return setError("Enter a name and an amount above zero.");
    if (loan && amount < loanTotals(loan).paid) return setError(`${money(loanTotals(loan).paid)} is already paid back, so it can’t be less than that.`);
    const next: Loan = { id: loan?.id ?? newId(), payments: loan?.payments ?? [], person: name, phone: phone.trim() || undefined, direction, amount, date: v.date || localDate(), due: v.due, note: v.note.trim() };
    const moved = loan && (personKey(loan.person) !== personKey(name) || loan.direction !== direction);
    const base = moved ? undoBatches(data.loans, offsetBatches(loan)) : data.loans;
    if (moved) next.payments = base.find((l) => l.id === loan.id)!.payments;
    if (update({ loans: loan ? base.map((l) => (l.id === loan.id ? next : l)) : [next, ...base] })) { toast(loan ? "Updated" : "Noted. I’ll remember, even if they don’t."); onClose(); }
  }
  async function remove() {
    if (!loan || !(await ask(`Delete this ${money(loan.amount)} entry?`, "Delete"))) return;
    if (update({ loans: undoBatches(data.loans, offsetBatches(loan)).filter((l) => l.id !== loan.id) })) { toast("Deleted"); onClose(); }
  }
  return (
    <Sheet title={loan ? "Edit entry" : "New entry"} onClose={onClose}>
      <form className="stack" onSubmit={submit} noValidate>
        <div className="segment">{(["lent", "borrowed"] as const).map((d) => <button type="button" key={d} aria-pressed={direction === d} onClick={() => setDirection(d)}>{d === "lent" ? "I gave" : "I took"}</button>)}</div>
        <Field label="Amount (₹)"><input name="amount" inputMode="decimal" className="big" defaultValue={loan?.amount} autoFocus /></Field>
        <Field label={direction === "lent" ? "Who did you give it to?" : "Who did you take it from?"}><input name="person" maxLength={40} value={person} onChange={(e) => typed(e.target.value)} /></Field>
        {suggestions.length > 0 && <div className="chips">{suggestions.map((p) => <button type="button" key={p.key} onClick={() => typed(p.name)}>{p.name}</button>)}</div>}
        {match && !loan && <p className="muted small">Adds to {match.name}’s account ({match.net === 0 ? "even now" : `${match.net > 0 ? "owes you" : "you owe"} ${money(Math.abs(match.net))}`}).</p>}
        <ContactButton onPick={(n, p) => { const name = nameForPhone(data.loans, p) ?? n.slice(0, 40); if (name) setPerson(name); setPhone(p); }} />
        <Field label="Mobile number (optional, for reminders)"><input type="tel" inputMode="tel" maxLength={20} value={phone} onChange={(e) => setPhone(e.target.value)} /></Field>
        <Field label="Date"><input type="date" name="date" defaultValue={loan?.date ?? localDate()} /></Field>
        <Field label="Return by (optional)"><input type="date" name="due" defaultValue={loan?.due} /></Field>
        <Field label="Note (optional)"><input name="note" maxLength={120} defaultValue={loan?.note} /></Field>
        {error && <p role="alert" className="bad">{error}</p>}
        <button className="btn">Save</button>
        {loan && <button type="button" className="btn danger" onClick={remove}>Delete this entry</button>}
      </form>
    </Sheet>
  );
}

function ContactSheet({ who, onDone, onClose }: { who: Person; onDone: (key: string) => void; onClose: () => void }) {
  const { data, update, ask, toast } = useApp();
  const [name, setName] = useState(who.name), [phone, setPhone] = useState(who.phone ?? ""), [error, setError] = useState("");
  async function save() {
    const other = people(data.loans).find((p) => p.key === personKey(name) && p.key !== who.key);
    const next = other?.name ?? name.trim();
    if (!next) return setError("Enter a name.");
    if (other && !(await ask(`Combine ${who.name} with ${other.name}? This can’t be split again in one tap.`, "Combine"))) return;
    const mine = new Set(who.entries.map((l) => l.id));
    if (update({ loans: data.loans.map((l) => (mine.has(l.id) ? { ...l, person: next, phone: phone.trim() || undefined } : l)) })) { toast("Saved"); onDone(personKey(next)); onClose(); }
  }
  return (
    <Sheet title="Name and number" onClose={onClose}>
      <div className="stack">
        <ContactButton onPick={(n, p) => { if (n) setName(n.slice(0, 40)); setPhone(p); }} />
        <Field label="Name"><input maxLength={40} value={name} onChange={(e) => setName(e.target.value)} /></Field>
        <Field label="Mobile number"><input type="tel" inputMode="tel" maxLength={20} value={phone} onChange={(e) => setPhone(e.target.value)} /></Field>
        {error && <p role="alert" className="bad">{error}</p>}
        <button type="button" className="btn" onClick={save}>Save</button>
      </div>
    </Sheet>
  );
}

function PersonSheet({ who, onKey, onClose }: { who: Person; onKey: (key: string) => void; onClose: () => void }) {
  const { data, update, ask, toast, party } = useApp();
  const [form, setForm] = useState<{ loan?: Loan } | null>(null), [error, setError] = useState(""), [nudging, setNudging] = useState(false), [contact, setContact] = useState(false);
  const left = Math.abs(who.net), lent = who.net > 0, done = !who.gave && !who.took;
  function record(amount: number, date: string) {
    if (!update({ loans: settle(data.loans, who.key, amount, date) })) return false;
    if (amount === left) { party(); toast("All settled. Friendship survives!"); } else toast(`${money(amount)} noted, ${money(sum([left, -amount]))} to go`);
    return true;
  }
  function part(e: FormEvent<HTMLFormElement>) {
    const el = e.currentTarget, v = fields(e), amount = parseAmount(v.amount);
    if (!amount) return setError("Enter an amount above zero.");
    if (amount > left) return setError(`Only ${money(left)} is left.`);
    setError("");
    if (record(amount, v.date || localDate())) el.reset();
  }
  const batches = new Map<string, { date: string; cash: number[]; offset: number[] }>();
  for (const p of who.entries.flatMap((l) => l.payments)) {
    const id = p.batch ?? p.id, row = batches.get(id) ?? { date: p.date, cash: [], offset: [] };
    (p.offset ? row.offset : row.cash).push(p.amount);
    batches.set(id, row);
  }
  const history = [
    ...who.entries.map((l) => ({ id: l.id, date: l.date, loan: l as Loan | undefined, title: `${l.direction === "lent" ? "You gave" : "You took"} ${money(l.amount)}`, note: [l.note, l.due && `return by ${niceDate(l.due)}`, loanTotals(l).settled && "settled"].filter(Boolean).join(", ") })),
    ...[...batches].map(([id, b]) => ({ id, date: b.date, loan: undefined, title: b.cash.length ? `${money(sum(b.cash))} paid back` : "Cancelled out", note: b.offset.length && b.cash.length ? "rest cancelled out" : "" })),
  ].sort((a, b) => b.date.localeCompare(a.date));
  async function undo(id: string, title: string) {
    if (await ask(`Remove “${title}”?`, "Remove")) update({ loans: undoBatches(data.loans, new Set([id])) });
  }
  async function removeAll() {
    if (!(await ask(`Delete ${who.name} and all their entries?`, "Delete"))) return;
    if (update({ loans: data.loans.filter((l) => personKey(l.person) !== who.key) })) { toast("Deleted"); onClose(); }
  }
  return (
    <Sheet title={who.name} onClose={onClose}>
      <p className="hero-amount num center"><Amount value={left} /></p>
      <p className="center muted">{done ? "All settled" : who.net === 0 ? "Even. You owe each other the same." : lent ? `${who.name} owes you` : `You owe ${who.name}`}</p>
      {who.gave > 0 && who.took > 0 && <p className="center muted small">{money(who.gave)} to get, minus {money(who.took)} you owe</p>}
      {done && <div className="center"><Pip mood="celebrating" /></div>}
      <div className="row"><button className="btn" onClick={() => setForm({})}>+ Add more</button><button className="btn ghost" onClick={() => setContact(true)}>Name and number</button></div>
      {left > 0 && <form className="stack" onSubmit={part} noValidate>
        <Field label={lent ? "Got some back? Amount (₹)" : "Paid some back? Amount (₹)"}><input name="amount" inputMode="decimal" /></Field>
        <Field label="Date"><input type="date" name="date" defaultValue={localDate()} /></Field>
        {error && <p role="alert" className="bad">{error}</p>}
        <button className="btn">Save payment</button>
        <button type="button" className="btn ghost" onClick={() => record(left, localDate())}>{lent ? "Got it all back" : "Paid it all"}</button>
        {lent && <button type="button" className="btn ghost with-icon" onClick={() => setNudging(true)}><Icon name="alert" />Send a friendly nudge</button>}
      </form>}
      {!done && who.net === 0 && <button className="btn ghost" onClick={() => record(0, localDate())}>Mark as settled</button>}
      <div className="rows">{history.map((h) => <div key={h.id} className="item"><span className="grow"><b>{h.title}</b><small>{[niceDate(h.date), h.note].filter(Boolean).join(", ")}</small></span>{h.loan ? <button className="link" onClick={() => setForm({ loan: h.loan })}>Edit</button> : <button className="link bad" onClick={() => undo(h.id, h.title)}>Remove</button>}</div>)}</div>
      <button className="link bad" onClick={removeAll}>Delete this person</button>
      {form && <LoanForm loan={form.loan} who={who} onClose={() => setForm(null)} />}
      {contact && <ContactSheet who={who} onDone={onKey} onClose={() => setContact(false)} />}
      {nudging && <NudgeSheet name={who.name} phone={who.phone} amount={left} since={niceDate(who.since)} onPhone={(phone) => update({ loans: data.loans.map((l) => (personKey(l.person) === who.key ? { ...l, phone: phone || undefined } : l)) })} onClose={() => setNudging(false)} />}
    </Sheet>
  );
}

export function Lend() {
  const { data } = useApp();
  const [view, setView] = useState<"To get" | "To pay" | "Settled">("To get"), [adding, setAdding] = useState(false), [openKey, setOpenKey] = useState("");
  const { toGet, toPay } = owed(data.loans), all = people(data.loans), today = localDate();
  const list = all.filter((p) => (view === "To get" ? p.net > 0 : view === "To pay" ? p.net < 0 : p.net === 0)).sort((a, b) => Math.abs(b.net) - Math.abs(a.net));
  const open = all.find((p) => p.key === openKey);
  return (<>
    <section className="hero center">
      <div className="row between"><h1>Lend & Borrow</h1><button className="round glass" aria-label="New entry" onClick={() => setAdding(true)}><Icon name="plus" /></button></div>
      <Pip mood={all.some((p) => !!p.due && p.due < today) ? "reminding" : toPay > toGet ? "thinking" : "happy"} />
      <span className="label">You will get back</span>
      <p className="hero-amount num"><Amount value={toGet} /></p>
      <span className="chip">You owe {money(toPay)}</span>
    </section>
    <Tabs items={["To get", "To pay", "Settled"] as const} value={view} onChange={setView} />
    {!list.length && <Empty mood={view === "Settled" ? "reminding" : view === "To get" ? "happy" : "celebrating"} title={view === "Settled" ? "Nothing settled yet" : view === "To get" ? "Nobody owes you" : "You owe nobody"} hint={view === "Settled" ? "Paid-back entries land here." : "Tap + when money changes hands."} />}
    <div className="rows">{list.map((p) => { const late = !!p.due && p.due < today, count = p.entries.length; return (
      <button key={p.key} className="item" onClick={() => setOpenKey(p.key)}>
        <span className="dot avatar">{p.name.slice(0, 1).toUpperCase()}</span>
        <span className="grow"><b className="clip">{p.name}</b><small className={late ? "bad late" : ""}>{late && <Icon name="clock" />}{late ? `Overdue since ${niceDate(p.due)}` : `${count} ${count === 1 ? "entry" : "entries"}`}</small></span>
        <b className={`num ${p.net > 0 ? "good" : ""}`}>{money(Math.abs(p.net))}</b>
      </button>); })}</div>
    <button className="btn" onClick={() => setAdding(true)}>+ Add entry</button>
    {adding && <LoanForm onClose={() => setAdding(false)} />}
    {open && <PersonSheet who={open} onKey={setOpenKey} onClose={() => setOpenKey("")} />}
  </>);
}
