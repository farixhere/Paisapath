"use client";
import { FormEvent, useState } from "react";
import { newId, useStored } from "../../components/ui";
import { Group, groupNet, inr, settleUp, splitEqual, toPaise } from "../../lib/money";

const read = (form: HTMLFormElement) => Object.fromEntries(new FormData(form)) as Record<string, string>;

export default function Groups() {
  const [groups, ready, error, save] = useStored<Group>("paisapath.groups.v1");
  const [open, setOpen] = useState(""), [custom, setCustom] = useState(false), [msg, setMsg] = useState("");
  if (!ready) return <p role="status">{error || "Loading…"}</p>;
  const g = groups.find((x) => x.id === open) ?? groups[0];
  const update = (next: Group) => save(groups.map((x) => (x.id === next.id ? next : x)));

  async function create(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget, v = read(form);
    const members = [...new Set(v.members.split(",").map((m) => m.trim()).filter(Boolean))];
    if (!v.name.trim() || members.length < 2) return setMsg("Add a group name and at least two different members.");
    const group: Group = { id: newId(), name: v.name.trim(), members, expenses: [], settlements: [] };
    if (await save([group, ...groups])) { setOpen(group.id); form.reset(); setMsg("Group created."); }
  }
  async function addExpense(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget, v = read(form), paise = toPaise(v.amount);
    if (!paise || !v.title.trim()) return setMsg("Enter what it was and the amount.");
    const shares = custom
      ? g.members.map((_, i) => { const raw = v[`share${i}`].trim(); return !raw || raw === "0" ? 0 : toPaise(raw) ?? NaN; })
      : splitEqual(paise, g.members.length);
    if (shares.reduce((a, b) => a + b, 0) !== paise) return setMsg(`The shares must add up to ${inr(paise)}.`);
    if (await update({ ...g, expenses: [{ id: newId(), title: v.title.trim(), paise, paidBy: Number(v.paidBy), shares }, ...g.expenses] })) { form.reset(); setMsg("Expense added."); }
  }
  const due = g ? settleUp(groupNet(g)) : [];

  return (<>
    <h1 className="text-2xl">Groups</h1>
    <p className="text-sm text-muted">Group money does not change your Home balance yet.</p>
    <p role="status">{msg || error}</p>
    {g && (<>
      <select aria-label="Group" className="field" value={g.id} onChange={(e) => setOpen(e.target.value)}>
        {groups.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
      </select>
      <section className="card space-y-2 p-4">
        <h2>Who pays whom</h2>
        {!due.length && <p className="text-muted">Everyone is settled.</p>}
        {due.map((t) => (
          <div key={`${t.from}-${t.to}`} className="flex justify-between gap-2">
            <p>{g.members[t.from]} pays {g.members[t.to]} <b className="num">{inr(t.paise)}</b></p>
            <button className="underline" onClick={() => confirm("Record this payment?") && update({ ...g, settlements: [...g.settlements, t] })}>Mark paid</button>
          </div>
        ))}
        {g.settlements.map((t, i) => <p key={i} className="text-sm text-muted">{g.members[t.from]} paid {g.members[t.to]} {inr(t.paise)}</p>)}
      </section>
      <form key={g.id} onSubmit={addExpense} className="card space-y-3 p-4">
        <input name="title" aria-label="Expense" placeholder="What was it for?" className="field" />
        <input name="amount" aria-label="Amount" placeholder="Amount (₹)" inputMode="decimal" className="field" />
        <label className="block">Who paid<select name="paidBy" className="field">{g.members.map((m, i) => <option key={m} value={i}>{m}</option>)}</select></label>
        <label className="flex gap-2"><input type="checkbox" checked={custom} onChange={(e) => setCustom(e.target.checked)} />Split by custom amounts</label>
        {custom && g.members.map((m, i) => <label key={m} className="block">{m}’s share<input name={`share${i}`} inputMode="decimal" className="field" /></label>)}
        <button className="btn">Add expense</button>
      </form>
      {g.expenses.map((x) => (
        <div key={x.id} className="card flex justify-between gap-2 p-4">
          <p>{x.title}<span className="block text-sm text-muted">{g.members[x.paidBy]} paid {inr(x.paise)}</span></p>
          <button className="text-bad" onClick={() => confirm(`Delete “${x.title}”?`) && update({ ...g, expenses: g.expenses.filter((y) => y.id !== x.id) })}>Delete</button>
        </div>
      ))}
    </>)}
    <form onSubmit={create} className="card space-y-3 p-4">
      <h2>New group</h2>
      <input name="name" aria-label="Group name" placeholder="Group name" className="field" />
      <input name="members" aria-label="Members" placeholder="Members, separated by commas" className="field" />
      <button className="btn">Create group</button>
    </form>
  </>);
}
