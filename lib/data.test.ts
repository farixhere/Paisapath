import { test } from "node:test";
import assert from "node:assert/strict";
import { KEYS, cleanTransactions, loadData, makeBackup, parseAmount, parseBackup, sum, totals, tripCsv, tripStatus, tripTotals, emptyData, type Trip } from "./data.ts";

const trip: Trip = { id: "t", name: "Goa", target: 1000, startDate: "2026-12-20", endDate: "2026-12-25", contributors: [{ id: "c", name: "=A", expected: 500 }], payments: [{ id: "p", contributorId: "c", amount: 200.1, date: "2026-12-01" }], expenses: [{ id: "e", title: "Cab", category: "Transport", amount: 50.2, date: "2026-12-02" }] };
const fakeStore = (init: Record<string, string>) => {
  const m = new Map(Object.entries(init));
  return { m, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
};

test("sums have no float drift", () => assert.equal(sum([0.1, 0.2]), 0.3));
test("amount input", () => { assert.equal(parseAmount("1,250.50"), 1250.5); assert.equal(parseAmount("-1"), null); assert.equal(parseAmount("0"), null); assert.equal(parseAmount("0", true), 0); assert.equal(parseAmount("1e5"), null); });
test("old transactions keep working and gain a date from their id", () => {
  const [a, b] = cleanTransactions([{ id: "1", name: "x", category: "Food", amount: -60 }, { id: `${Date.UTC(2026, 11, 1, 12)}-ab`, name: "y", category: "Income", amount: 1000 }]);
  assert.equal(a.date, undefined);
  assert.equal(b.date, "2026-12-01");
  assert.equal(totals([a, b]).balance, 940);
});
test("trip totals and status", () => {
  assert.deepEqual([tripTotals(trip).remaining, tripTotals(trip).pending], [149.9, 299.9]);
  assert.equal(tripStatus(trip, "2026-12-19"), "Planned");
  assert.equal(tripStatus(trip, "2026-12-25"), "Ongoing");
  assert.equal(tripStatus(trip, "2026-12-26"), "Completed");
});
test("corrupt data is copied aside, never lost", () => {
  const store = fakeStore({ [KEYS.trips]: "{oops" });
  const { warnings } = loadData(store);
  assert.equal(warnings.length, 1);
  assert.ok([...store.m.keys()].some((k) => k.startsWith(`${KEYS.trips}-recovery-`)));
});
test("restores every backup format", () => {
  const full = { ...emptyData(), trips: [trip] };
  assert.equal(parseBackup(makeBackup(full)).trips?.[0].name, "Goa");
  assert.equal(parseBackup(JSON.stringify({ app: "PaisaPath", version: 1, trips: [trip] })).transactions, undefined);
  assert.equal(parseBackup(JSON.stringify({ [KEYS.trips]: JSON.stringify([trip]) })).trips?.length, 1);
  assert.throws(() => parseBackup(JSON.stringify({ trips: [{ id: 1 }] })));
  assert.throws(() => parseBackup("{}"));
});
test("CSV neutralises formulas", () => assert.ok(tripCsv(trip).includes(`"'=A"`)));
