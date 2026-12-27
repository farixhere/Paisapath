// Storage keys and record shapes match the earlier app, so old data keeps working.
// Amounts are stored in rupees (as before) but always added up in whole paise.
export type Tx = { id: string; name: string; category: string; amount: number; date?: string; note?: string };
export type Contributor = { id: string; name: string; expected: number; phone?: string };
export type Payment = { id: string; contributorId: string; amount: number; date: string };
export type Expense = { id: string; title: string; category: string; amount: number; date: string };
export type Trip = { id: string; name: string; target: number; startDate?: string; endDate?: string; contributors: Contributor[]; payments: Payment[]; expenses: Expense[] };
export type Budgets = { monthly: number; categories: Record<string, number> };
export type Settings = { theme: "system" | "light" | "dark"; name: string; onboarded: boolean; reminder?: string; alerts?: boolean };
// One "batch" is one tap of the pay button. "offset" marks money cancelled against what you owe each other, not handed over.
export type Repayment = { id: string; amount: number; date: string; batch?: string; offset?: boolean };
export type Loan = { id: string; person: string; direction: "lent" | "borrowed"; amount: number; date: string; due?: string; note?: string; phone?: string; payments: Repayment[] };
export type Data = { transactions: Tx[]; trips: Trip[]; loans: Loan[]; budgets: Budgets; settings: Settings };

export const KEYS = { transactions: "paisapath-transactions", trips: "paisapath-trips", loans: "paisapath-loans", budgets: "paisapath-budgets", settings: "paisapath-settings" } as const;
export const TX_CATEGORIES = ["Food", "Travel", "Education", "Shopping", "Other"];
export const TRIP_CATEGORIES = ["Food", "Transport", "Accommodation", "Tickets", "Other"];
export const emptyData = (): Data => ({ transactions: [], trips: [], loans: [], budgets: { monthly: 0, categories: {} }, settings: { theme: "system", name: "", onboarded: false } });

export const sum = (values: number[]) => values.reduce((a, v) => a + Math.round(v * 100), 0) / 100;
export const money = (v: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: Math.round(v * 100) % 100 ? 2 : 0, maximumFractionDigits: 2 }).format(v);
export const localDate = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const newId = () => `${Date.now()}-${Math.random().toString(36).slice(2)}`;
export function parseAmount(input: string, allowZero = false): number | null {
  const text = input.replace(/,/g, "").trim();
  if (!/^\d{1,10}(\.\d{1,2})?$/.test(text)) return null;
  const n = Number(text);
  return n > 0 || (allowZero && n === 0) ? n : null;
}

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => !!v && typeof v === "object" && !Array.isArray(v);
const str = (v: unknown): v is string => typeof v === "string";
const num = (v: unknown, min: number): v is number => typeof v === "number" && Number.isFinite(v) && v >= min;

// Each cleaner keeps valid records and counts what it had to leave out.
function list<T extends { id: string }>(value: unknown, clean: (v: Obj) => T | null, lost: { n: number }): T[] {
  if (value === undefined) return [];
  if (!Array.isArray(value)) { lost.n++; return []; }
  const seen = new Set<string>(), out: T[] = [];
  for (const raw of value) {
    const item = isObj(raw) ? clean(raw) : null;
    if (!item || seen.has(item.id)) { lost.n++; continue; }
    seen.add(item.id);
    out.push(item);
  }
  return out;
}

export function cleanTransactions(value: unknown, lost = { n: 0 }): Tx[] {
  return list<Tx>(value, (t) => {
    if (!str(t.id) || !str(t.name) || !str(t.category) || !num(t.amount, -Infinity)) return null;
    // Older records have no date, but their id starts with the time they were created.
    const stamp = /^(\d{13})-/.exec(t.id);
    const date = str(t.date) && t.date ? t.date : stamp ? localDate(new Date(Number(stamp[1]))) : undefined;
    return { ...(t as Tx), date };
  }, lost);
}

