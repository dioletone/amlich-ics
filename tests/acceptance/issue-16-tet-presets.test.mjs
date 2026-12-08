// Acceptance tests for issue #16 — Tết preset events for a lunar year (F-05).
// Public interface under test:
//   presets.js (pure ES module at the site root) exporting
//     tetEvents(lunarYear, lang) -> Array<{ uid, date: 'YYYY-MM-DD', summary }>
// The events are the main Tết days of `lunarYear`:
//   23/12 of the previous lunar year (ông Công ông Táo),
//   giao thừa = last day of month 12 of the previous lunar year (29 or 30),
//   mùng 1, 2, 3 of month 1 of `lunarYear`.
// Expected dates follow the Ho Ngoc Duc algorithm at UTC+7 (Vietnamese calendar).
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

const PRESETS_URL = new URL("../../presets.js", import.meta.url);
const ICS_URL = new URL("../../ics.js", import.meta.url);

async function loadTetEvents() {
  assert.ok(existsSync(fileURLToPath(PRESETS_URL)), "presets.js must exist at the site root");
  const mod = await import(PRESETS_URL.href);
  assert.equal(typeof mod.tetEvents, "function", "presets.js must export tetEvents");
  return mod.tetEvents;
}

async function events(year, lang) {
  const tetEvents = await loadTetEvents();
  const out = tetEvents(year, lang);
  assert.ok(Array.isArray(out), `tetEvents(${year}, '${lang}') must return an array`);
  for (const ev of out) {
    assert.ok(ev && typeof ev === "object", "each event must be an object");
    assert.equal(typeof ev.uid, "string", "event.uid must be a string");
    assert.ok(ev.uid.length > 0, "event.uid must be non-empty");
    assert.equal(typeof ev.date, "string", "event.date must be a string");
    assert.match(ev.date, /^\d{4}-\d{2}-\d{2}$/, "event.date must be YYYY-MM-DD");
    assert.equal(typeof ev.summary, "string", "event.summary must be a string");
    assert.ok(ev.summary.trim().length > 0, "event.summary must be non-empty");
  }
  return out;
}

const datesOf = (evs) => evs.map((e) => e.date).sort();
const byDate = (evs) => Object.fromEntries(evs.map((e) => [e.date, e]));
const nfcLower = (s) => s.normalize("NFC").toLowerCase();

// [lunarYear, ông Táo (23/12 prev), giao thừa (last of 12 prev), mùng 1, mùng 2, mùng 3]
const CASES = {
  2024: ["2024-02-02", "2024-02-09", "2024-02-10", "2024-02-11", "2024-02-12"], // month 12 has 30 days
  2025: ["2025-01-22", "2025-01-28", "2025-01-29", "2025-01-30", "2025-01-31"], // month 12 has 29 days
  2026: ["2026-02-10", "2026-02-16", "2026-02-17", "2026-02-18", "2026-02-19"], // 29 days, not in issue
  2023: ["2023-01-14", "2023-01-21", "2023-01-22", "2023-01-23", "2023-01-24"], // 30 days, not in issue
  1990: ["1990-01-19", "1990-01-26", "1990-01-27", "1990-01-28", "1990-01-29"], // 30 days, not in issue
  2030: ["2030-01-26", "2030-02-01", "2030-02-02", "2030-02-03", "2030-02-04"], // 29 days, not in issue
};

// --- Given presets.js / When tetEvents(2024, 'vi') / Then the five Tết dates in buildIcs shape

test("tetEvents(2024, 'vi') returns ông Táo, giao thừa and mùng 1-3 on the right solar dates", async () => {
  const evs = await events(2024, "vi");
  assert.deepEqual(datesOf(evs), ["2024-02-02", "2024-02-09", "2024-02-10", "2024-02-11", "2024-02-12"]);
});

test("tetEvents(2024, 'vi') labels 23 tháng Chạp as ông Táo and the 30th as giao thừa", async () => {
  const d = byDate(await events(2024, "vi"));
  assert.match(nfcLower(d["2024-02-02"].summary), /táo/, "23/12 summary must mention ông Táo");
  assert.match(nfcLower(d["2024-02-09"].summary), /giao thừa/, "last day of month 12 must be giao thừa");
  const tet = ["2024-02-10", "2024-02-11", "2024-02-12"].map((k) => d[k].summary);
  assert.equal(new Set(tet).size, 3, "mùng 1, 2, 3 must have distinct summaries");
});

