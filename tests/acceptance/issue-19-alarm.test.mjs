// Acceptance tests for issue #19 — optional VALARM reminder (F-09).
// Public interface: buildIcs(events, { now, alarm: { daysBefore } }) from ics.js.
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildIcs } from "../../ics.js";

const NOW = new Date(Date.UTC(2026, 0, 2, 3, 4, 5));
const EVENTS = [
  { uid: "a", date: "2026-02-17", summary: "Giỗ ông, nội" },
  { uid: "b", date: "2026-03-03", summary: "Rằm tháng Giêng", description: "Cúng rằm" },
];

const unfold = (out) => out.replace(/\r\n[ \t]/g, "");
const lines = (out) => unfold(out).split("\r\n");
const vevents = (out) => unfold(out).split("BEGIN:VEVENT\r\n").slice(1).map((b) => b.split("END:VEVENT")[0] + "END:VEVENT");

function alarmBlocks(vevent) {
  const ls = vevent.split("\r\n");
  const out = [];
  let cur = null;
  for (const l of ls) {
    if (l === "BEGIN:VALARM") cur = [];
    else if (l === "END:VALARM") { out.push(cur); cur = null; }
    else if (cur) cur.push(l);
  }
  return out;
}

function checkAlarm(days, events = EVENTS) {
  const out = buildIcs(events, { now: NOW, alarm: { daysBefore: days } });
  const evs = vevents(out);
  assert.equal(evs.length, events.length);
  evs.forEach((ev, i) => {
    const blocks = alarmBlocks(ev);
    assert.equal(blocks.length, 1, "exactly one VALARM per VEVENT");
    assert.ok(blocks[0].includes("ACTION:DISPLAY"));
    assert.ok(blocks[0].includes(`TRIGGER:-P${days}D`));
    const summary = ev.split("\r\n").find((l) => l.startsWith("SUMMARY:")).slice(8);
    assert.ok(blocks[0].includes(`DESCRIPTION:${summary}`), "alarm DESCRIPTION equals event summary");
    const ls = ev.split("\r\n");
    assert.ok(ls.indexOf("END:VALARM") < ls.indexOf("END:VEVENT"), "VALARM before END:VEVENT");
    assert.equal(ls[ls.length - 1], "END:VEVENT");
  });
  assert.equal(lines(out).filter((l) => l === "BEGIN:VALARM").length, events.length);
}

test("daysBefore 1 gives TRIGGER:-P1D in every VEVENT", () => checkAlarm(1));
test("daysBefore 3 gives TRIGGER:-P3D", () => checkAlarm(3));
test("daysBefore 30 (upper bound) and 7 (unmentioned) work", () => {
  checkAlarm(30);
  checkAlarm(7, [{ uid: "z", date: "2027-01-01", summary: "Tết; Nguyên, Đán" }]);
});

test("no alarm option is byte-identical to today's output", () => {
  const expected = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//amlich-ics//Am lich ICS//VI", "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT", "UID:x@amlich-ics", "DTSTAMP:20260102T030405Z",
    "DTSTART;VALUE=DATE:20260217", "DTEND;VALUE=DATE:20260218", "SUMMARY:Gio",
    "TRANSP:TRANSPARENT", "END:VEVENT", "END:VCALENDAR",
  ].join("\r\n") + "\r\n";
  const ev = [{ uid: "x", date: "2026-02-17", summary: "Gio" }];
  assert.equal(buildIcs(ev, { now: NOW }), expected);
  assert.equal(buildIcs(ev, { now: NOW, alarm: null }), expected);
  assert.equal(buildIcs(ev, { now: NOW, alarm: undefined }), expected);
  assert.ok(!buildIcs(EVENTS, { now: NOW }).includes("VALARM"));
});

test("invalid daysBefore throws RangeError", () => {
  for (const bad of [0, -1, 31, 1.5, NaN, Infinity, "1", null, undefined]) {
    assert.throws(
      () => buildIcs(EVENTS, { now: NOW, alarm: { daysBefore: bad } }),
      RangeError,
      `daysBefore ${String(bad)}`,
    );
  }
});
