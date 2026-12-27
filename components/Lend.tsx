"use client";
import { useState, type FormEvent } from "react";
import { loanTotals, localDate, money, newId, owed, parseAmount, sum, type Loan } from "../lib/data";
import { ContactButton, NudgeSheet } from "./Nudge";
import { Amount, Empty, Field, Icon, Sheet, Tabs, niceDate, useApp } from "./ui";
import { Pip } from "./Pip";

const fields = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); return Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>; };

function LoanForm({ loan, onClose }: { loan?: Loan; onClose: () => void }) {
  const { data, update, toast } = useApp();
  const [direction, setDirection] = useState<Loan["direction"]>(loan?.direction ?? "lent"), [error, setError] = useState("");
  const names = [...new Set(data.loans.map((l) => l.person))];
  const [person, setPerson] = useState(loan?.person ?? ""), [phone, setPhone] = useState(loan?.phone ?? "");
  // Picking a known name brings their saved number along.
  const typed = (value: string) => { setPerson(value); const known = data.loans.find((l) => l.person === value && l.phone); if (known) setPhone(known.phone!); };
  function submit(e: FormEvent<HTMLFormElement>) {
    const v = fields(e), amount = parseAmount(v.amount), name = person.trim();
    if (!name || !amount) return setError("Enter a name and an amount above zero.");
    if (loan && amount < loanTotals(loan).paid) return setError(`${money(loanTotals(loan).paid)} is already paid back, so it can’t be less than that.`);
    const next: Loan = { id: loan?.id ?? newId(), payments: loan?.payments ?? [], person: name, phone: phone.trim() || undefined, direction, amount, date: v.date || localDate(), due: v.due, note: v.note.trim() };
    if (update({ loans: loan ? data.loans.map((l) => (l.id === loan.id ? next : l)) : [next, ...data.loans] })) { toast(loan ? "Updated" : "Noted. I’ll remember, even if they don’t."); onClose(); }
  }
  return (
    <Sheet title={loan ? "Edit entry" : "New entry"} onClose={onClose}>
      <form className="stack" onSubmit={submit} noValidate>
        <div className="segment">{(["lent", "borrowed"] as const).map((d) => <button type="button" key={d} aria-pressed={direction === d} onClick={() => setDirection(d)}>{d === "lent" ? "I gave" : "I took"}</button>)}</div>
        <Field label="Amount (₹)"><input name="amount" inputMode="decimal" className="big" defaultValue={loan?.amount} autoFocus /></Field>
        <Field label={direction === "lent" ? "Who did you give it to?" : "Who did you take it from?"}><input name="person" list="people" maxLength={40} value={person} onChange={(e) => typed(e.target.value)} /></Field>
        <ContactButton onPick={(n, p) => { if (n) setPerson(n.slice(0, 40)); setPhone(p); }} />
        <Field label="Mobile number (optional, for reminders)"><input type="tel" inputMode="tel" maxLength={20} value={phone} onChange={(e) => setPhone(e.target.value)} /></Field>
        <datalist id="people">{names.map((n) => <option key={n} value={n} />)}</datalist>
        <Field label="Date"><input type="date" name="date" defaultValue={loan?.date ?? localDate()} /></Field>
        <Field label="Return by (optional)"><input type="date" name="due" defaultValue={loan?.due} /></Field>
        <Field label="Note (optional)"><input name="note" maxLength={120} defaultValue={loan?.note} /></Field>
        {error && <p role="alert" className="bad">{error}</p>}
        <button className="btn">Save</button>
      </form>
    </Sheet>
  );
}

