import { test } from "node:test";
import assert from "node:assert/strict";
import { buildIcs, escapeText, foldLine } from "../ics.js";

const unfold = (s) => s.replace(/\r\n[ \t]/g, "");

test("DTSTAMP can be injected for deterministic output", () => {
  const ev = [{ uid: "a", date: "2025-02-10", summary: "x" }];
  const now = new Date(Date.UTC(2026, 11, 9, 1, 2, 3));
  const a = buildIcs(ev, { now });
  assert.equal(a, buildIcs(ev, { now }));
  assert.match(a, /\r\nDTSTAMP:20261209T010203Z\r\n/);
});

test("description is escaped and omitted when absent", () => {
  const withDesc = buildIcs([{ uid: "a", date: "2025-02-10", summary: "x", description: "a,b" }]);
  assert.match(withDesc, /\r\nDESCRIPTION:a\\,b\r\n/);
  assert.doesNotMatch(buildIcs([{ uid: "a", date: "2025-02-10", summary: "x" }]), /DESCRIPTION/);
});

test("invalid dates throw", () => {
  for (const date of ["2025-02-30", "2025-2-1", "", "2025-13-01"]) {
    assert.throws(() => buildIcs([{ uid: "a", date, summary: "x" }]), RangeError, date);
  }
});

test("empty event list still yields a valid calendar envelope", () => {
  const out = buildIcs([]);
  assert.ok(out.startsWith("BEGIN:VCALENDAR\r\n") && out.endsWith("END:VCALENDAR\r\n"));
  assert.doesNotMatch(out, /VEVENT/);
});

// Property test (seeded, no dependency): folding round-trips and respects the octet limit.
test("property: foldLine round-trips and keeps every physical line ≤75 octets", () => {
  const alphabet = ["a", "Z", " ", ",", "ễ", "ư", "—", "🌕", "🏮", "\\", ";"];
  let seed = 42;
  const rand = (n) => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) % n);
  for (let i = 0; i < 500; i++) {
    let s = "SUMMARY:";
    const len = rand(200);
    for (let j = 0; j < len; j++) s += alphabet[rand(alphabet.length)];
    const folded = foldLine(s);
    assert.equal(unfold(folded), s);
    for (const line of folded.split("\r\n")) {
      assert.ok(Buffer.byteLength(line, "utf8") <= 75);
      assert.ok(line.isWellFormed());
    }
  }
});

test("property: escapeText output has no raw newline and every ; , is escaped", () => {
  const samples = ["", "a;b", "\\;", "x\r\ny\rz\n", ",,;;\\\\"];
  for (const s of samples) {
    const e = escapeText(s);
    assert.doesNotMatch(e, /[\r\n]/);
    assert.doesNotMatch(e.replace(/\\\\/g, ""), /(^|[^\\])[;,]/);
  }
});