test("tetEvents works for lunar years not named in the issue (30-day month 12)", async () => {
  for (const year of [2023, 1990]) {
    const evs = await events(year, "vi");
    assert.deepEqual(datesOf(evs), CASES[year], `tetEvents(${year}, 'vi')`);
    const giaoThua = byDate(evs)[CASES[year][1]];
    assert.match(nfcLower(giaoThua.summary), /giao thừa/, `giao thừa ${year}`);
  }
});

test("tetEvents output is accepted by buildIcs and yields one VEVENT per event", async () => {
  const evs = await events(2024, "vi");
  const { buildIcs } = await import(ICS_URL.href);
  const out = buildIcs(evs, { now: new Date(Date.UTC(2024, 0, 1)) });
  assert.equal((out.match(/BEGIN:VEVENT/g) ?? []).length, evs.length);
  for (const date of CASES[2024]) {
    assert.ok(out.includes(`DTSTART;VALUE=DATE:${date.replaceAll("-", "")}`), `ICS must contain ${date}`);
  }
});

// --- Given a year whose month 12 has 29 days / When tetEvents(2025, 'vi') / Then giao thừa is 29/12

test("tetEvents(2025, 'vi') puts giao thừa on 2025-01-28 (29/12/2024) and mùng 1 on 2025-01-29", async () => {
  const evs = await events(2025, "vi");
  assert.deepEqual(datesOf(evs), CASES[2025]);
  const d = byDate(evs);
  assert.match(nfcLower(d["2025-01-28"].summary), /giao thừa/, "giao thừa must be 29/12 when month 12 is short");
  assert.ok(!evs.some((e) => e.date === "2025-01-29" && /giao thừa/.test(nfcLower(e.summary))));
});

test("29-day month 12 years not named in the issue put giao thừa on the 29th", async () => {
  for (const year of [2026, 2030]) {
    const evs = await events(year, "vi");
    assert.deepEqual(datesOf(evs), CASES[year], `tetEvents(${year}, 'vi')`);
    const giaoThua = byDate(evs)[CASES[year][1]];
    assert.match(nfcLower(giaoThua.summary), /giao thừa/, `giao thừa ${year}`);
  }
});

// --- Given the same year called twice / When uids are compared / Then stable and unique

test("uids are identical across calls for the same year", async () => {
  for (const year of [2024, 2027]) {
    const a = await events(year, "vi");
    const b = await events(year, "vi");
    assert.deepEqual(
      a.map((e) => [e.date, e.uid]).sort(),
      b.map((e) => [e.date, e.uid]).sort(),
      `uids for ${year} must be stable`,
    );
  }
});

test("uids are distinct within a year and do not collide across years", async () => {
  const all = [];
  for (const year of [2024, 2025, 2031]) {
    const uids = (await events(year, "vi")).map((e) => e.uid);
    assert.equal(new Set(uids).size, uids.length, `uids within ${year} must be distinct`);
    all.push(...uids);
  }
  assert.equal(new Set(all).size, all.length, "uids must differ between lunar years");
});

// --- Given lang 'en' / When tetEvents is called / Then English summaries, same dates

test("tetEvents(2024, 'en') has the same dates as 'vi' with different (English) summaries", async () => {
  const vi = byDate(await events(2024, "vi"));
  const en = await events(2024, "en");
  assert.deepEqual(datesOf(en), CASES[2024]);
  for (const ev of en) {
    assert.notEqual(ev.summary, vi[ev.date].summary, `en summary for ${ev.date} must differ from vi`);
    assert.doesNotMatch(nfcLower(ev.summary), /giao thừa|ông công|mùng/, "en summary must not be Vietnamese");
  }
  assert.equal(new Set(en.map((e) => e.summary)).size, en.length, "en summaries must be distinct");
});

test("English summaries for another year keep the same dates as Vietnamese", async () => {
  for (const year of [2025, 2030]) {
    const vi = await events(year, "vi");
    const en = await events(year, "en");
    assert.deepEqual(datesOf(en), datesOf(vi), `dates for ${year}`);
    assert.deepEqual(datesOf(en), CASES[year]);
    const viByDate = byDate(vi);
    for (const ev of en) assert.notEqual(ev.summary, viByDate[ev.date].summary);
  }
});
