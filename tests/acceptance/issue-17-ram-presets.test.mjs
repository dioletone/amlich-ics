// Acceptance tests for issue #17 — rằm / mùng 1 preset events for a solar year (F-06).
// Public interface: presets.js exports ramEvents(solarYear, { vuLan, trungThu, lang })
//   -> Array<{ uid, date: 'YYYY-MM-DD', summary }>, one per solar day whose lunar day is 1 or 15.
import { test } from "node:test";
import assert from "node:assert/strict";
import { solarToLunar } from "../../amlich.js";

async function ram(year, opts) {
  const mod = await import(new URL("../../presets.js", import.meta.url).href);
  assert.equal(typeof mod.ramEvents, "function", "presets.js must export ramEvents");
  const out = mod.ramEvents(year, opts);
  assert.ok(Array.isArray(out), "ramEvents must return an array");
  for (const ev of out) {
    assert.equal(typeof ev.uid, "string");
    assert.ok(ev.uid.length > 0);
    assert.match(ev.date, /^\d{4}-\d{2}-\d{2}$/);
    assert.equal(typeof ev.summary, "string");
    assert.ok(ev.summary.trim().length > 0);
  }
  return out;
}

// Independent oracle: scan every solar day of the year with solarToLunar.
function expectedDays(year) {
  const res = [];
  for (let d = new Date(Date.UTC(year, 0, 1)); d.getUTCFullYear() === year; d = new Date(+d + 864e5)) {
    const l = solarToLunar(d.getUTCDate(), d.getUTCMonth() + 1, year);
    if (l.day === 1 || l.day === 15) res.push({ date: d.toISOString().slice(0, 10), ...l });
  }
  return res;
}
const byDate = (evs) => Object.fromEntries(evs.map((e) => [e.date, e]));
const lower = (s) => s.normalize("NFC").toLowerCase();

test("ramEvents(2024, {}): exactly the lunar day 1 and 15 dates, incl. 2024-09-17", async () => {
  const evs = await ram(2024, {});
  assert.deepEqual(evs.map((e) => e.date).sort(), expectedDays(2024).map((e) => e.date));
  assert.equal(evs.length, 25);
  assert.ok(byDate(evs)["2024-09-17"], "rằm tháng 8 present");
});

test("ramEvents covers other years too (2026, 2025) with correct date sets", async () => {
  for (const y of [2026, 2025, 2030]) {
    const evs = await ram(y, {});
    assert.deepEqual(evs.map((e) => e.date).sort(), expectedDays(y).map((e) => e.date), `year ${y}`);
    assert.ok(evs.every((e) => e.date.startsWith(`${y}-`)));
  }
});

test("2023 leap month 2: leap days present and marked as leap in vi", async () => {
  const evs = await ram(2023, { lang: "vi" });
  const m = byDate(evs);
  assert.ok(m["2023-03-22"], "mùng 1 tháng 2 nhuận");
  assert.ok(m["2023-04-05"], "rằm tháng 2 nhuận");
  assert.match(lower(m["2023-03-22"].summary), /nhuận/);
  assert.match(lower(m["2023-04-05"].summary), /nhuận/);
  // regular month 2 days are not marked leap
  assert.ok(m["2023-02-20"] && !/nhuận/.test(lower(m["2023-02-20"].summary)));
  assert.notEqual(m["2023-03-22"].summary, m["2023-02-20"].summary);
});

test("leap marking in other cases: 2025 leap month 6 (vi) and English wording", async () => {
  const vi = byDate(await ram(2025, { lang: "vi" }));
  assert.match(lower(vi["2025-07-25"].summary), /nhuận/);
  assert.match(lower(vi["2025-08-08"].summary), /nhuận/);
  const en = byDate(await ram(2023, { lang: "en" }));
  assert.match(lower(en["2023-03-22"].summary), /leap/);
  assert.ok(!/leap/.test(lower(en["2023-02-20"].summary)));
});

test("2024 has no leap marks", async () => {
  for (const e of await ram(2024, { lang: "vi" })) assert.ok(!/nhuận/.test(lower(e.summary)), e.summary);
});

test("Vu Lan and Trung Thu titles for 2025 when enabled; plain rằm title when disabled", async () => {
  const on = byDate(await ram(2025, { vuLan: true, trungThu: true }));
  const off = byDate(await ram(2025, { vuLan: false, trungThu: false }));
  assert.match(lower(on["2025-09-06"].summary), /vu lan/);
  assert.match(lower(on["2025-10-06"].summary), /trung thu/);
  assert.ok(!/vu lan/.test(lower(off["2025-09-06"].summary)));
  assert.ok(!/trung thu/.test(lower(off["2025-10-06"].summary)));
  assert.notEqual(on["2025-09-06"].summary, off["2025-09-06"].summary);
  assert.notEqual(on["2025-10-06"].summary, off["2025-10-06"].summary);
  // the flags only change those two events
  for (const d of Object.keys(off)) {
    if (d !== "2025-09-06" && d !== "2025-10-06") assert.equal(on[d].summary, off[d].summary, d);
  }
  assert.equal(Object.keys(on).length, Object.keys(off).length);
});

test("flags are independent and work for another year (2026: Vu Lan 09-... Trung Thu 2026-09-25)", async () => {
  const onlyVu = byDate(await ram(2026, { vuLan: true }));
  const onlyTt = byDate(await ram(2026, { trungThu: true }));
  const vuDate = expectedDays(2026).find((e) => e.day === 15 && e.month === 7 && !e.leap).date;
  assert.equal(vuDate, "2026-08-27");
  assert.match(lower(onlyVu[vuDate].summary), /vu lan/);
  assert.ok(!/trung thu/.test(lower(onlyVu["2026-09-25"].summary)));
  assert.match(lower(onlyTt["2026-09-25"].summary), /trung thu/);
  assert.ok(!/vu lan/.test(lower(onlyTt[vuDate].summary)));
});

test("uids are deterministic and unique within the list", async () => {
  for (const [y, o] of [[2024, {}], [2023, { lang: "vi" }], [2025, { vuLan: true, trungThu: true }], [2027, {}]]) {
    const a = await ram(y, o);
    const b = await ram(y, o);
    assert.deepEqual(a.map((e) => e.uid), b.map((e) => e.uid));
    assert.equal(new Set(a.map((e) => e.uid)).size, a.length, `unique uids for ${y}`);
  }
});

test("uids are the same regardless of language and flags (re-import stays stable)", async () => {
  const a = await ram(2025, { lang: "vi" });
  const b = await ram(2025, { lang: "en", vuLan: true, trungThu: true });
  assert.deepEqual(a.map((e) => e.uid), b.map((e) => e.uid));
});
