"use client";
import { FormEvent, useState } from "react";
import { newId, useStored } from "../../components/ui";
import { Loan, inr, loanState, localDate, toPaise } from "../../lib/money";

export default function Loans() {
  const [loans, ready, error, save] = useStored<Loan>("paisapath.loans.v1");
  const [msg, setMsg] = useState("");
  if (!ready) return <p role="status">{error || "Loading…"}</p>;

  async function add(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget, v = Object.fromEntries(new FormData(form)) as Record<string, string>;
    const paise = toPaise(v.amount);
    if (!paise || !v.person.trim()) return setMsg("Enter a name and an amount above zero.");
    const loan: Loan = { id: newId(), dir: v.dir as Loan["dir"], person: v.person.trim(), paise, date: v.date, due: v.due, note: v.note, repayments: [] };
    if (await save([loan, ...loans])) { form.reset(); setMsg("Saved."); }
  }
  async function repay(e: FormEvent<HTMLFormElement>, id: string, remaining: number) {
    e.preventDefault();
    const form = e.currentTarget, paise = toPaise(String(new FormData(form).get("amount")));
    if (!paise || paise > remaining) return setMsg(`Enter an amount up to ${inr(remaining)}.`);
    if (await save(loans.map((l) => (l.id === id ? { ...l, repayments: [...l.repayments, { paise, date: localDate() }] } : l)))) { form.reset(); setMsg("Repayment saved."); }
  }

  return (<>
    <h1 className="text-2xl">Borrow and lend</h1>
    <form onSubmit={add} className="card space-y-3 p-4">
      <select name="dir" aria-label="Type" className="field"><option value="lent">I gave money</option><option value="borrowed">I borrowed money</option></select>
      <input name="person" aria-label="Person" placeholder="Person’s name" className="field" />
      <input name="amount" aria-label="Amount" placeholder="Amount (₹)" inputMode="decimal" className="field" />
      <label className="block">Date<input type="date" name="date" required defaultValue={localDate()} className="field" /></label>
      <label className="block">Due date (optional)<input type="date" name="due" className="field" /></label>
      <input name="note" aria-label="Description" placeholder="What was it for?" className="field" />
      <button className="btn">Save record</button>
    </form>
    <p role="status">{msg || error}</p>
    {!loans.length && <p className="card p-5 text-muted">No loans recorded.</p>}
    {loans.map((l) => {
      const s = loanState(l.paise, l.repayments.map((r) => r.paise));
      return (
        <section key={l.id} className="card space-y-2 p-4">
          <h2>{!s.remaining ? `Settled with ${l.person}` : l.dir === "lent" ? `${l.person} owes you ${inr(s.remaining)}` : `You owe ${l.person} ${inr(s.remaining)}`}</h2>
          <p className="text-sm text-muted">{s.status}. {inr(s.paid)} of {inr(l.paise)} repaid. Given on {l.date}{l.due && `, due ${l.due}`}.</p>
          {l.note && <p>{l.note}</p>}
          {l.repayments.map((r, i) => <p key={i} className="text-sm">Repaid {inr(r.paise)} on {r.date}</p>)}
          {s.remaining > 0 && (
            <form onSubmit={(e) => repay(e, l.id, s.remaining)} className="flex gap-2">
              <input name="amount" aria-label="Repayment amount" placeholder="Repayment (₹)" inputMode="decimal" className="field" />
              <button className="btn w-auto">Record</button>
            </form>
          )}
          <button className="text-sm text-bad" onClick={() => confirm(`Delete the record for ${l.person}?`) && save(loans.filter((x) => x.id !== l.id))}>Delete</button>
        </section>
      );
    })}
  </>);
}
