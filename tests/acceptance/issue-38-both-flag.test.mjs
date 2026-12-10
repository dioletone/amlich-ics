// Acceptance tests for issue #38 — a per-giỗ `both: true` flag survives the share link and reaches the .ics (F-04).
// Public interface: share.js encodeList/decodeList, calendar.js listEvents, ics.js buildIcs.
// Preserved behaviour is asserted next to the new behaviour.
import { test } from "node:test";
import assert from "node:assert/strict";
import { encodeList, decodeList } from "../../share.js";
import { listEvents } from "../../calendar.js";
import { buildIcs } from "../../ics.js";

const A = { name: "A", day: 10, month: 6, leap: true };
const A_BOTH = { ...A, both: true };
const listOf = (...gio) => ({ gio, presets: [] });
const roundTrip = (list) => decodeList(encodeList(list));
const opts = { from: "2025-01-01", years: 1 };
const dates = (evs) => evs.map((e) => e.date).sort();
const assertNotBoth = (g, want) => {
  assert.ok(g.both === undefined || g.both === false, `unexpected both: ${g.both}`);
  const { both, ...rest } = g;
  assert.deepEqual(rest, want);
};

// Solar dates in 2025 (leap month 6): 10/6 and 10/6 leap.
const A_REGULAR_EVENT = { uid: "gio-10-6n-2025-41", date: "2025-07-04", summary: "Giỗ A" };
const A_LEAP_DATE = "2025-08-03";

// ------------------------------------------------- encodeList -> decodeList

test("both:true comes back from the share link", () => {
  const link = encodeList(listOf(A_BOTH));
  assert.ok(link.startsWith("v1."), "the v1 prefix is unchanged");
  assert.deepEqual(decodeList(link), listOf(A_BOTH));
});

test("both:true stays on its own entry among entries without it (other names, dates, presets)", () => {
  const plain = { name: "Bà ngoại & cụ #2", day: 15, month: 3, leap: false };
  const flagged = { name: "Ông nội 🙏", day: 30, month: 2, leap: true, both: true };
  const off = { name: "Mẹ", day: 1, month: 12, leap: true, both: false };
  const out = roundTrip({ gio: [plain, flagged, off], presets: ["tet", "ram"] });
  assert.deepEqual(out.presets, ["tet", "ram"]);
  assert.equal(out.gio.length, 3);
  assert.deepEqual(out.gio[1], flagged);
  assertNotBoth(out.gio[0], plain);
  assertNotBoth(out.gio[2], { name: "Mẹ", day: 1, month: 12, leap: true });
});

test("a link made before this feature still decodes, and re-sharing it with the flag keeps the flag", () => {
  // encodeList output of today's code: no `both` anywhere.
  const oldLink =
    "v1.eyJnaW8iOlt7Im5hbWUiOiLDlG5nIG7hu5lpIiwiZGF5IjoxMCwibW9udGgiOjYsImxlYXAiOnRydWV9LHsibmFtZSI6IkLDoCIsImRheSI6MTUsIm1vbnRoIjozLCJsZWFwIjpmYWxzZX1dLCJwcmVzZXRzIjpbInRldCJdfQ";
  const old = decodeList(oldLink);
  assert.deepEqual(old.presets, ["tet"]);
  assert.equal(old.gio.length, 2);
  assertNotBoth(old.gio[0], { name: "Ông nội", day: 10, month: 6, leap: true });
  assertNotBoth(old.gio[1], { name: "Bà", day: 15, month: 3, leap: false });

  const edited = { ...old, gio: [{ ...old.gio[0], both: true }, old.gio[1]] };
  const again = roundTrip(edited);
  assert.equal(again.gio[0].both, true);
  assertNotBoth(again.gio[1], { name: "Bà", day: 15, month: 3, leap: false });
});

// ------------------------------------------------- listEvents with both

test("decoded both entry: listEvents 2025 has the regular and leap-month 6 dates with distinct UIDs", () => {
  const evs = listEvents(roundTrip(listOf(A_BOTH)), opts);
  assert.deepEqual(dates(evs), [A_REGULAR_EVENT.date, A_LEAP_DATE]);
  assert.equal(new Set(evs.map((e) => e.uid)).size, 2);
  for (const e of evs) assert.equal(e.summary, "Giỗ A");

  const ics = buildIcs(evs, { now: new Date("2025-01-01T00:00:00Z") });
  assert.equal(ics.match(/^BEGIN:VEVENT\r$/gm).length, 2);
  assert.ok(ics.includes("DTSTART;VALUE=DATE:20250704\r\n"));
  assert.ok(ics.includes("DTSTART;VALUE=DATE:20250803\r\n"));
  assert.equal(new Set(ics.match(/^UID:.*$/gm)).size, 2);
});

test("other leap month (2023 leap 2, day 10) with presets: both giỗ dates appear, preset events unchanged", () => {
  const gio = { name: "Bà", day: 10, month: 2, leap: true, both: true };
  const o = { from: "2023-01-01", years: 1 };
  const evs = listEvents(roundTrip({ gio: [gio], presets: ["tet"] }), o);
  const mine = evs.filter((e) => e.summary === "Giỗ Bà");
  assert.deepEqual(dates(mine), ["2023-03-01", "2023-03-31"]);
  assert.equal(new Set(evs.map((e) => e.uid)).size, evs.length);
  assert.deepEqual(
    evs.filter((e) => e.summary !== "Giỗ Bà"),
    listEvents({ gio: [], presets: ["tet"] }, o),
  );
});

test("both is per entry: only the flagged giỗ gets the extra leap-month date", () => {
  const other = { name: "B", day: 12, month: 6, leap: true };
  const evs = listEvents(listOf(A_BOTH, other), opts);
  assert.equal(evs.filter((e) => e.summary === "Giỗ A").length, 2);
  assert.deepEqual(
    evs.filter((e) => e.summary === "Giỗ B"),
    listEvents(listOf(other), opts),
  );
});

// ------------------------------------------------- without both: today's output

test("without both the output is today's, and with both only adds the leap-month event", () => {
  assert.deepEqual(listEvents(roundTrip(listOf(A)), opts), [A_REGULAR_EVENT]);
  assert.deepEqual(listEvents(listOf({ ...A, both: false }), opts), [A_REGULAR_EVENT]);

  const evs = listEvents(listOf(A_BOTH), opts);
  assert.equal(evs.length, 2);
  assert.deepEqual(evs.find((e) => e.date === A_REGULAR_EVENT.date), A_REGULAR_EVENT);
});

test("multi-year span (2024-2026, day 20): no-both and both:false keep one date per year", () => {
  const g = { name: "Cụ", day: 20, month: 6, leap: true };
  const o = { from: "2024-01-01", years: 3 };
  const plain = listEvents(roundTrip(listOf(g)), o);
  assert.equal(plain.length, 3);
  assert.deepEqual(
    plain.map((e) => e.uid.slice(0, "gio-20-6n-2024".length)),
    ["gio-20-6n-2024", "gio-20-6n-2025", "gio-20-6n-2026"],
  );
  assert.deepEqual(listEvents(roundTrip(listOf({ ...g, both: false })), o), plain);

  // Only 2025 has a leap month 6, so `both` adds exactly one event and changes none.
  const both = listEvents(roundTrip(listOf({ ...g, both: true })), o);
  assert.equal(both.length, 4);
  const plainUids = new Set(plain.map((e) => e.uid));
  assert.deepEqual(both.filter((e) => plainUids.has(e.uid)), plain);
  assert.ok(both.find((e) => !plainUids.has(e.uid)).date.startsWith("2025-"));
});
