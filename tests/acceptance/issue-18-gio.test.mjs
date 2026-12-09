// Acceptance tests for issue #18 — expand a giỗ into yearly all-day events (F-03).
// Public interface: gio.js exports gioEvents({ name, day, month, leap }, { from, years = 10 })
//   -> Array<{ uid, date: 'YYYY-MM-DD', summary }> (buildIcs shape), one per lunar year, dates >= from.
import { test } from "node:test";
import assert from "node:assert/strict";
import { lunarToSolar } from "../../amlich.js";
import { buildIcs } from "../../ics.js";

async function gio(rec, opts) {
  const mod = await import(new URL("../../gio.js", import.meta.url).href);
  assert.equal(typeof mod.gioEvents, "function", "gio.js must export gioEvents");
  const out = mod.gioEvents(rec, opts);
  assert.ok(Array.isArray(out), "gioEvents must return an array");
  for (const ev of out) {
    assert.equal(typeof ev.uid, "string");
    assert.ok(ev.uid.length > 0);
    assert.match(ev.date, /^\d{4}-\d{2}-\d{2}$/);
    assert.equal(typeof ev.summary, "string");
  }
  return out;
}
const pad = (n) => String(n).padStart(2, "0");
const iso = (s) => `${s.year}-${pad(s.month)}-${pad(s.day)}`;
// Independent oracle: regular-month date for a lunar year, falling back from day 30 to 29.
function expected(day, month, lunarYear) {
  return iso(lunarToSolar(day, month, lunarYear) ?? lunarToSolar(day - 1, month, lunarYear));
}

test("Ông nội 15/8 from 2024-01-01: 10 events, first two 2024-09-17 and 2025-10-06, name in summary", async () => {
  const evs = await gio({ name: "Ông nội", day: 15, month: 8, leap: false }, { from: "2024-01-01" });
  assert.equal(evs.length, 10);
  assert.equal(evs[0].date, "2024-09-17");
  assert.equal(evs[1].date, "2025-10-06");
  for (const e of evs) assert.ok(e.summary.includes("Ông nội"), e.summary);
  const dates = evs.map((e) => e.date);
  assert.deepEqual(dates, [...dates].sort());
  assert.equal(new Set(evs.map((e) => e.uid)).size, 10, "uids unique per year");
});

test("every event matches the converter for its lunar year (other date: 3/4, name 'Bà ngoại')", async () => {
  const evs = await gio({ name: "Bà ngoại", day: 3, month: 4, leap: false }, { from: "2025-06-01" });
  assert.equal(evs.length, 10);
  // 3/4 of lunar 2025 is 2025-04-30 (< from), so the series starts with lunar 2026.
  evs.forEach((e, i) => assert.equal(e.date, expected(3, 4, 2026 + i), `lunar ${2026 + i}`));
  assert.ok(evs.every((e) => e.summary.includes("Bà ngoại")));
});

test("years option controls the count; a date equal to `from` is included", async () => {
  const rec = { name: "X", day: 15, month: 8, leap: false };
  assert.equal((await gio(rec, { from: "2024-01-01", years: 3 })).length, 3);
  assert.equal((await gio(rec, { from: "2024-01-01", years: 1 })).length, 1);
  const same = await gio(rec, { from: "2024-09-17", years: 2 });
  assert.equal(same[0].date, "2024-09-17");
  const after = await gio(rec, { from: "2024-09-18", years: 2 });
  assert.equal(after[0].date, "2025-10-06");
});

test("day 30 of month 12: 2024-02-09 (30-day month), then falls back to day 29 = 2025-01-28", async () => {
  const evs = await gio({ name: "Cụ", day: 30, month: 12, leap: false }, { from: "2024-01-01" });
  assert.equal(evs.length, 10);
  assert.equal(evs[0].date, "2024-02-09");
  assert.equal(evs[1].date, "2025-01-28");
  // Never a missing event: each date equals the oracle for lunar years 2023..2032.
  evs.forEach((e, i) => assert.equal(e.date, expected(30, 12, 2023 + i), `lunar ${2023 + i}`));
});

