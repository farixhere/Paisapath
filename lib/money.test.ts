import assert from "node:assert/strict";
import { test } from "node:test";
import { budgetAlerts, daily, monthGrid, worstLevel } from "./budget.ts";
import { fillReminder, smsLink, whatsappLink, whatsappNumber } from "./nudge.ts";
import { cleanLoans, loanTotals, nameForPhone, offsetBatches, owed, parseBackup, people, settle, undoBatches } from "./data.ts";

test("budget level follows the worst limit", () => {
  const row = (spent: number) => ({ name: "Food", limit: 100, spent });
  assert.equal(worstLevel([]), "ok");
  assert.equal(worstLevel([row(79)]), "ok");
  assert.equal(worstLevel([row(80)]), "warn");
  assert.equal(worstLevel([row(100)]), "warn");
  assert.equal(worstLevel([row(50), row(101)]), "over");
});
test("each alert fires once, then re-arms after dropping below", () => {
  const at = (spent: number, seen: string[]) => budgetAlerts([{ name: "Food", limit: 100, spent }], "2026-12", seen);
  const warn = at(85, []);
  assert.equal(warn.fresh.length, 1);
  assert.equal(at(90, warn.keys).fresh.length, 0);
  const over = at(120, warn.keys);
  assert.equal(over.fresh.length, 1);
  assert.equal(at(130, over.keys).fresh.length, 0);
  assert.equal(at(90, over.keys).fresh.length, 0);
  assert.equal(at(120, at(10, over.keys).keys).fresh.length, 1);
});
test("daily spending and the month grid", () => {
  assert.deepEqual(daily([{ amount: -0.1, date: "2026-12-01" }, { amount: -0.2, date: "2026-12-01" }, { amount: 50, date: "2026-12-01" }, { amount: -5, date: "2026-11-30" }], "2026-12"), { "2026-12-01": 0.3 });
  const g = monthGrid("2026-12");
  assert.equal(g.days.length, 31);
  assert.equal(g.blanks, 2);
});
test("reminder wording and links", () => {
  const v = { name: "Ann", amount: "₹300", date: "1 Dec", me: "" };
  assert.equal(fillReminder("{name} owes {amount} since {date} {me}", v), "Ann owes ₹300 since 1 Dec");
  assert.match(fillReminder("  ", v), /^Hi Ann/);
  assert.equal(whatsappNumber("98765 43210"), "919876543210");
  assert.equal(whatsappNumber("098765-43210"), "919876543210");
  assert.equal(whatsappNumber("+971 50 123 4567"), "971501234567");
  assert.equal(whatsappNumber("123"), "");
  assert.equal(whatsappLink("9876543210", "a & b"), "https://wa.me/919876543210?text=a%20%26%20b");
  assert.equal(smsLink("+91 98765 43210", "hi"), "sms:+919876543210?body=hi");
});
test("phone numbers and settings survive backup", () => {
  assert.equal(cleanLoans([{ id: "a", person: "A", direction: "lent", amount: 1, phone: "9", payments: [] }])[0].phone, "9");
  const out = parseBackup(JSON.stringify({ transactions: [], settings: { theme: "dark", name: "F", onboarded: true, reminder: "yo {name}", alerts: false } }));
  assert.equal(out.settings?.reminder, "yo {name}");
  assert.equal(out.settings?.alerts, false);
});
test("one person, one balance", () => {
  const loan = (id: string, person: string, direction: "lent" | "borrowed", amount: number) => ({ id, person, direction, amount, date: `2026-12-0${id}`, payments: [] });
  const two = [loan("1", "Asha", "lent", 100), loan("2", " asha ", "lent", 40)];
  assert.equal(people(two).length, 1);
  assert.equal(people(two)[0].net, 140);
  const part = settle(two, "asha", 120, "2026-12-09", "b");
  assert.deepEqual(part.map((l) => loanTotals(l).left), [0, 20]);
  const mixed = [...two, loan("3", "Asha", "borrowed", 30)];
  assert.deepEqual(owed(mixed), { toGet: 110, toPay: 0 });
  const closed = settle(mixed, "asha", 110, "2026-12-09", "c");
  assert.ok(closed.every((l) => loanTotals(l).settled));
  assert.ok(undoBatches(closed, offsetBatches(closed[2])).every((l) => !l.payments.length));
  assert.equal(settle(two, "asha", 141, "2026-12-09"), two);
  assert.equal(nameForPhone([{ ...two[0], phone: "+91 98765 43210" }], "9876543210"), "Asha");
});
