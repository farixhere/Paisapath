
"use client";

import { FormEvent, useEffect, useRef, useState } from "react";

type Contributor = {
  id: string;
  name: string;
  expected: number;
};

type Payment = {
  id: string;
  contributorId: string;
  amount: number;
  date: string;
};

type Expense = {
  id: string;
  title: string;
  category: string;
  amount: number;
  date: string;
};

type Trip = {
  id: string;
  name: string;
  target: number;
  startDate?: string;
  endDate?: string;
  contributors: Contributor[];
  payments: Payment[];
  expenses: Expense[];
};

const STORAGE_KEY = "paisapath-trips";

const money = (amount: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);

const today = () => new Date().toISOString().split("T")[0];

function normalizeTrip(value: any): Trip | null {
  if (
    !value ||
    typeof value !== "object" ||
    typeof value.id !== "string" ||
    typeof value.name !== "string" ||
    typeof value.target !== "number" ||
    !Number.isFinite(value.target) ||
    value.target < 0
  ) {
    return null;
  }

  return {
    id: value.id,
    name: value.name,
    target: value.target,
    startDate: typeof value.startDate === "string" ? value.startDate : "",
    endDate: typeof value.endDate === "string" ? value.endDate : "",
    contributors: Array.isArray(value.contributors)
      ? value.contributors.filter(
          (c: any) =>
            c &&
            typeof c.id === "string" &&
            typeof c.name === "string" &&
            typeof c.expected === "number" &&
            Number.isFinite(c.expected) &&
            c.expected >= 0
        )
      : [],
    payments: Array.isArray(value.payments)
      ? value.payments.filter(
          (p: any) =>
            p &&
            typeof p.id === "string" &&
            typeof p.contributorId === "string" &&
            typeof p.amount === "number" &&
            Number.isFinite(p.amount) &&
            p.amount > 0
        )
      : [],
    expenses: Array.isArray(value.expenses)
      ? value.expenses.filter(
          (e: any) =>
            e &&
            typeof e.id === "string" &&
            typeof e.title === "string" &&
            typeof e.category === "string" &&
            typeof e.amount === "number" &&
            Number.isFinite(e.amount) &&
            e.amount > 0
        )
      : [],
  };
}

function downloadFile(content: string, filename: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();

  URL.revokeObjectURL(url);
}

function csvCell(value: unknown) {
  const text = String(value ?? "");
  return `"${text.replace(/"/g, '""')}"`;
}