export function cleanTrips(value: unknown, lost = { n: 0 }): Trip[] {
  return list<Trip>(value, (t) => {
    if (!str(t.id) || !str(t.name) || !num(t.target, 0)) return null;
    return {
      ...(t as Trip),
      startDate: str(t.startDate) ? t.startDate : "",
      endDate: str(t.endDate) ? t.endDate : "",
      contributors: list<Contributor>(t.contributors, (c) => (str(c.id) && str(c.name) && num(c.expected, 0) ? (c as Contributor) : null), lost),
      payments: list<Payment>(t.payments, (p) => (str(p.id) && str(p.contributorId) && num(p.amount, 0.001) ? { ...(p as Payment), date: str(p.date) ? p.date : "" } : null), lost),
      expenses: list<Expense>(t.expenses, (e) => (str(e.id) && str(e.title) && str(e.category) && num(e.amount, 0.001) ? { ...(e as Expense), date: str(e.date) ? e.date : "" } : null), lost),
    };
  }, lost);
}

export function cleanLoans(value: unknown, lost = { n: 0 }): Loan[] {
  return list<Loan>(value, (l) => {
    if (!str(l.id) || !str(l.person) || (l.direction !== "lent" && l.direction !== "borrowed") || !num(l.amount, 0.001)) return null;
    return { ...(l as Loan), date: str(l.date) ? l.date : "",
      payments: list<Repayment>(l.payments, (p) => (str(p.id) && num(p.amount, 0.001) ? { ...(p as Repayment), date: str(p.date) ? p.date : "" } : null), lost) };
  }, lost);
}

function cleanBudgets(v: unknown): Budgets {
  if (!isObj(v)) return emptyData().budgets;
  const categories: Record<string, number> = {};
  if (isObj(v.categories)) for (const [k, n] of Object.entries(v.categories)) if (num(n, 0.001)) categories[k] = n;
  return { monthly: num(v.monthly, 0) ? v.monthly : 0, categories };
}
function cleanSettings(v: unknown): Settings {
  const s = isObj(v) ? v : {};
  return { theme: s.theme === "light" || s.theme === "dark" ? s.theme : "system", name: str(s.name) ? s.name : "", onboarded: s.onboarded === true,
    ...(str(s.reminder) && s.reminder && { reminder: s.reminder }), ...(s.alerts === false && { alerts: false }) };
}

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export function loadData(store: Store): { data: Data; warnings: string[] } {
  const data = emptyData(), warnings: string[] = [];
  const read = (key: string, apply: (v: unknown, lost: { n: number }) => void) => {
    const raw = store.getItem(key);
    if (raw === null) return;
    const lost = { n: 0 };
    try { apply(JSON.parse(raw), lost); } catch { lost.n++; }
    if (lost.n) {
      // Keep the untouched original before anything can overwrite it.
      store.setItem(`${key}-recovery-${Date.now()}`, raw);
      warnings.push(`Some saved data in "${key}" couldn't be read. An untouched copy was kept and is included in your backups.`);
    }
  };
  read(KEYS.transactions, (v, lost) => { data.transactions = cleanTransactions(v, lost); });
  read(KEYS.trips, (v, lost) => { data.trips = cleanTrips(v, lost); });
  read(KEYS.loans, (v, lost) => { data.loans = cleanLoans(v, lost); });
  read(KEYS.budgets, (v) => { data.budgets = cleanBudgets(v); });
  read(KEYS.settings, (v) => { data.settings = cleanSettings(v); });
  return { data, warnings };
}

export function makeBackup(data: Data, recovery: Record<string, string> = {}) {
  return JSON.stringify({ app: "PaisaPath", version: 3, exportedAt: new Date().toISOString(), ...data, recovery }, null, 2);
}

