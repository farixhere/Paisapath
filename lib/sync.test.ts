import { test } from "node:test";
import assert from "node:assert/strict";
import { decide, fingerprint } from "./sync.ts";
import { loanTotals, owed, parseBackup, type Loan } from "./data.ts";

const meta = { user: "me", stamp: "t1", hash: "a" };
const remote = (stamp: string, hash: string) => ({ stamp, hash });

test("a new or empty phone never overwrites the cloud", () => {
  assert.equal(decide({ user: "me", meta: null, hash: "e", empty: true, remote: remote("t9", "z") }), "pull");
  assert.equal(decide({ user: "me", meta: null, hash: "b", empty: false, remote: remote("t9", "z") }), "ask");
});
test("normal changes flow one way", () => {
  assert.equal(decide({ user: "me", meta: null, hash: "a", empty: false, remote: null }), "push");
  assert.equal(decide({ user: "me", meta, hash: "b", empty: false, remote: remote("t1", "a") }), "push");
  assert.equal(decide({ user: "me", meta, hash: "a", empty: false, remote: remote("t2", "c") }), "pull");
  assert.equal(decide({ user: "me", meta, hash: "a", empty: false, remote: remote("t1", "a") }), "none");
});
test("clashes and account switches ask first", () => {
  assert.equal(decide({ user: "me", meta, hash: "b", empty: false, remote: remote("t2", "c") }), "ask");
  assert.equal(decide({ user: "you", meta, hash: "a", empty: false, remote: null }), "ask");
});
test("fingerprint ignores key order", () => assert.equal(fingerprint({ a: 1, b: [2] }), fingerprint({ b: [2], a: 1 })));
test("part payments", () => {
  const loan: Loan = { id: "l", person: "A", direction: "lent", amount: 300, date: "2026-12-01", payments: [{ id: "p", amount: 150, date: "2026-12-10" }] };
  assert.deepEqual(loanTotals(loan), { paid: 150, left: 150, settled: false });
  assert.deepEqual(owed([loan]), { toGet: 150, toPay: 0 });
  assert.equal(parseBackup(JSON.stringify({ loans: [loan] })).loans?.[0].person, "A");
});