export default function TripsPage() {
  const [trips, setTrips] = useState<Trip[]>([]);
  const [selectedTripId, setSelectedTripId] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);

  const [tripName, setTripName] = useState("");
  const [tripTarget, setTripTarget] = useState("");
  const [tripStartDate, setTripStartDate] = useState("");
  const [tripEndDate, setTripEndDate] = useState("");

  const [contributorName, setContributorName] = useState("");
  const [contributorExpected, setContributorExpected] = useState("");

  const [paymentContributor, setPaymentContributor] = useState("");
  const [paymentAmount, setPaymentAmount] = useState("");

  const [expenseTitle, setExpenseTitle] = useState("");
  const [expenseCategory, setExpenseCategory] = useState("Food");
  const [expenseAmount, setExpenseAmount] = useState("");

  const [editingTrip, setEditingTrip] = useState(false);
  const [editName, setEditName] = useState("");
  const [editTarget, setEditTarget] = useState("");
  const [editStartDate, setEditStartDate] = useState("");
  const [editEndDate, setEditEndDate] = useState("");

  const backupInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);

      if (saved) {
        const parsed = JSON.parse(saved);

        if (Array.isArray(parsed)) {
          const validTrips = parsed
            .map(normalizeTrip)
            .filter((trip): trip is Trip => trip !== null);

          setTrips(validTrips);
        }
      }
    } catch (error) {
      console.error("Could not load trips:", error);
    }

    setLoaded(true);
  }, []);

  useEffect(() => {
    if (loaded) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(trips));
    }
  }, [trips, loaded]);

  const selectedTrip =
    trips.find((trip) => trip.id === selectedTripId) ?? null;

  const totalCollected = selectedTrip
    ? selectedTrip.payments.reduce((sum, p) => sum + p.amount, 0)
    : 0;

  const totalSpent = selectedTrip
    ? selectedTrip.expenses.reduce((sum, e) => sum + e.amount, 0)
    : 0;

  const remaining = totalCollected - totalSpent;

  const updateSelectedTrip = (updatedTrip: Trip) => {
    setTrips((current) =>
      current.map((trip) =>
        trip.id === updatedTrip.id ? updatedTrip : trip
      )
    );
  };

  function createTrip(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const target = Number(tripTarget);

    if (!tripName.trim() || !Number.isFinite(target) || target < 0) {
      alert("Enter a valid trip name and target.");
      return;
    }

    if (
      tripStartDate &&
      tripEndDate &&
      tripEndDate < tripStartDate
    ) {
      alert("Return date cannot be before departure date.");
      return;
    }

    const newTrip: Trip = {
      id: crypto.randomUUID(),
      name: tripName.trim(),
      target,
      startDate: tripStartDate,
      endDate: tripEndDate,
      contributors: [],
      payments: [],
      expenses: [],
    };

    setTrips((current) => [...current, newTrip]);
    setSelectedTripId(newTrip.id);

    setTripName("");
    setTripTarget("");
    setTripStartDate("");
    setTripEndDate("");
  }

  function startEditing() {
    if (!selectedTrip) return;

    setEditName(selectedTrip.name);
    setEditTarget(String(selectedTrip.target));
    setEditStartDate(selectedTrip.startDate || "");
    setEditEndDate(selectedTrip.endDate || "");
    setEditingTrip(true);
  }

  function saveTripDetails(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedTrip) return;

    const target = Number(editTarget);

    if (!editName.trim() || !Number.isFinite(target) || target < 0) {
      alert("Enter a valid name and collection target.");
      return;
    }

    if (editStartDate && editEndDate && editEndDate < editStartDate) {
      alert("Return date cannot be before departure date.");
      return;
    }

    updateSelectedTrip({
      ...selectedTrip,
      name: editName.trim(),
      target,
      startDate: editStartDate,
      endDate: editEndDate,
    });

    setEditingTrip(false);
  }

  function deleteTrip() {
    if (!selectedTrip) return;

    const confirmed = window.confirm(
      `Delete "${selectedTrip.name}" and all its trip records? This cannot be undone.`
    );

    if (!confirmed) return;

    setTrips((current) =>
      current.filter((trip) => trip.id !== selectedTrip.id)
    );

    setSelectedTripId(null);
    setEditingTrip(false);
  }

  function addContributor(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedTrip) return;

    const expected = Number(contributorExpected);

    if (
      !contributorName.trim() ||
      !Number.isFinite(expected) ||
      expected < 0
    ) {
      alert("Enter a valid contributor name and amount.");
      return;
    }

    const contributor: Contributor = {
      id: crypto.randomUUID(),
      name: contributorName.trim(),
      expected,
    };

    updateSelectedTrip({
      ...selectedTrip,
      contributors: [...selectedTrip.contributors, contributor],
    });

    setContributorName("");
    setContributorExpected("");
  }

  function addPayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedTrip) return;

    const amount = Number(paymentAmount);

    if (
      !paymentContributor ||
      !Number.isFinite(amount) ||
      amount <= 0
    ) {
      alert("Choose a contributor and enter a valid payment.");
      return;
    }

    const payment: Payment = {
      id: crypto.randomUUID(),
      contributorId: paymentContributor,
      amount,
      date: today(),
    };

    updateSelectedTrip({
      ...selectedTrip,
      payments: [...selectedTrip.payments, payment],
    });

    setPaymentAmount("");
  }

  function addExpense(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedTrip) return;

    const amount = Number(expenseAmount);

    if (
      !expenseTitle.trim() ||
      !Number.isFinite(amount) ||
      amount <= 0
    ) {
      alert("Enter a valid expense name and amount.");
      return;
    }

    const expense: Expense = {
      id: crypto.randomUUID(),
      title: expenseTitle.trim(),
      category: expenseCategory,
      amount,
      date: today(),
    };

    updateSelectedTrip({
      ...selectedTrip,
      expenses: [...selectedTrip.expenses, expense],
    });

    setExpenseTitle("");
    setExpenseAmount("");
  }

  function deletePayment(paymentId: string) {
    if (!selectedTrip) return;

    updateSelectedTrip({
      ...selectedTrip,
      payments: selectedTrip.payments.filter(
        (payment) => payment.id !== paymentId
      ),
    });
  }

  function deleteExpense(expenseId: string) {
    if (!selectedTrip) return;

    updateSelectedTrip({
      ...selectedTrip,
      expenses: selectedTrip.expenses.filter(
        (expense) => expense.id !== expenseId
      ),
    });
  }

  function exportCSV() {
    if (!selectedTrip) return;

    const rows: string[][] = [
      ["PaisaPath Trip Report"],
      ["Trip", selectedTrip.name],
      ["Collection Target", String(selectedTrip.target)],
      ["Departure Date", selectedTrip.startDate || "Not set"],
      ["Return Date", selectedTrip.endDate || "Not set"],
      [],
      ["CONTRIBUTORS"],
      ["Name", "Expected", "Paid", "Due"],
    ];

    selectedTrip.contributors.forEach((contributor) => {
      const paid = selectedTrip.payments
        .filter((p) => p.contributorId === contributor.id)
        .reduce((sum, p) => sum + p.amount, 0);

      rows.push([
        contributor.name,
        String(contributor.expected),
        String(paid),
        String(Math.max(0, contributor.expected - paid)),
      ]);
    });

    rows.push([]);
    rows.push(["PAYMENTS"]);
    rows.push(["Contributor", "Amount", "Date"]);

    selectedTrip.payments.forEach((payment) => {
      const contributor = selectedTrip.contributors.find(
        (c) => c.id === payment.contributorId
      );

      rows.push([
        contributor?.name || "Unknown",
        String(payment.amount),
        payment.date,
      ]);
    });

    rows.push([]);
    rows.push(["EXPENSES"]);
    rows.push(["Description", "Category", "Amount", "Date"]);

    selectedTrip.expenses.forEach((expense) => {
      rows.push([
        expense.title,
        expense.category,
        String(expense.amount),
        expense.date,
      ]);
    });

    rows.push([]);
    rows.push(["SUMMARY"]);
    rows.push(["Total Collected", String(totalCollected)]);
    rows.push(["Total Spent", String(totalSpent)]);
    rows.push(["Money Remaining", String(remaining)]);

    const csv = rows
      .map((row) => row.map(csvCell).join(","))
      .join("\n");

    downloadFile(
      "\uFEFF" + csv,
      `${selectedTrip.name.replace(/[^a-z0-9]/gi, "_")}_report.csv`,
      "text/csv;charset=utf-8;"
    );
  }

  function exportBackup() {
    const backup = {
      app: "PaisaPath",
      version: 1,
      exportedAt: new Date().toISOString(),
      trips,
    };

    downloadFile(
      JSON.stringify(backup, null, 2),
      "paisapath-backup.json",
      "application/json"
    );
  }

  async function importBackup(file?: File) {
    if (!file) return;

    try {
      const content = await file.text();
      const parsed = JSON.parse(content);

      const rawTrips = Array.isArray(parsed)
        ? parsed
        : parsed?.trips;

      if (!Array.isArray(rawTrips)) {
        throw new Error("This file does not contain a valid trip backup.");
      }

      const imported = rawTrips.map(normalizeTrip);

      if (imported.some((trip: Trip | null) => trip === null)) {
        throw new Error("Some trip records are invalid.");
      }

      const validTrips = imported as Trip[];

      const confirmed = window.confirm(
        `Restore ${validTrips.length} trips? Your current trip data will be replaced. Export a backup first if you want to keep it.`
      );

      if (!confirmed) return;

      setTrips(validTrips);
      setSelectedTripId(null);
      setEditingTrip(false);

      alert("Backup restored successfully!");
    } catch (error) {
      alert(
        error instanceof Error
          ? error.message
          : "Could not restore this backup."
      );
    } finally {
      if (backupInput.current) {
        backupInput.current.value = "";
      }
    }
  }

  const contributorPaid = (contributorId: string) =>
    selectedTrip?.payments
      .filter((p) => p.contributorId === contributorId)
      .reduce((sum, p) => sum + p.amount, 0) ?? 0;

  const pendingTotal =
    selectedTrip?.contributors.reduce((sum, contributor) => {
      return (
        sum +
        Math.max(
          0,
          contributor.expected - contributorPaid(contributor.id)
        )
      );
    }, 0) ?? 0;

  if (!loaded) {
    return (
      <main className="min-h-screen bg-slate-950 p-8 text-white">
        Loading your trips...
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-950 px-4 py-8 text-slate-100 sm:px-8">
      <div className="mx-auto max-w-6xl">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <a
              href="/"
              className="mb-3 inline-block text-sm text-slate-400 hover:text-white"
            >
              ← Back to Dashboard
            </a>

            <h1 className="text-3xl font-bold">Trip Ledger</h1>
            <p className="mt-1 text-slate-400">
              Keep track of collections, payments and trip expenses.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={exportBackup}
              className="rounded-xl border border-slate-700 px-4 py-2 text-sm hover:bg-slate-800"
            >
              ↓ Backup
            </button>

            <button
              onClick={() => backupInput.current?.click()}
              className="rounded-xl border border-slate-700 px-4 py-2 text-sm hover:bg-slate-800"
            >
              ↑ Restore
            </button>

            <input
              ref={backupInput}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(event) => importBackup(event.target.files?.[0])}
            />
          </div>
        </div>

        <section className="mb-8 rounded-2xl border border-slate-800 bg-slate-900 p-5">
          <h2 className="mb-4 text-lg font-semibold">Create a new trip</h2>

          <form
            onSubmit={createTrip}
            className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
          >
            <input
              value={tripName}
              onChange={(e) => setTripName(e.target.value)}
              placeholder="Trip name"
              className="rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 outline-none focus:border-indigo-500"
              required
            />

            <input
              type="number"
              min="0"
              value={tripTarget}
              onChange={(e) => setTripTarget(e.target.value)}
              placeholder="Collection target (₹)"
              className="rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 outline-none focus:border-indigo-500"
              required
            />

            <input
              type="date"
              value={tripStartDate}
              onChange={(e) => setTripStartDate(e.target.value)}
              aria-label="Departure date"
              className="rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-slate-300 outline-none"
            />

            <input
              type="date"
              value={tripEndDate}
              onChange={(e) => setTripEndDate(e.target.value)}
              aria-label="Return date"
              className="rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-slate-300 outline-none"
            />

            <button
              type="submit"
              className="rounded-xl bg-indigo-600 px-5 py-3 font-semibold hover:bg-indigo-500 sm:col-span-2 lg:col-span-4"
            >
              + Create Trip
            </button>
          </form>
        </section>

        <section className="mb-8">
          <h2 className="mb-4 text-lg font-semibold">Your trips</h2>

          {trips.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-700 p-8 text-center text-slate-400">
              No trips created yet. Create your first trip above.
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {trips.map((trip) => {
                const collected = trip.payments.reduce(
                  (sum, p) => sum + p.amount,
                  0
                );

                return (
                  <button
                    key={trip.id}
                    onClick={() => {
                      setSelectedTripId(trip.id);
                      setEditingTrip(false);
                    }}
                    className={`rounded-2xl border p-5 text-left transition hover:border-indigo-500 ${
                      selectedTripId === trip.id
                        ? "border-indigo-500 bg-indigo-950/40"
                        : "border-slate-800 bg-slate-900"
                    }`}
                  >
                    <h3 className="text-lg font-semibold">{trip.name}</h3>

                    <p className="mt-2 text-sm text-slate-400">
                      Target: {money(trip.target)}
                    </p>

                    <p className="mt-1 text-sm text-emerald-400">
                      Collected: {money(collected)}
                    </p>

                    <p className="mt-3 text-xs text-slate-500">
                      {trip.startDate || "Date not set"}
                      {trip.endDate ? ` → ${trip.endDate}` : ""}
                    </p>

                    <p className="mt-3 text-sm text-indigo-400">
                      Open trip →
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {selectedTrip && (
          <section className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm text-indigo-400">Selected trip</p>
                <h2 className="text-2xl font-bold">{selectedTrip.name}</h2>
                <p className="mt-1 text-sm text-slate-400">
                  {selectedTrip.startDate || "Departure not set"}
                  {selectedTrip.endDate
                    ? ` → ${selectedTrip.endDate}`
                    : ""}
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  onClick={startEditing}
                  className="rounded-xl border border-slate-700 px-4 py-2 text-sm hover:bg-slate-800"
                >
                  Edit Trip
                </button>

                <button
                  onClick={exportCSV}
                  className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold hover:bg-emerald-500"
                >
                  ↓ Export CSV
                </button>

                <button
                  onClick={deleteTrip}
                  className="rounded-xl border border-red-900 px-4 py-2 text-sm text-red-400 hover:bg-red-950"
                >
                  Delete Trip
                </button>
              </div>
            </div>

            {editingTrip && (
              <form
                onSubmit={saveTripDetails}
                className="rounded-2xl border border-indigo-800 bg-slate-900 p-5"
              >
                <h3 className="mb-4 font-semibold">Edit trip details</h3>

                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    placeholder="Trip name"
                    className="rounded-xl border border-slate-700 bg-slate-950 px-4 py-3"
                    required
                  />

                  <input
                    type="number"
                    min="0"
                    value={editTarget}
                    onChange={(e) => setEditTarget(e.target.value)}
                    placeholder="Collection target"
                    className="rounded-xl border border-slate-700 bg-slate-950 px-4 py-3"
                    required
                  />

                  <input
                    type="date"
                    value={editStartDate}
                    onChange={(e) => setEditStartDate(e.target.value)}
                    className="rounded-xl border border-slate-700 bg-slate-950 px-4 py-3"
                    aria-label="Departure date"
                  />

                  <input
                    type="date"
                    value={editEndDate}
                    onChange={(e) => setEditEndDate(e.target.value)}
                    className="rounded-xl border border-slate-700 bg-slate-950 px-4 py-3"
                    aria-label="Return date"
                  />
                </div>

                <div className="mt-4 flex gap-2">
                  <button
                    type="submit"
                    className="rounded-xl bg-indigo-600 px-5 py-2 font-semibold hover:bg-indigo-500"
                  >
                    Save Changes
                  </button>

                  <button
                    type="button"
                    onClick={() => setEditingTrip(false)}
                    className="rounded-xl border border-slate-700 px-5 py-2"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <SummaryCard
                title="Collection Target"
                value={money(selectedTrip.target)}
              />
              <SummaryCard
                title="Total Collected"
                value={money(totalCollected)}
                color="text-emerald-400"
              />
              <SummaryCard
                title="Total Spent"
                value={money(totalSpent)}
                color="text-red-400"
              />
              <SummaryCard
                title="Money Remaining"
                value={money(remaining)}
                color={remaining >= 0 ? "text-sky-400" : "text-red-400"}
              />
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
              <div className="mb-2 flex justify-between text-sm">
                <span className="text-slate-400">Collection progress</span>
                <span className="font-semibold">
                  {selectedTrip.target > 0
                    ? Math.min(
                        100,
                        (totalCollected / selectedTrip.target) * 100
                      ).toFixed(1)
                    : "0"}
                  %
                </span>
              </div>

              <div className="h-3 overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full rounded-full bg-indigo-500 transition-all"
                  style={{
                    width: `${
                      selectedTrip.target > 0
                        ? Math.min(
                            100,
                            (totalCollected / selectedTrip.target) * 100
                          )
                        : 0
                    }%`,
                  }}
                />
              </div>

              <p className="mt-3 text-sm text-slate-400">
                Pending contributions:{" "}
                <span className="font-semibold text-amber-400">
                  {money(pendingTotal)}
                </span>
              </p>
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
                <h3 className="mb-4 text-lg font-semibold">
                  Add Contributor
                </h3>

                <form onSubmit={addContributor} className="space-y-3">
                  <input
                    value={contributorName}
                    onChange={(e) => setContributorName(e.target.value)}
                    placeholder="Contributor name"
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3"
                    required
                  />

                  <input
                    type="number"
                    min="0"
                    value={contributorExpected}
                    onChange={(e) => setContributorExpected(e.target.value)}
                    placeholder="Expected amount (₹)"
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3"
                    required
                  />

                  <button className="w-full rounded-xl bg-indigo-600 px-4 py-3 font-semibold hover:bg-indigo-500">
                    + Add Contributor
                  </button>
                </form>

                <div className="mt-6">
                  <h4 className="mb-3 font-semibold">Contributors</h4>

                  {selectedTrip.contributors.length === 0 ? (
                    <p className="text-sm text-slate-500">
                      No contributors added yet.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {selectedTrip.contributors.map((contributor) => {
                        const paid = contributorPaid(contributor.id);
                        const due = Math.max(0, contributor.expected - paid);

                        return (
                          <div
                            key={contributor.id}
                            className="rounded-xl bg-slate-950 p-4"
                          >
                            <div className="flex justify-between gap-3">
                              <span className="font-medium">
                                {contributor.name}
                              </span>

                              <span className="text-sm text-emerald-400">
                                Paid {money(paid)}
                              </span>
                            </div>

                            <div className="mt-2 flex justify-between text-sm text-slate-400">
                              <span>Expected: {money(contributor.expected)}</span>
                              <span className="text-amber-400">
                                Due: {money(due)}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
                <h3 className="mb-4 text-lg font-semibold">Record Payment</h3>

                <form onSubmit={addPayment} className="space-y-3">
                  <select
                    value={paymentContributor}
                    onChange={(e) => setPaymentContributor(e.target.value)}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3"
                    required
                  >
                    <option value="">Select contributor</option>

                    {selectedTrip.contributors.map((contributor) => (
                      <option key={contributor.id} value={contributor.id}>
                        {contributor.name}
                      </option>
                    ))}
                  </select>

                  <input
                    type="number"
                    min="1"
                    value={paymentAmount}
                    onChange={(e) => setPaymentAmount(e.target.value)}
                    placeholder="Amount received (₹)"
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3"
                    required
                  />

                  <button
                    disabled={selectedTrip.contributors.length === 0}
                    className="w-full rounded-xl bg-emerald-600 px-4 py-3 font-semibold hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    + Record Payment
                  </button>
                </form>

                <div className="mt-6">
                  <h4 className="mb-3 font-semibold">Payment History</h4>

                  {selectedTrip.payments.length === 0 ? (
                    <p className="text-sm text-slate-500">
                      No payments recorded yet.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {selectedTrip.payments.map((payment) => {
                        const contributor = selectedTrip.contributors.find(
                          (c) => c.id === payment.contributorId
                        );

                        return (
                          <div
                            key={payment.id}
                            className="flex items-center justify-between gap-3 rounded-xl bg-slate-950 p-3"
                          >
                            <div>
                              <p className="font-medium">
                                {contributor?.name || "Unknown"}
                              </p>
                              <p className="text-xs text-slate-500">
                                {payment.date}
                              </p>
                            </div>

                            <div className="flex items-center gap-3">
                              <span className="font-semibold text-emerald-400">
                                +{money(payment.amount)}
                              </span>

                              <button
                                onClick={() => deletePayment(payment.id)}
                                className="text-xs text-red-400 hover:text-red-300"
                              >
                                Delete
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
              <h3 className="mb-4 text-lg font-semibold">Add Trip Expense</h3>

              <form
                onSubmit={addExpense}
                className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
              >
                <input
                  value={expenseTitle}
                  onChange={(e) => setExpenseTitle(e.target.value)}
                  placeholder="Expense description"
                  className="rounded-xl border border-slate-700 bg-slate-950 px-4 py-3"
                  required
                />

                <select
                  value={expenseCategory}
                  onChange={(e) => setExpenseCategory(e.target.value)}
                  className="rounded-xl border border-slate-700 bg-slate-950 px-4 py-3"
                >
                  <option>Food</option>
                  <option>Transport</option>
                  <option>Accommodation</option>
                  <option>Tickets</option>
                  <option>Other</option>
                </select>

                <input
                  type="number"
                  min="1"
                  value={expenseAmount}
                  onChange={(e) => setExpenseAmount(e.target.value)}
                  placeholder="Amount (₹)"
                  className="rounded-xl border border-slate-700 bg-slate-950 px-4 py-3"
                  required
                />

                <button className="rounded-xl bg-indigo-600 px-4 py-3 font-semibold hover:bg-indigo-500">
                  + Add Expense
                </button>
              </form>

              <div className="mt-6">
                <h4 className="mb-3 font-semibold">Expense History</h4>

                {selectedTrip.expenses.length === 0 ? (
                  <p className="text-sm text-slate-500">
                    No expenses recorded yet.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {selectedTrip.expenses.map((expense) => (
                      <div
                        key={expense.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-950 p-4"
                      >
                        <div>
                          <p className="font-medium">{expense.title}</p>
                          <p className="text-xs text-slate-500">
                            {expense.category} · {expense.date}
                          </p>
                        </div>

                        <div className="flex items-center gap-3">
                          <span className="font-semibold text-red-400">
                            -{money(expense.amount)}
                          </span>

                          <button
                            onClick={() => deleteExpense(expense.id)}
                            className="text-xs text-red-400 hover:text-red-300"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </section>
        )}

        <footer className="mt-12 border-t border-slate-800 pt-5 text-center text-xs text-slate-500">
          PaisaPath · Your money, on the right path.
        </footer>
      </div>
    </main>
  );
}

function SummaryCard({
  title,
  value,
  color = "text-white",
}: {
  title: string;
  value: string;
  color?: string;
}) {
  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
      <p className="text-sm text-slate-400">{title}</p>
      <p className={`mt-2 text-2xl font-bold ${color}`}>{value}</p>
    </div>
  );
}
