// Money is always integer paise, so sums never have float rounding errors.
export type Tx = { id: string; type: "income" | "expense"; paise: number; title: string; category: string; date: string; method?: string; note?: string };

export function toPaise(input: string): number | null {
  const m = input.replace(/,/g, "").trim().match(/^(\d{1,10})(?:\.(\d{1,2}))?$/);
  if (!m) return null;
  const p = Number(m[1]) * 100 + Number((m[2] ?? "").padEnd(2, "0"));
  return p > 0 ? p : null;
}

export const inr = (p: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: p % 100 ? 2 : 0 }).format(p / 100);

export const localDate = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export function totals(txs: Tx[], prefix = "") {
  let income = 0, spent = 0;
  for (const t of txs) {
    if (!t.date.startsWith(prefix)) continue;
    if (t.type === "income") income += t.paise; else spent += t.paise;
  }
  return { income, spent, balance: income - spent };
}

export function splitEqual(total: number, people: number) {
  if (!Number.isInteger(total) || !Number.isInteger(people) || total < 0 || people < 1) throw new Error("Invalid split");
  const base = Math.floor(total / people), extra = total % people;
  return Array.from({ length: people }, (_, i) => base + (i < extra ? 1 : 0));
}

export function loanState(amount: number, repayments: number[]) {
  const paid = repayments.reduce((a, b) => a + b, 0);
  if (paid > amount) throw new Error("Repaid more than the loan");
  const status = paid === 0 ? "Pending" : paid === amount ? "Settled" : "Partially paid";
  return { paid, remaining: amount - paid, status };
}

export type Loan = { id: string; dir: "lent" | "borrowed"; person: string; paise: number; date: string; due?: string; note?: string; repayments: { paise: number; date: string }[] };
export function loanSummary(loans: Loan[]) {
  let cash = 0, owedToMe = 0, iOwe = 0;
  for (const l of loans) {
    const { remaining } = loanState(l.paise, l.repayments.map((r) => r.paise));
    if (l.dir === "lent") { cash -= remaining; owedToMe += remaining; }
    else { cash += remaining; iOwe += remaining; }
  }
  return { cash, owedToMe, iOwe };
}

export type Transfer = { from: number; to: number; paise: number };
export type Group = { id: string; name: string; members: string[]; expenses: { id: string; title: string; paise: number; paidBy: number; shares: number[] }[]; settlements: Transfer[] };
export function groupNet(g: Group) {
  const net = g.members.map(() => 0);
  for (const e of g.expenses) {
    if (e.shares.reduce((a, b) => a + b, 0) !== e.paise) throw new Error("Split does not match the expense");
    net[e.paidBy] += e.paise;
    e.shares.forEach((s, i) => (net[i] -= s));
  }
  for (const s of g.settlements) { net[s.from] += s.paise; net[s.to] -= s.paise; }
  return net;
}
export function settleUp(net: number[]) {
  const left = [...net], out: Transfer[] = [];
  for (;;) {
    const to = left.indexOf(Math.max(...left)), from = left.indexOf(Math.min(...left));
    const paise = Math.min(left[to], -left[from]);
    if (!(paise > 0)) return out;
    out.push({ from, to, paise });
    left[to] -= paise; left[from] += paise;
  }
}

export function toCsv(txs: Tx[]) {
  // A leading quote mark stops spreadsheets from running text as a formula.
  const cell = (v: string) => `"${(/^[=+\-@\t\r]/.test(v) ? "'" + v : v).replace(/"/g, '""')}"`;
  const rows = txs.map((t) => [t.date, t.type, (t.paise / 100).toFixed(2), t.title, t.category, t.method ?? "", t.note ?? ""].map(cell).join(","));
  return ["Date,Type,Amount,Title,Category,Method,Note", ...rows].join("\r\n");
}