test("day 30 fallback for another short month (30/1): each year is present, 30 or 29", async () => {
  const evs = await gio({ name: "Y", day: 30, month: 1, leap: false }, { from: "2024-01-01" });
  assert.equal(evs.length, 10);
  evs.forEach((e, i) => assert.equal(e.date, expected(30, 1, 2024 + i), `lunar ${2024 + i}`));
});

test("leap-month giỗ 10/2 leap from 2023-01-01: 2023 on regular 10/2 (2023-03-01), once only", async () => {
  const evs = await gio({ name: "Ông", day: 10, month: 2, leap: true }, { from: "2023-01-01" });
  assert.equal(evs.length, 10);
  assert.equal(evs[0].date, "2023-03-01");
  assert.equal(evs.filter((e) => e.date.startsWith("2023-")).length, 1, "2023 observed once");
  assert.notEqual(evs[1].date.slice(0, 4), "2023");
  // Years without that leap month also use the regular month.
  evs.forEach((e, i) => assert.equal(e.date, expected(10, 2, 2023 + i), `lunar ${2023 + i}`));
});

test("leap-month giỗ in another leap month (2025 has leap 6): 5/6 leap observed on regular 5/6 once", async () => {
  const evs = await gio({ name: "Z", day: 5, month: 6, leap: true }, { from: "2025-01-01", years: 3 });
  assert.equal(evs.length, 3);
  assert.equal(evs[0].date, expected(5, 6, 2025));
  assert.equal(evs.filter((e) => e.date.startsWith("2025-")).length, 1);
  assert.equal(evs[1].date, expected(5, 6, 2026));
});

test("uids are stable: same input twice, or later `from`, gives equal uids per lunar year", async () => {
  const rec = { name: "Ông nội", day: 15, month: 8, leap: false };
  const a = await gio(rec, { from: "2024-01-01" });
  const b = await gio(rec, { from: "2024-01-01" });
  assert.deepEqual(a.map((e) => e.uid), b.map((e) => e.uid));
  const later = await gio(rec, { from: "2026-01-01" });
  const aByDate = Object.fromEntries(a.map((e) => [e.date, e.uid]));
  const common = later.filter((e) => e.date in aByDate);
  assert.ok(common.length >= 5, "ranges overlap");
  for (const e of common) assert.equal(e.uid, aByDate[e.date]);
});

test("uids stay stable for the day-30 fallback and leap records, and differ between giỗ", async () => {
  const rec = { name: "Cụ", day: 30, month: 12, leap: false };
  const a = await gio(rec, { from: "2024-01-01" });
  const b = await gio(rec, { from: "2025-01-01" });
  const bm = Object.fromEntries(b.map((e) => [e.date, e.uid]));
  for (const e of a) if (e.date in bm) assert.equal(bm[e.date], e.uid);
  const other = await gio({ name: "Cụ", day: 29, month: 12, leap: false }, { from: "2024-01-01" });
  const uids = new Set(a.map((e) => e.uid));
  assert.ok(other.every((e) => !uids.has(e.uid)), "different giỗ must not share uids");
  const o2 = await gio({ name: "Khác", day: 30, month: 12, leap: false }, { from: "2024-01-01" });
  assert.ok(o2.every((e) => !uids.has(e.uid)), "different name must not share uids");
});

test("output feeds buildIcs and yields a valid calendar with one VEVENT per event", async () => {
  const evs = await gio({ name: "Ông nội", day: 15, month: 8, leap: false }, { from: "2024-01-01" });
  const ics = buildIcs(evs, { now: new Date("2024-01-01T00:00:00Z") });
  assert.equal((ics.match(/BEGIN:VEVENT/g) || []).length, 10);
  assert.match(ics, /DTSTART;VALUE=DATE:20240917/);
});
