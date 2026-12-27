"use client";
import { useState } from "react";
import { localDate, money, owed, totals, tripStatus, tripTotals, type Tx } from "../lib/data";
import { Amount, Bar, Empty, Icon, useApp } from "./ui";
import { TxDetails, TxForm, TxList } from "./Transactions";
import { BudgetForm, budgetRows } from "./Insights";
import { worstLevel } from "../lib/budget";
import { PipSays } from "./Pip";

export function Home() {
  const { data, go } = useApp();
  const [limiting, setLimiting] = useState(false), [adding, setAdding] = useState<"income" | "expense" | null>(null), [open, setOpen] = useState<Tx | null>(null), [hidden, setHidden] = useState(false);
  const month = localDate().slice(0, 7), all = totals(data.transactions), now = totals(data.transactions, month);
  const limits = budgetRows(data, month), monthly = data.budgets.monthly;
  const alert = limits.filter((r) => r.spent >= r.limit * 0.8).sort((a, b) => b.spent / b.limit - a.spent / a.limit)[0];
  const trip = data.trips.find((t) => tripStatus(t) === "Ongoing") ?? data.trips.find((t) => tripStatus(t) !== "Completed");
  const show = (v: number) => (hidden ? "₹ ••••" : <Amount value={v} />);
  const recent = [...data.transactions].sort((a, b) => (b.date ?? "").localeCompare(a.date ?? "")).slice(0, 5);
  const due = owed(data.loans);
  const over = !!alert && alert.spent > alert.limit;
  const [mood, quip] = !data.transactions.length ? (["neutral", "I’m PIP. Add your first entry and I’ll start keeping watch."] as const)
    : all.balance < 0 ? (["thinking", "We’re below zero. Deep breaths."] as const)
      : over ? (["thinking", "Budget crossed. The snacks are suspects."] as const)
        : due.toGet > 0 ? (["reminding", `${money(due.toGet)} is still out there. Worth a nudge?`] as const)
          : (["happy", now.balance >= 0 ? "Looking good. Stay on the path." : "Spending a bit fast this month."] as const);
  const hour = new Date().getHours(), name = data.settings.name.trim().split(" ")[0];
  const hello = `${hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening"}${name ? `, ${name}` : ""}`;
  return (<>
    <section className={`hero center ${worstLevel(limits)}`}>
      <div className="row between">
        <button className="round glass" aria-label="Profile and settings" onClick={() => go("settings")}>{data.settings.name ? data.settings.name.slice(0, 1).toUpperCase() : <Icon name="user" />}</button>
        <button className="round glass" aria-label={hidden ? "Show amounts" : "Hide amounts"} onClick={() => setHidden(!hidden)}><Icon name={hidden ? "eyeOff" : "eye"} /></button>
      </div>
      <span className="label">Balance</span>
      <p className="hero-amount num">{show(all.balance)}</p>
      <span className="chip"><Icon name={now.balance < 0 ? "down" : "up"} />{hidden ? "••••" : `${now.balance < 0 ? "−" : "+"}${money(Math.abs(now.balance))}`} this month</span>
      <button className="meter" onClick={() => setLimiting(true)}>
        {monthly ? <>
          <span className="row between"><span>{now.spent > monthly ? "Over this month’s limit" : "This month’s limit"}</span><b className="num">{hidden ? "••••" : now.spent > monthly ? `${money(now.spent - monthly)} over` : `${money(monthly - now.spent)} left`}</b></span>
          <span className="track"><i style={{ width: `${Math.min(100, (now.spent / monthly) * 100)}%` }} /></span>
        </> : <span className="row between"><span>Set a monthly limit</span><Icon name="chevron" /></span>}
      </button>
      <div className="stack-cards">
        <div><span>Total income</span><b className="num">{show(all.income)}</b></div>
        <div><span>Total expenses</span><b className="num">{show(all.spent)}</b></div>
      </div>
    </section>
    <div className="actions">
      <button className="pill" onClick={() => setAdding("income")}><Icon name="down" />Income</button>
      <button className="round" aria-label="All transactions" onClick={() => go("transactions")}><Icon name="swap" /></button>
      <button className="pill" onClick={() => setAdding("expense")}><Icon name="up" />Expense</button>
    </div>
    <PipSays mood={mood} title={hello}>{quip}</PipSays>
    <div className="grid two">
      <button className="tile lime" onClick={() => go("lend")}><span>You will get</span><b className="num">{hidden ? "••••" : money(due.toGet)}</b></button>
      <button className="tile peach" onClick={() => go("lend")}><span>You owe</span><b className="num">{hidden ? "••••" : money(due.toPay)}</b></button>
    </div>
    {alert && <button className="alert" onClick={() => go("insights")}><Icon name="bell" />{alert.spent > alert.limit ? `${alert.name}: ${money(alert.spent - alert.limit)} over budget` : `${alert.name}: ${Math.floor((alert.spent / alert.limit) * 100)}% of budget used`}</button>}
    <div className="row between"><h2>Recent Transactions</h2><button className="link muted" onClick={() => go("transactions")}>View All</button></div>
    {recent.length ? <TxList items={recent} onOpen={setOpen} /> : <Empty title="No transactions yet" hint="Add your first income or expense." mood="neutral" />}
    {trip && <button className="card pad trip" onClick={() => go(`trips/${trip.id}`)}><Bar label={trip.name} value={tripTotals(trip).collected} max={trip.target} note={`${Math.round(tripTotals(trip).progress)}% collected`} /></button>}
    {limiting && <BudgetForm onClose={() => setLimiting(false)} />}
    {adding && <TxForm type={adding} onClose={() => setAdding(null)} />}
    {open && <TxDetails tx={open} onClose={() => setOpen(null)} />}
  </>);
}
