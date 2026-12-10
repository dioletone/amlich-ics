// Acceptance tests for issue #28 — gioEvents option shortMonth: "prev" (default) | "next" (F-04).
// "next": a day-30 giỗ in a 29-day month moves to the solar day after lunarToSolar(29, M, y).
// Events of lunar year y are selected by starting `from` at that year's day-29 date, because
// months 11 and 12 fall in solar year y+1. Preserved behaviour is asserted next to the new one.
import { test } from "node:test";
import assert from "node:assert/strict";
import { lunarToSolar } from "../../amlich.js";

const { gioEvents } = await import(new URL("../../gio.js", import.meta.url).href);
const pad = (n) => String(n).padStart(2, "0");
const iso = (s) => `${s.year}-${pad(s.month)}-${pad(s.day)}`;
const dayAfter = (s) => new Date(Date.UTC(s.year, s.month - 1, s.day + 1)).toISOString().slice(0, 10);
const rec = (day, month, leap = false) => ({ name: "Ông nội", day, month, leap });

// The single event of lunar year y: nothing from y-1 can be >= this year's day-29 date.
function ofYear(r, y, opts = {}) {
  const evs = gioEvents(r, { from: iso(lunarToSolar(29, r.month, y)), years: 1, ...opts });
  assert.equal(evs.length, 1);
  return evs[0];
}

// --- 29-day month, "next" -> day after day 29 ---

test("next: 30/12 of lunar 2024 (29-day month) lands on 2025-01-29", () => {
  assert.equal(lunarToSolar(30, 12, 2024), null);
  assert.equal(ofYear(rec(30, 12), 2024, { shortMonth: "next" }).date, "2025-01-29");
});

test("next: other short months, including a roll over the solar year end", () => {
  for (const [month, y, want] of [[1, 2024, "2024-03-10"], [8, 2025, "2025-10-21"], [11, 2032, "2033-01-01"]]) {
    assert.equal(lunarToSolar(30, month, y), null);
    assert.equal(dayAfter(lunarToSolar(29, month, y)), want);
    assert.equal(ofYear(rec(30, month), y, { shortMonth: "next" }).date, want, `30/${month}/${y}`);
  }
});

test("next: an event shifted onto `from` is included, while prev has already passed", () => {
  const opts = { from: "2025-01-29", years: 1 };
  assert.equal(gioEvents(rec(30, 12), { ...opts, shortMonth: "next" })[0].date, "2025-01-29");
  assert.ok(gioEvents(rec(30, 12), { ...opts, shortMonth: "prev" })[0].date > "2025-01-29");
});

test("next with leapPolicy both: the 29-day leap month moves to the next day too (30/6 leap, 2025)", () => {
  assert.equal(lunarToSolar(30, 6, 2025, true), null);
  const opts = { from: "2025-07-01", years: 1, leapPolicy: "both", shortMonth: "next" };
  const dates = gioEvents(rec(30, 6, true), opts).map((e) => e.date);
  assert.ok(dates.includes("2025-08-23"), `leap-month occurrence, got ${dates}`);
  assert.equal(dates.length, 2);
});

// --- absent or "prev" -> day 29, as today ---

test("default and prev keep day 29 where next moves (30/12, lunar 2024)", () => {
  assert.equal(ofYear(rec(30, 12), 2024).date, "2025-01-28");
  assert.equal(ofYear(rec(30, 12), 2024, { shortMonth: "prev" }).date, "2025-01-28");
  assert.equal(ofYear(rec(30, 12), 2024, { shortMonth: "next" }).date, "2025-01-29");
});

test("prev over ten years equals the default output; next differs only in short-month years", () => {
  const r = { name: "Bà ngoại", day: 30, month: 4, leap: false };
  const opts = { from: "2027-01-01" };
  const base = gioEvents(r, opts);
  assert.deepEqual(gioEvents(r, { ...opts, shortMonth: "prev" }), base);
  const next = gioEvents(r, { ...opts, shortMonth: "next" });
  const want = base.map((e, i) => {
    const y = 2027 + i;
    return lunarToSolar(30, 4, y) ? e.date : dayAfter(lunarToSolar(29, 4, y));
  });
  assert.notDeepEqual(want, base.map((e) => e.date), "fixture must contain a short month");
  assert.deepEqual(next.map((e) => e.date), want);
});

// --- 30-day month -> unchanged ---

test("next: 30/12 of lunar 2023 (30 days) stays 2024-02-09; the short 2024 moves", () => {
  const evs = gioEvents(rec(30, 12), { from: "2024-01-01", years: 2, shortMonth: "next" });
  assert.deepEqual(evs.map((e) => e.date), ["2024-02-09", "2025-01-29"]);
});

test("next: 30-day months are untouched across mixed years (30/7, 2026-2033)", () => {
  const opts = { from: "2026-01-01", years: 8 };
  const evs = gioEvents(rec(30, 7), { ...opts, shortMonth: "next" });
  const want = Array.from({ length: 8 }, (_, i) => {
    const full = lunarToSolar(30, 7, 2026 + i);
    return full ? iso(full) : dayAfter(lunarToSolar(29, 7, 2026 + i));
  });
  assert.deepEqual(evs.map((e) => e.date), want);
});

test("next does not move a day-29 giỗ in a short month, only the day-30 one", () => {
  assert.equal(ofYear(rec(29, 8), 2025, { shortMonth: "next" }).date, iso(lunarToSolar(29, 8, 2025)));
  assert.equal(ofYear(rec(30, 8), 2025, { shortMonth: "next" }).date, dayAfter(lunarToSolar(29, 8, 2025)));
});

// --- invalid values ---

test("shortMonth 'bogus' throws RangeError", () => {
  assert.throws(() => gioEvents(rec(30, 12), { from: "2025-01-01", years: 1, shortMonth: "bogus" }), RangeError);
});

test("other invalid shortMonth values throw, even when day 30 is not involved", () => {
  for (const shortMonth of ["NEXT", "", "both", "previous"]) {
    assert.throws(
      () => gioEvents(rec(15, 8), { from: "2026-01-01", years: 1, shortMonth }),
      RangeError,
      JSON.stringify(shortMonth),
    );
  }
});

// --- UIDs ---

test("UIDs are identical for default, prev and next, so re-imports do not duplicate", () => {
  const opts = { from: "2024-01-01" };
  const uids = (o) => gioEvents(rec(30, 12), { ...opts, ...o }).map((e) => e.uid);
  const dates = (o) => gioEvents(rec(30, 12), { ...opts, ...o }).map((e) => e.date);
  assert.notDeepEqual(dates({ shortMonth: "next" }), dates({}), "policy must change some dates");
  assert.deepEqual(uids({ shortMonth: "next" }), uids({}));
  assert.deepEqual(uids({ shortMonth: "prev" }), uids({}));
});

test("UIDs match across policies with leapPolicy both (30/6 leap)", () => {
  const opts = { from: "2025-01-01", years: 4, leapPolicy: "both" };
  const prev = gioEvents(rec(30, 6, true), { ...opts, shortMonth: "prev" });
  const next = gioEvents(rec(30, 6, true), { ...opts, shortMonth: "next" });
  assert.notDeepEqual(next.map((e) => e.date), prev.map((e) => e.date));
  assert.deepEqual(next.map((e) => e.uid), prev.map((e) => e.uid));
});
