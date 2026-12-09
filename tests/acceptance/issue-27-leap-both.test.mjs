// Acceptance tests for issue #27 — gioEvents option leapPolicy: "both" (F-04).
import { test } from "node:test";
import assert from "node:assert/strict";
import { lunarToSolar } from "../../amlich.js";

const { gioEvents } = await import(new URL("../../gio.js", import.meta.url).href);
const pad = (n) => String(n).padStart(2, "0");
const iso = (s) => `${s.year}-${pad(s.month)}-${pad(s.day)}`;
const rec = (day, month) => ({ name: "Ông nội", day, month, leap: true });

test("2025 leap 6, day 10, both: regular and leap-month dates with different UIDs", () => {
  const evs = gioEvents(rec(10, 6), { from: "2025-01-01", years: 1, leapPolicy: "both" });
  assert.equal(evs.length, 2);
  assert.deepEqual(evs.map((e) => e.date).sort(), [iso(lunarToSolar(10, 6, 2025)), iso(lunarToSolar(10, 6, 2025, true))].sort());
  assert.notEqual(evs[0].uid, evs[1].uid);
  for (const e of evs) assert.ok(e.summary.includes("Ông nội"));
});

test("other leap month (2023 leap 2, day 10): both dates appear in 2023, UIDs distinct", () => {
  const evs = gioEvents(rec(10, 2), { from: "2023-01-01", years: 1, leapPolicy: "both" });
  const dates = evs.map((e) => e.date);
  assert.ok(dates.includes(iso(lunarToSolar(10, 2, 2023))));
  assert.ok(dates.includes(iso(lunarToSolar(10, 2, 2023, true))));
  assert.equal(evs.length, 2);
  assert.equal(new Set(evs.map((e) => e.uid)).size, 2);
});

test("year without that leap month yields only the regular event", () => {
  // 2024 has no leap month 6; 2025 does
  const evs = gioEvents(rec(10, 6), { from: "2024-01-01", years: 1, leapPolicy: "both" });
  assert.equal(evs.length, 1);
  assert.equal(evs[0].date, iso(lunarToSolar(10, 6, 2024)));
  // multi-year span from 2023 with leap month 2 (only 2023 has it among 2023-2025)
  const multi = gioEvents(rec(10, 2), { from: "2024-01-01", years: 2, leapPolicy: "both" });
  assert.equal(multi.length, 2);
  assert.equal(new Set(multi.map((e) => e.uid)).size, 2);
});

test("UIDs are unique across a multi-year run and stable across calls", () => {
  const o = { from: "2023-01-01", years: 4, leapPolicy: "both" };
  const a = gioEvents(rec(10, 2), o);
  const b = gioEvents(rec(10, 2), o);
  assert.deepEqual(a, b);
  assert.equal(new Set(a.map((e) => e.uid)).size, a.length);
  assert.ok(a.length >= 5, "one extra event for leap 2023");
});

test("no policy and 'regular' give identical, unchanged output", () => {
  const base = gioEvents(rec(10, 6), { from: "2025-01-01", years: 3 });
  assert.deepEqual(gioEvents(rec(10, 6), { from: "2025-01-01", years: 3, leapPolicy: "regular" }), base);
  assert.equal(base.length, 3);
  const other = { name: "Bà", day: 3, month: 4, leap: false };
  assert.deepEqual(gioEvents(other, { from: "2024-01-01", leapPolicy: "regular" }), gioEvents(other, { from: "2024-01-01" }));
});

test("'both' does not alter the regular-month events or their UIDs", () => {
  const reg = gioEvents(rec(10, 6), { from: "2025-01-01", years: 1 });
  const both = gioEvents(rec(10, 6), { from: "2025-01-01", years: 1, leapPolicy: "both" });
  assert.ok(both.some((e) => e.uid === reg[0].uid && e.date === reg[0].date));
});

test("unknown leapPolicy throws RangeError", () => {
  assert.throws(() => gioEvents(rec(10, 6), { from: "2025-01-01", years: 1, leapPolicy: "bogus" }), RangeError);
  assert.throws(() => gioEvents({ name: "x", day: 1, month: 1 }, { from: "2025-01-01", leapPolicy: "" }), RangeError);
});
