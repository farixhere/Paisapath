
"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";

type Transaction = {
  id: string;
  name: string;
  category: string;
  amount: number;
};

const initial: Transaction[] = [
  { id: "1", name: "College lunch", category: "Food", amount: -60 },
  { id: "2", name: "Bus ticket", category: "Travel", amount: -35 },
  { id: "3", name: "Pocket money", category: "Income", amount: 1000 },
];

const categories = ["Food", "Travel", "Education", "Shopping", "Other"];

const money = (value: number) =>
  `₹${value.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

export default function Home() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("Food");
  const [type, setType] = useState<"expense" | "income">("expense");
  const [page, setPage] = useState<"dashboard" | "transactions">("dashboard");

  useEffect(() => {
    try {
      const saved = localStorage.getItem("paisapath-transactions");
      setTransactions(saved ? JSON.parse(saved) : initial);
    } catch {
      setTransactions(initial);
    }
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (loaded) {
      localStorage.setItem(
        "paisapath-transactions",
        JSON.stringify(transactions)
      );
    }
  }, [transactions, loaded]);

  const income = transactions
    .filter((t) => t.amount > 0)
    .reduce((sum, t) => sum + t.amount, 0);

  const expenses = -transactions
    .filter((t) => t.amount < 0)
    .reduce((sum, t) => sum + t.amount, 0);

  const breakdown = categories.map((c) => ({
    name: c,
    total: -transactions
      .filter((t) => t.amount < 0 && t.category === c)
      .reduce((sum, t) => sum + t.amount, 0),
  }));

  function addTransaction(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const value = Number(amount);

    if (!name.trim() || !Number.isFinite(value) || value <= 0) return;

    const entry: Transaction = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      name: name.trim(),
      category: type === "income" ? "Income" : category,
      amount: type === "income" ? value : -value,
    };

    setTransactions((previous) => [entry, ...previous]);
    setName("");
    setAmount("");
  }

  function deleteTransaction(id: string) {
    setTransactions((previous) => previous.filter((t) => t.id !== id));
  }

  const field = "w-full rounded-xl border border-slate-200 bg-white p-3 text-slate-900 outline-none focus:border-emerald-500";

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900 md:flex">
      <aside className="border-b bg-white p-5 md:sticky md:top-0 md:h-screen md:w-60 md:shrink-0 md:border-r">
        <h1 className="text-3xl font-bold tracking-tight text-emerald-700">
          PaisaPath
        </h1>
        <p className="mt-1 text-xs text-slate-500">
          Your money, on the right path.
        </p>

        <nav className="mt-5 flex gap-2 md:mt-10 md:flex-col">
          <button
            onClick={() => setPage("dashboard")}
            className={`rounded-xl px-4 py-3 text-left font-medium ${
              page === "dashboard"
                ? "bg-emerald-100 text-emerald-800"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            Dashboard
          </button>
          <button
            onClick={() => setPage("transactions")}
            className={`rounded-xl px-4 py-3 text-left font-medium ${
              page === "transactions"
                ? "bg-emerald-100 text-emerald-800"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            Transactions
          </button>
        </nav>
      </aside>

      <div className="mx-auto w-full max-w-6xl p-4 md:p-8">
        <h2 className="text-3xl font-bold tracking-tight">
          {page === "dashboard" ? "Dashboard" : "Transactions"}
        </h2>
        <p className="mt-1 text-slate-500">
          {page === "dashboard"
            ? "An overview of your money."
            : "View and manage your transaction history."}
        </p>

        {page === "dashboard" && (
          <>
            <section className="mt-6 grid gap-4 sm:grid-cols-3">
              <div className="rounded-2xl bg-emerald-700 p-6 text-white shadow-sm">
                <p className="text-sm text-emerald-100">Total balance</p>
                <p className="mt-3 text-3xl font-bold">
                  {money(income - expenses)}
                </p>
              </div>
              <div className="rounded-2xl border bg-white p-6 shadow-sm">
                <p className="text-sm text-slate-500">Income</p>
                <p className="mt-3 text-3xl font-bold text-emerald-700">
                  {money(income)}
                </p>
              </div>
              <div className="rounded-2xl border bg-white p-6 shadow-sm">
                <p className="text-sm text-slate-500">Expenses</p>
                <p className="mt-3 text-3xl font-bold text-rose-600">
                  {money(expenses)}
                </p>
              </div>
            </section>

            <div className="mt-6 grid items-start gap-6 lg:grid-cols-2">
              <section className="rounded-2xl border bg-white p-5 shadow-sm">
                <h3 className="text-xl font-semibold">Add transaction</h3>
                <form onSubmit={addTransaction} className="mt-4 grid gap-4">
                  <label className="grid gap-1 text-sm font-medium">
                    Transaction type
                    <select
                      className={field}
                      value={type}
                      onChange={(e) =>
                        setType(e.target.value as "expense" | "income")
                      }
                    >
                      <option value="expense">Expense</option>
                      <option value="income">Income</option>
                    </select>
                  </label>
                  <label className="grid gap-1 text-sm font-medium">
                    Description
                    <input
                      className={field}
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. College lunch"
                    />
                  </label>
                  <label className="grid gap-1 text-sm font-medium">
                    Amount (₹)
                    <input
                      className={field}
                      required
                      type="number"
                      min="0.01"
                      step="0.01"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      placeholder="e.g. 50"
                    />
                  </label>
                  {type === "expense" && (
                    <label className="grid gap-1 text-sm font-medium">
                      Category
                      <select
                        className={field}
                        value={category}
                        onChange={(e) => setCategory(e.target.value)}
                      >
                        {categories.map((c) => (
                          <option key={c}>{c}</option>
                        ))}
                      </select>
                    </label>
                  )}
                  <button
                    disabled={!loaded}
                    type="submit"
                    className="rounded-xl bg-emerald-700 px-5 py-3 font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                  >
                    + Add transaction
                  </button>
                </form>
              </section>

              <section className="rounded-2xl border bg-white p-5 shadow-sm">
                <h3 className="text-xl font-semibold">Spending breakdown</h3>
                <p className="mt-1 text-sm text-slate-500">
                  Expenses by category
                </p>
                <div className="mt-5 grid gap-4">
                  {breakdown.map((item) => {
                    const percent = expenses > 0
                      ? (item.total / expenses) * 100
                      : 0;
                    return (
                      <div key={item.name}>
                        <div className="mb-2 flex justify-between text-sm">
                          <span className="font-medium">{item.name}</span>
                          <span>{money(item.total)}</span>
                        </div>
                        <div className="h-3 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-emerald-500"
                            style={{ width: `${percent}%` }}
                          />
                        </div>
                        <p className="mt-1 text-xs text-slate-500">
                          {percent.toFixed(1)}%
                        </p>
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>
          </>
        )}

        <section className="mt-6 rounded-2xl border bg-white p-5 shadow-sm">
          <h3 className="text-xl font-semibold">
            {page === "dashboard" ? "Recent transactions" : "All transactions"}
          </h3>
          {loaded && transactions.length === 0 && (
            <p className="mt-4 text-slate-500">No transactions yet.</p>
          )}
          {(page === "dashboard" ? transactions.slice(0, 5) : transactions)
            .map((t) => (
              <div
                key={t.id}
                className="flex flex-wrap items-center justify-between gap-3 border-b py-4 last:border-b-0"
              >
                <div>
                  <p className="font-medium">{t.name}</p>
                  <p className="text-sm text-slate-500">{t.category}</p>
                </div>
                <div className="flex items-center gap-4">
                  <span className={`font-semibold ${
                    t.amount > 0 ? "text-emerald-700" : "text-rose-600"
                  }`}>
                    {t.amount > 0 ? "+" : "-"}{money(Math.abs(t.amount))}
                  </span>
                  <button
                    onClick={() => deleteTransaction(t.id)}
                    className="text-sm text-rose-600 hover:underline"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          {page === "dashboard" && transactions.length > 5 && (
            <button
              onClick={() => setPage("transactions")}
              className="mt-4 text-sm font-medium text-emerald-700"
            >
              View all transactions →
            </button>
          )}
        </section>
      </div>
    </main>
  );
}
