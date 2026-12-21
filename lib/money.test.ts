import { expect, test } from "vitest";
import { groupNet, loanState, loanSummary, settleUp, splitEqual, toCsv, toPaise, totals } from "./money";

test("rupees become exact paise", () => {
  expect(toPaise("1,246.5")).toBe(124650);
  expect(toPaise("1.234")).toBeNull();
  expect(toPaise("-5")).toBeNull();
});
test("equal split adds up", () => expect(splitEqual(10000, 3)).toEqual([3334, 3333, 3333]));
test("partial repayment", () => expect(loanState(50000, [20000])).toMatchObject({ remaining: 30000, status: "Partially paid" }));
test("balance", () => {
  const base = { title: "x", category: "x", date: "2026-12-01" };
  expect(totals([{ ...base, id: "1", type: "income", paise: 500 }, { ...base, id: "2", type: "expense", paise: 200 }]).balance).toBe(300);
});
test("group settlement clears everyone", () => {
  const g = { id: "g", name: "Trip", members: ["A", "B", "C"], settlements: [], expenses: [{ id: "e", title: "Cab", paise: 10000, paidBy: 0, shares: splitEqual(10000, 3) }] };
  const pay = settleUp(groupNet(g));
  expect(groupNet({ ...g, settlements: pay as never })).toEqual([0, 0, 0]);
});
test("loans move cash but are tracked apart", () => {
  expect(loanSummary([{ id: "l", dir: "lent", person: "R", paise: 500, date: "2026-12-01", repayments: [{ paise: 200, date: "2026-12-02" }] }])).toEqual({ cash: -300, owedToMe: 300, iOwe: 0 });
});
test("CSV blocks spreadsheet formulas", () => {
  expect(toCsv([{ id: "1", type: "expense", paise: 150, title: "=SUM(A1)", category: "Food", date: "2026-12-01" }])).toContain(`"1.50","'=SUM(A1)"`);
});
