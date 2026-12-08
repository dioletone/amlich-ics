import { test } from "node:test";
import assert from "node:assert/strict";
import { jdFromDate, jdToDate, lunarToSolar, solarToLunar } from "../amlich.js";

test("jdFromDate: known Julian day numbers (Gregorian and pre-1582 Julian)", () => {
  assert.equal(jdFromDate(1, 1, 2000), 2451545);
  assert.equal(jdFromDate(15, 10, 1582), 2299161);
  assert.equal(jdFromDate(4, 10, 1582), 2299160);
});

test("solarToLunar: Tết 1900 and 2050", () => {
  assert.deepEqual(solarToLunar(31, 1, 1900), { day: 1, month: 1, year: 1900, leap: false });
  assert.deepEqual(solarToLunar(23, 1, 2050), { day: 1, month: 1, year: 2050, leap: false });
});

test("jdToDate inverts jdFromDate (Gregorian and Julian)", () => {
  assert.deepEqual(jdToDate(2451545), { day: 1, month: 1, year: 2000 });
  assert.deepEqual(jdToDate(2299161), { day: 15, month: 10, year: 1582 });
  assert.deepEqual(jdToDate(2299160), { day: 4, month: 10, year: 1582 });
});

test("lunarToSolar: Tết 2024 and leap month 2/2023", () => {
  assert.deepEqual(lunarToSolar(1, 1, 2024), { day: 10, month: 2, year: 2024 });
  assert.deepEqual(lunarToSolar(1, 2, 2023, true), { day: 22, month: 3, year: 2023 });
  assert.deepEqual(lunarToSolar(1, 2, 2023, false), { day: 20, month: 2, year: 2023 });
});

test("lunarToSolar: nonexistent dates and bad input return null", () => {
  assert.equal(lunarToSolar(1, 2, 2024, true), null);
  assert.equal(lunarToSolar(30, 12, 2024), null);
  for (const args of [[0, 1, 2024], [31, 1, 2024], [1, 0, 2024], [1, 13, 2024], [1.5, 1, 2024], ["1", 1, 2024]]) {
    assert.equal(lunarToSolar(...args), null, JSON.stringify(args));
  }
});

test("round trip: every solar day 2019-01-01..2027-12-31 survives solarToLunar -> lunarToSolar", () => {
  let failures = 0;
  for (let t = Date.UTC(2019, 0, 1); t <= Date.UTC(2027, 11, 31); t += 86400000) {
    const d = new Date(t);
    const s = { day: d.getUTCDate(), month: d.getUTCMonth() + 1, year: d.getUTCFullYear() };
    const l = solarToLunar(s.day, s.month, s.year);
    const back = lunarToSolar(l.day, l.month, l.year, l.leap);
    if (!back || back.day !== s.day || back.month !== s.month || back.year !== s.year) failures++;
  }
  assert.equal(failures, 0);
});

test("property: random lunar dates either return null or round-trip through solarToLunar", () => {
  let seed = 15;
  const rand = (n) => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed % n;
  };
  for (let i = 0; i < 2000; i++) {
    const day = 1 + rand(30);
    const month = 1 + rand(12);
    const year = 1900 + rand(200);
    const leap = rand(4) === 0;
    const s = lunarToSolar(day, month, year, leap);
    if (s === null) continue;
    assert.deepEqual(solarToLunar(s.day, s.month, s.year), { day, month, year, leap });
  }
});
