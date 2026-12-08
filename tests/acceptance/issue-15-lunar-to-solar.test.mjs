// Acceptance tests for issue #15 — lunar -> solar conversion (F-01).
// Public interface under test:
//   amlich.js (ES module at the site root) exporting
//     lunarToSolar(day, month, year, leap?) -> { day, month, year } | null
//   alongside the existing solarToLunar(dd, mm, yyyy) -> { day, month, year, leap }.
// Expected values follow the Ho Ngoc Duc algorithm at UTC+7 (Vietnamese calendar).
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

const AMLICH_URL = new URL("../../amlich.js", import.meta.url);

async function loadAmlich() {
  assert.ok(existsSync(fileURLToPath(AMLICH_URL)), "amlich.js must exist at the site root");
  const mod = await import(AMLICH_URL.href);
  assert.equal(typeof mod.lunarToSolar, "function", "amlich.js must export lunarToSolar");
  assert.equal(typeof mod.solarToLunar, "function", "amlich.js must still export solarToLunar");
  return mod;
}

function check(lunarToSolar, args, expected) {
  const got = lunarToSolar(...args);
  assert.ok(got && typeof got === "object", `lunarToSolar(${args.join(", ")}) must return an object`);
  assert.deepEqual(
    { day: got.day, month: got.month, year: got.year },
    expected,
    `lunarToSolar(${args.join(", ")})`,
  );
}

function checkNull(lunarToSolar, args) {
  let got;
  assert.doesNotThrow(() => {
    got = lunarToSolar(...args);
  }, `lunarToSolar(${args.join(", ")}) must not throw`);
  assert.equal(got, null, `lunarToSolar(${args.join(", ")}) must return null`);
}

// --- Given amlich.js / When lunarToSolar(1, 1, 2024) / Then { day: 10, month: 2, year: 2024 }

test("Tết 2024: lunarToSolar(1, 1, 2024) returns 10 Feb 2024", async () => {
  const { lunarToSolar } = await loadAmlich();
  check(lunarToSolar, [1, 1, 2024], { day: 10, month: 2, year: 2024 });
});

test("other Tết days and mid-month dates convert correctly", async () => {
  const { lunarToSolar } = await loadAmlich();
  check(lunarToSolar, [1, 1, 2025], { day: 29, month: 1, year: 2025 });
  check(lunarToSolar, [1, 1, 2026], { day: 17, month: 2, year: 2026 });
  check(lunarToSolar, [15, 1, 2024], { day: 24, month: 2, year: 2024 }); // rằm tháng Giêng
  check(lunarToSolar, [3, 7, 2025], { day: 25, month: 8, year: 2025 });
});

test("lunar month 11/12 map into the next solar year", async () => {
  const { lunarToSolar } = await loadAmlich();
  check(lunarToSolar, [30, 12, 2023], { day: 9, month: 2, year: 2024 }); // giao thừa, 30-day month
  check(lunarToSolar, [1, 12, 2024], { day: 31, month: 12, year: 2024 });
  check(lunarToSolar, [1, 12, 2026], { day: 8, month: 1, year: 2027 });
});

// --- Given leap month 2 of 2023 / When lunarToSolar(1, 2, 2023, true|false)

test("leap month 2 of 2023: leap and regular months differ", async () => {
  const { lunarToSolar } = await loadAmlich();
  check(lunarToSolar, [1, 2, 2023, true], { day: 22, month: 3, year: 2023 });
  check(lunarToSolar, [1, 2, 2023, false], { day: 20, month: 2, year: 2023 });
});

test("other leap months (4/2020, 6/2025) resolve leap vs regular", async () => {
  const { lunarToSolar } = await loadAmlich();
  check(lunarToSolar, [1, 4, 2020, true], { day: 23, month: 5, year: 2020 });
  check(lunarToSolar, [1, 4, 2020, false], { day: 23, month: 4, year: 2020 });
  check(lunarToSolar, [1, 6, 2025, true], { day: 25, month: 7, year: 2025 });
  check(lunarToSolar, [4, 6, 2025, true], { day: 28, month: 7, year: 2025 });
  check(lunarToSolar, [1, 6, 2025, false], { day: 25, month: 6, year: 2025 });
});

// --- Given a nonexistent leap month or day 30 in a 29-day month / Then null, no throw

test("nonexistent leap month 2/2024 returns null", async () => {
  const { lunarToSolar } = await loadAmlich();
  checkNull(lunarToSolar, [1, 2, 2024, true]);
});

test("day 30 of 29-day month 12/2024 returns null", async () => {
  const { lunarToSolar } = await loadAmlich();
  checkNull(lunarToSolar, [30, 12, 2024]);
  checkNull(lunarToSolar, [30, 12, 2024, false]);
});

test("other nonexistent leap months and day-30-in-29-day-month inputs return null", async () => {
  const { lunarToSolar } = await loadAmlich();
  checkNull(lunarToSolar, [1, 6, 2024, true]); // 2024 has no leap month
  checkNull(lunarToSolar, [1, 4, 2025, true]); // 2025's leap month is 6, not 4
  checkNull(lunarToSolar, [15, 2, 2020, true]); // 2020's leap month is 4, not 2
  checkNull(lunarToSolar, [30, 1, 2024]); // tháng Giêng 2024 has 29 days
  checkNull(lunarToSolar, [30, 2, 2023, true]); // leap 2/2023 has 29 days
  checkNull(lunarToSolar, [30, 6, 2025, true]); // leap 6/2025 has 29 days
});

test("day 29 of a 29-day month still converts (boundary next to the null case)", async () => {
  const { lunarToSolar } = await loadAmlich();
  check(lunarToSolar, [29, 12, 2024], { day: 28, month: 1, year: 2025 });
  check(lunarToSolar, [29, 2, 2023, true], { day: 19, month: 4, year: 2023 });
});

// --- Given every solar day in a range / When solarToLunar then lunarToSolar / Then original date

function roundTrip({ solarToLunar, lunarToSolar }, fromYear, toYear) {
  const failures = [];
  let count = 0;
  for (let t = Date.UTC(fromYear, 0, 1); t <= Date.UTC(toYear, 11, 31); t += 86400000) {
    const d = new Date(t);
    const solar = { day: d.getUTCDate(), month: d.getUTCMonth() + 1, year: d.getUTCFullYear() };
    const l = solarToLunar(solar.day, solar.month, solar.year);
    const back = lunarToSolar(l.day, l.month, l.year, l.leap);
    count++;
    if (!back || back.day !== solar.day || back.month !== solar.month || back.year !== solar.year) {
      failures.push(`${JSON.stringify(solar)} -> ${JSON.stringify(l)} -> ${JSON.stringify(back)}`);
    }
  }
  return { count, failures };
}

test("round trip: every solar day 2019-01-01..2027-12-31 comes back unchanged", async () => {
  const mod = await loadAmlich();
  const { count, failures } = roundTrip(mod, 2019, 2027);
  assert.equal(count, 3287);
  assert.deepEqual(failures.slice(0, 5), [], `${failures.length} dates failed the round trip`);
});

test("round trip: every solar day 2032-01-01..2034-12-31 (around the 2033 leap month) comes back unchanged", async () => {
  const mod = await loadAmlich();
  const { failures } = roundTrip(mod, 2032, 2034);
  assert.deepEqual(failures.slice(0, 5), [], `${failures.length} dates failed the round trip`);
});
