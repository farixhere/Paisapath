// How close this month's spending is to the limits, and which alerts are due.
export type Limit = { name: string; limit: number; spent: number };
export type Level = "ok" | "warn" | "over";

export const levelOf = (spent: number, limit: number): Level => (limit <= 0 ? "ok" : spent > limit ? "over" : spent >= limit * 0.8 ? "warn" : "ok");
export const worstLevel = (rows: Limit[]): Level =>
  rows.some((r) => levelOf(r.spent, r.limit) === "over") ? "over" : rows.some((r) => levelOf(r.spent, r.limit) === "warn") ? "warn" : "ok";

// Each limit alerts once per month at 80% and once when crossed. Dropping back below re-arms it.
export function budgetAlerts(rows: Limit[], month: string, seen: string[]) {
  const keys: string[] = [], fresh: Limit[] = [];
  for (const row of rows) {
    const level = levelOf(row.spent, row.limit);
    if (level === "ok") continue;
    const warn = `${month}:${row.name}:warn`, over = `${month}:${row.name}:over`;
    keys.push(warn);
    if (level === "over") keys.push(over);
    if (!seen.includes(level === "over" ? over : warn)) fresh.push(row);
  }
  return { keys, fresh };
}

// Spending per day of a month, keyed by YYYY-MM-DD.
export function daily(txs: { amount: number; date?: string }[], month: string) {
  const out: Record<string, number> = {};
  for (const t of txs) if (t.amount < 0 && t.date?.startsWith(month)) out[t.date] = (Math.round((out[t.date] ?? 0) * 100) + Math.round(-t.amount * 100)) / 100;
  return out;
}
export function monthGrid(month: string) {
  const [y, m] = month.split("-").map(Number);
  const days = new Date(y, m, 0).getDate(), blanks = new Date(y, m - 1, 1).getDay();
  return { blanks, days: Array.from({ length: days }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`) };
}
