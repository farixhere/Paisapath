"use client";
import Link from "next/link";
import { useState } from "react";
import { Eye, EyeOff, Minus, Plus } from "lucide-react";
import { TxRow, useStored, useTx } from "../components/ui";
import { Loan, inr, loanSummary, localDate, totals } from "../lib/money";
import { supabase } from "../lib/supabase";

export default function HomePage() {
  const { txs, ready, error } = useTx();
  const [loans, loansReady, loansError] = useStored<Loan>("paisapath.loans.v1");
  const [hidden, setHidden] = useState(false);
  if (!ready || !loansReady) return <p role="status">{error || loansError || "Loading…"}</p>;

  const today = localDate();
  const all = totals(txs), month = totals(txs, today.slice(0, 7));
  const loan = loanSummary(loans);
  const show = (p: number) => (hidden ? "₹ ••••" : inr(p));
  const week = [6, 5, 4, 3, 2, 1, 0].map((n) => {
    const d = new Date(); d.setDate(d.getDate() - n);
    const key = localDate(d);
    return { key, label: d.toLocaleDateString("en-IN", { weekday: "short" }), spent: totals(txs, key).spent };
  });
  const max = Math.max(1, ...week.map((d) => d.spent));
  const recent = [...txs].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);

  return (<>
    <h1 className="text-2xl">Your money today</h1>
    {supabase && <button className="underline" onClick={() => supabase!.auth.signOut().then(() => location.assign("/welcome"))}>Sign out</button>}
    <section className="space-y-4 rounded-3xl bg-forest p-6 text-white">
      <div className="flex items-center justify-between">
        <p>Available balance</p>
        <button className="p-2" onClick={() => setHidden(!hidden)} aria-label={hidden ? "Show amounts" : "Hide amounts"}>{hidden ? <EyeOff /> : <Eye />}</button>
      </div>
      <p className="num text-4xl font-bold">{show(all.balance + loan.cash)}</p>
      <div className="grid grid-cols-2 border-t border-white/40 pt-4 text-sm">
        <p>Income this month<b className="num block text-lg">{show(month.income)}</b></p>
        <p>Spent this month<b className="num block text-lg">{show(month.spent)}</b></p>
      </div>
    </section>
    <div className="grid grid-cols-2 gap-3">
      <Link href="/add" className="card flex justify-center gap-2 p-4"><Minus className="text-bad" />Expense</Link>
      <Link href="/add?type=income" className="card flex justify-center gap-2 p-4"><Plus className="text-good" />Income</Link>
    </div>
    <div className="grid grid-cols-2 gap-3">
      <Link href="/loans" className="card p-4">Owed to you<b className="num block text-good">{show(loan.owedToMe)}</b></Link>
      <Link href="/loans" className="card p-4">You owe<b className="num block text-bad">{show(loan.iOwe)}</b></Link>
    </div>
    <section className="card p-5">
      <h2>Last 7 days</h2>
      <p className="text-sm text-muted">{show(week.reduce((a, d) => a + d.spent, 0))} spent</p>
      <div className="mt-4 flex h-32 items-end gap-2">
        {week.map((d) => (
          <div key={d.key} title={show(d.spent)} className="flex h-full flex-1 flex-col justify-end text-center text-xs text-muted">
            <div className={`rounded-t-md ${d.key === today ? "bg-good" : "bg-mint"}`} style={{ height: `${(d.spent / max) * 80}%` }} />
            {d.label}
          </div>
        ))}
      </div>
    </section>
    <section className="space-y-3">
      <div className="flex justify-between"><h2 className="text-xl">Recent activity</h2><Link href="/transactions">See all</Link></div>
      {!recent.length && <p className="card p-5 text-muted">Nothing yet. Add your first income or expense.</p>}
      {recent.map((t) => <TxRow key={t.id} t={t} />)}
    </section>
  </>);
}