function LoanSheet({ loan, onClose }: { loan: Loan; onClose: () => void }) {
  const { data, update, ask, toast, party } = useApp();
  const [editing, setEditing] = useState(false), [error, setError] = useState(""), [nudging, setNudging] = useState(false);
  const t = loanTotals(loan), lent = loan.direction === "lent";
  if (editing) return <LoanForm loan={loan} onClose={onClose} />;
  const replace = (next: Loan) => update({ loans: data.loans.map((l) => (l.id === loan.id ? next : l)) });
  function record(amount: number, date: string) {
    if (!replace({ ...loan, payments: [...loan.payments, { id: newId(), amount, date }] })) return false;
    if (amount >= t.left) { party(); toast("All settled. Friendship survives!"); } else toast(`${money(amount)} noted, ${money(sum([t.left, -amount]))} to go`);
    return true;
  }
  function part(e: FormEvent<HTMLFormElement>) {
    const form = e.currentTarget, v = fields(e), amount = parseAmount(v.amount);
    if (!amount) return setError("Enter an amount above zero.");
    if (amount > t.left) return setError(`Only ${money(t.left)} is left.`);
    setError("");
    if (record(amount, v.date || localDate())) form.reset();
  }
  async function removePayment(id: string, amount: number) {
    if (await ask(`Remove the ${money(amount)} repayment?`, "Remove")) replace({ ...loan, payments: loan.payments.filter((p) => p.id !== id) });
  }
  async function remove() {
    if (!(await ask(`Delete this entry for ${loan.person}?`, "Delete"))) return;
    if (update({ loans: data.loans.filter((l) => l.id !== loan.id) })) { toast("Deleted"); onClose(); }
  }
  return (
    <Sheet title={loan.person} onClose={onClose}>
      <p className="muted">{lent ? "You gave" : "You took"} {money(loan.amount)} on {niceDate(loan.date)}{loan.due ? ` · return by ${niceDate(loan.due)}` : ""}{loan.note ? ` · ${loan.note}` : ""}</p>
      <p className="hero-amount num center"><Amount value={t.left} /></p>
      <p className="center muted">{t.settled ? "Settled" : `left · ${money(t.paid)} paid back`}</p>
      {t.settled && <div className="center"><Pip mood="celebrating" /></div>}
      <div className="track"><i style={{ width: `${Math.min(100, (t.paid / loan.amount) * 100)}%` }} /></div>
      {!t.settled && <form className="stack" onSubmit={part} noValidate>
        <Field label={lent ? "Got some back? Amount (₹)" : "Paid some back? Amount (₹)"}><input name="amount" inputMode="decimal" /></Field>
        <Field label="Date"><input type="date" name="date" defaultValue={localDate()} /></Field>
        {error && <p role="alert" className="bad">{error}</p>}
        <button className="btn">Save part payment</button>
        <button type="button" className="btn ghost" onClick={() => record(t.left, localDate())}>{lent ? "Got it all back" : "Paid it all"}</button>
        {lent && <button type="button" className="btn ghost with-icon" onClick={() => setNudging(true)}><Icon name="alert" />Send a friendly nudge</button>}
      </form>}
      {loan.payments.length > 0 && <div className="rows">{loan.payments.map((p) => <div key={p.id} className="item"><span className="grow"><b>{money(p.amount)}</b><small>{niceDate(p.date)}</small></span><button className="link bad" onClick={() => removePayment(p.id, p.amount)}>Remove</button></div>)}</div>}
      <div className="row"><button className="btn ghost" onClick={() => setEditing(true)}>Edit</button><button className="btn danger" onClick={remove}>Delete</button></div>
      {nudging && <NudgeSheet name={loan.person} phone={loan.phone} amount={t.left} since={niceDate(loan.date)} onPhone={(phone) => replace({ ...loan, phone: phone || undefined })} onClose={() => setNudging(false)} />}
    </Sheet>
  );
}

export function Lend() {
  const { data } = useApp();
  const [view, setView] = useState<"To get" | "To pay" | "Settled">("To get"), [adding, setAdding] = useState(false), [openId, setOpenId] = useState("");
  const { toGet, toPay } = owed(data.loans);
  const list = data.loans.filter((l) => { const s = loanTotals(l).settled; return view === "Settled" ? s : !s && l.direction === (view === "To get" ? "lent" : "borrowed"); });
  const open = data.loans.find((l) => l.id === openId), today = localDate();
  return (<>
    <section className="hero center">
      <div className="row between"><h1>Lend & Borrow</h1><button className="round glass" aria-label="New entry" onClick={() => setAdding(true)}><Icon name="plus" /></button></div>
      <Pip mood={data.loans.some((x) => !loanTotals(x).settled && !!x.due && x.due < today) ? "reminding" : toPay > toGet ? "thinking" : "happy"} />
      <span className="label">You will get back</span>
      <p className="hero-amount num"><Amount value={toGet} /></p>
      <span className="chip">You owe {money(toPay)}</span>
    </section>
    <Tabs items={["To get", "To pay", "Settled"] as const} value={view} onChange={setView} />
    {!list.length && <Empty mood={view === "Settled" ? "reminding" : view === "To get" ? "happy" : "celebrating"} title={view === "Settled" ? "Nothing settled yet" : view === "To get" ? "Nobody owes you" : "You owe nobody"} hint={view === "Settled" ? "Paid-back entries land here." : "Tap + when money changes hands."} />}
    <div className="rows">{list.map((l) => { const t = loanTotals(l), late = !t.settled && !!l.due && l.due < today; return (
      <button key={l.id} className="item" onClick={() => setOpenId(l.id)}>
        <span className="dot avatar">{l.person.slice(0, 1).toUpperCase()}</span>
        <span className="grow"><b className="clip">{l.person}</b><small className={late ? "bad late" : ""}>{late && <Icon name="clock" />}{late ? `Overdue since ${niceDate(l.due)}` : t.paid && !t.settled ? `${money(t.paid)} of ${money(l.amount)} back` : niceDate(l.date)}</small></span>
        <b className={`num ${l.direction === "lent" ? "good" : ""}`}>{money(t.settled ? l.amount : t.left)}</b>
      </button>); })}</div>
    <button className="btn" onClick={() => setAdding(true)}>+ Add entry</button>
    {adding && <LoanForm onClose={() => setAdding(false)} />}
    {open && <LoanSheet key={open.id} loan={open} onClose={() => setOpenId("")} />}
  </>);
}
