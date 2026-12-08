import { test } from "node:test";
import assert from "node:assert/strict";
import { jdFromDate, solarToLunar } from "../amlich.js";

test("jdFromDate: known Julian day numbers (Gregorian and pre-1582 Julian)", () => {
  assert.equal(jdFromDate(1, 1, 2000), 2451545);
  assert.equal(jdFromDate(15, 10, 1582), 2299161);
  assert.equal(jdFromDate(4, 10, 1582), 2299160);
});

test("solarToLunar: Tết 1900 and 2050", () => {
  assert.deepEqual(solarToLunar(31, 1, 1900), { day: 1, month: 1, year: 1900, leap: false });
  assert.deepEqual(solarToLunar(23, 1, 2050), { day: 1, month: 1, year: 2050, leap: false });
});