// Accepts: a full backup, the old trips-only backup, a bare trips array,
// or a browser-console dump: JSON.stringify(localStorage).
export function parseBackup(text: string): Partial<Data> {
  let p: unknown;
  try { p = JSON.parse(text.replace(/^\uFEFF/, "").trim()); } catch { throw new Error("This isn't a valid backup file."); }
  const lost = { n: 0 }, out: Partial<Data> = {};
  if (Array.isArray(p)) out.trips = cleanTrips(p, lost);
  else if (isObj(p)) {
    const pick = (name: string, key: string) => (str(p[key]) ? (JSON.parse(p[key] as string) as unknown) : p[name]);
    const tx = pick("transactions", KEYS.transactions), trips = pick("trips", KEYS.trips);
    const budgets = pick("budgets", KEYS.budgets), settings = pick("settings", KEYS.settings);
    if (tx !== undefined) out.transactions = cleanTransactions(tx, lost);
    if (trips !== undefined) out.trips = cleanTrips(trips, lost);
    const loans = pick("loans", KEYS.loans);
    if (loans !== undefined) out.loans = cleanLoans(loans, lost);
    if (budgets !== undefined) out.budgets = cleanBudgets(budgets);
    if (settings !== undefined) out.settings = cleanSettings(settings);
  }
  if (lost.n) throw new Error("Some records in this file are invalid, so nothing was restored.");
  if (!out.transactions && !out.trips && !out.loans) throw new Error("No PaisaPath records found in this file.");
  return out;
}

export function totals(txs: Tx[], month = "") {
  const rows = txs.filter((t) => !month || t.date?.startsWith(month));
  const income = sum(rows.filter((t) => t.amount > 0).map((t) => t.amount));
  const spent = sum(rows.filter((t) => t.amount < 0).map((t) => -t.amount));
  return { income, spent, balance: sum([income, -spent]) };
}
export function byCategory(items: { category: string; amount: number }[]) {
  const names = [...new Set(items.map((i) => i.category))];
  return names.map((name) => ({ name, total: sum(items.filter((i) => i.category === name).map((i) => i.amount)) })).sort((a, b) => b.total - a.total);
}
export const lastMonths = (count: number, now = new Date()) =>
  Array.from({ length: count }, (_, i) => localDate(new Date(now.getFullYear(), now.getMonth() - (count - 1 - i), 1)).slice(0, 7));

export type Status = "Planned" | "Ongoing" | "Completed" | "Dates not set";
export function tripStatus(t: Trip, today = localDate()): Status {
  if (t.endDate && t.endDate < today) return "Completed";
  if (t.startDate && t.startDate > today) return "Planned";
  return t.startDate ? "Ongoing" : "Dates not set";
}
export function tripTotals(t: Trip) {
  const collected = sum(t.payments.map((p) => p.amount)), spent = sum(t.expenses.map((e) => e.amount));
  const people = t.contributors.map((c) => {
    const paid = sum(t.payments.filter((p) => p.contributorId === c.id).map((p) => p.amount));
    return { ...c, paid, due: Math.max(0, sum([c.expected, -paid])) };
  });
  return { collected, spent, remaining: sum([collected, -spent]), pending: sum(people.map((p) => p.due)), people, progress: t.target > 0 ? Math.min(100, (collected / t.target) * 100) : 0 };
}

export function csv(rows: unknown[][]) {
  // A leading quote mark stops spreadsheets from running typed text as a formula.
  const cell = (v: unknown) => {
    let s = String(v ?? "");
    if (typeof v === "string" && /^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return `"${s.replace(/"/g, '""')}"`;
  };
  return "\uFEFF" + rows.map((r) => r.map(cell).join(",")).join("\r\n");
}
export function tripCsv(t: Trip) {
  const s = tripTotals(t), who = (id: string) => t.contributors.find((c) => c.id === id)?.name ?? "Unknown";
  return csv([["PaisaPath Trip Report"], ["Trip", t.name], ["Collection Target", t.target], ["Departure Date", t.startDate || "Not set"], ["Return Date", t.endDate || "Not set"], [],
    ["CONTRIBUTORS"], ["Name", "Expected", "Paid", "Due"], ...s.people.map((p) => [p.name, p.expected, p.paid, p.due]), [],
    ["PAYMENTS"], ["Contributor", "Amount", "Date"], ...t.payments.map((p) => [who(p.contributorId), p.amount, p.date]), [],
    ["EXPENSES"], ["Description", "Category", "Amount", "Date"], ...t.expenses.map((e) => [e.title, e.category, e.amount, e.date]), [],
    ["SUMMARY"], ["Total Collected", s.collected], ["Total Spent", s.spent], ["Money Remaining", s.remaining]]);
}
export const txCsv = (txs: Tx[]) =>
  csv([["Date", "Type", "Amount", "Description", "Category", "Note"], ...txs.map((t) => [t.date ?? "", t.amount > 0 ? "income" : "expense", Math.abs(t.amount), t.name, t.category, t.note ?? ""])]);

export function loanTotals(l: Loan) {
  const paid = sum(l.payments.map((p) => p.amount)), left = Math.max(0, sum([l.amount, -paid]));
  return { paid, left, settled: left === 0 };
}
export const personKey = (name: string) => name.trim().replace(/\s+/g, " ").toLocaleLowerCase();
const digits = (phone = "") => phone.replace(/\D/g, "").slice(-10);
export const nameForPhone = (loans: Loan[], phone: string) => (digits(phone).length === 10 ? loans.find((l) => digits(l.phone) === digits(phone))?.person : undefined);

// Everything with one name is one person. net > 0: they owe you. net < 0: you owe them.
export function people(loans: Loan[]) {
  const groups = new Map<string, Loan[]>();
  for (const l of loans) groups.set(personKey(l.person), [...(groups.get(personKey(l.person)) ?? []), l]);
  return [...groups].map(([key, entries]) => {
    const left = (d: Loan["direction"]) => sum(entries.filter((l) => l.direction === d).map((l) => loanTotals(l).left));
    const gave = left("lent"), took = left("borrowed"), net = sum([gave, -took]);
    const open = entries.filter((l) => !loanTotals(l).settled && (net === 0 || l.direction === (net > 0 ? "lent" : "borrowed")));
    return { key, name: entries[0].person, phone: entries.find((l) => l.phone)?.phone, entries, gave, took, net,
      since: open.map((l) => l.date).filter(Boolean).sort()[0] ?? "", due: open.map((l) => l.due ?? "").filter(Boolean).sort()[0] ?? "" };
  });
}
export type Person = ReturnType<typeof people>[number];
export function owed(loans: Loan[]) {
  const all = people(loans);
  return { toGet: sum(all.map((p) => Math.max(0, p.net))), toPay: sum(all.map((p) => Math.max(0, -p.net))) };
}

// Pays the oldest entries first. Paying the whole balance also closes entries going the other way.
export function settle(loans: Loan[], key: string, amount: number, date: string, batch = newId()): Loan[] {
  const p = people(loans).find((x) => x.key === key);
  if (!p || amount < 0 || amount > Math.abs(p.net)) return loans;
  const all = amount === Math.abs(p.net), side = p.net >= 0 ? "lent" : "borrowed";
  const added = new Map<string, Repayment[]>();
  let cash = Math.round(amount * 100);
  for (const l of [...p.entries].sort((a, b) => a.date.localeCompare(b.date))) {
    const left = Math.round(loanTotals(l).left * 100), mine = l.direction === side;
    const pay = mine ? Math.min(cash, left) : 0, offset = all ? left - pay : 0;
    cash -= pay;
    const rows: Repayment[] = [];
    if (pay) rows.push({ id: `${batch}-${l.id}`, batch, amount: pay / 100, date });
    if (offset) rows.push({ id: `${batch}-${l.id}-o`, batch, offset: true, amount: offset / 100, date });
    added.set(l.id, rows);
  }
  return loans.map((l) => (added.get(l.id)?.length ? { ...l, payments: [...l.payments, ...added.get(l.id)!] } : l));
}
export const undoBatches = (loans: Loan[], batches: Set<string>) => loans.map((l) => ({ ...l, payments: l.payments.filter((p) => !batches.has(p.batch ?? p.id)) }));
// If an entry is removed or moved, anything that was cancelled against it opens up again.
export const offsetBatches = (l: Loan) => new Set(l.payments.filter((p) => l.payments.some((o) => o.offset && o.batch === p.batch)).map((p) => p.batch!));
