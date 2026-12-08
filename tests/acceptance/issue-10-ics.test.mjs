// Acceptance tests for issue #10 — RFC 5545 all-day event serializer (F-02, partial).
// Public interface under test: ics.js (ES module at the site root) exporting
//   buildIcs(events) -> string
// where each event is { uid, date: 'YYYY-MM-DD', summary, description? }.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

const ICS_URL = new URL("../../ics.js", import.meta.url);

async function loadBuildIcs() {
  assert.ok(existsSync(fileURLToPath(ICS_URL)), "ics.js must exist at the site root");
  const mod = await import(ICS_URL.href);
  assert.equal(typeof mod.buildIcs, "function", "ics.js must export buildIcs");
  return mod.buildIcs;
}

async function build(events) {
  const buildIcs = await loadBuildIcs();
  const out = buildIcs(events);
  assert.equal(typeof out, "string", "buildIcs must return a string");
  return out;
}

// Physical lines (as written), without the trailing CRLF terminator.
function physicalLines(out) {
  assert.ok(out.endsWith("\r\n"), "output must end with CRLF");
  return out.slice(0, -2).split("\r\n");
}

// Content lines after RFC 5545 unfolding (CRLF followed by one space/tab is removed).
function contentLines(out) {
  return out.replace(/\r\n[ \t]/g, "").slice(0, -2).split("\r\n");
}

function valuesOf(out, name) {
  return contentLines(out)
    .filter((l) => l.startsWith(name + ":") || l.startsWith(name + ";"))
    .map((l) => l.slice(l.indexOf(":") + 1));
}

function propertyLine(out, prefix) {
  return contentLines(out).filter((l) => l.startsWith(prefix));
}

// RFC 5545 TEXT escaping as described in the issue.
const escapeText = (s) =>
  s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

// ------------------------------------------------------------------ structure of one event
test("one event: VCALENDAR envelope with VERSION, PRODID and one complete VEVENT", async () => {
  const out = await build([{ uid: "gio-ong-noi-1", date: "2025-02-10", summary: "Giỗ ông nội" }]);
  assert.ok(out.startsWith("BEGIN:VCALENDAR\r\n"), "must start with BEGIN:VCALENDAR");
  assert.ok(out.endsWith("END:VCALENDAR\r\n"), "must end with END:VCALENDAR");
  const lines = contentLines(out);
  assert.ok(lines.includes("VERSION:2.0"), "must contain VERSION:2.0");
  const prodid = valuesOf(out, "PRODID");
  assert.equal(prodid.length, 1, "must contain exactly one PRODID");
  assert.ok(prodid[0].trim().length > 0, "PRODID must have a value");

  assert.equal(lines.filter((l) => l === "BEGIN:VEVENT").length, 1, "exactly one BEGIN:VEVENT");
  assert.equal(lines.filter((l) => l === "END:VEVENT").length, 1, "exactly one END:VEVENT");
  const b = lines.indexOf("BEGIN:VEVENT");
  const e = lines.indexOf("END:VEVENT");
  assert.ok(b > 0 && e > b && e < lines.length - 1, "VEVENT must be nested inside VCALENDAR");
  const ev = lines.slice(b + 1, e);

  const uid = ev.filter((l) => l.startsWith("UID:"));
  assert.equal(uid.length, 1, "VEVENT must have one UID");
  assert.ok(uid[0].includes("gio-ong-noi-1"), "UID must be derived from the event uid");
  const dtstamp = ev.filter((l) => l.startsWith("DTSTAMP"));
  assert.equal(dtstamp.length, 1, "VEVENT must have one DTSTAMP");
  assert.match(dtstamp[0], /^DTSTAMP:\d{8}T\d{6}Z$/, "DTSTAMP must be a UTC date-time");
  assert.ok(ev.includes("DTSTART;VALUE=DATE:20250210"), "DTSTART must be the all-day date");
  assert.ok(ev.includes("DTEND;VALUE=DATE:20250211"), "DTEND must be the next day");
  assert.ok(ev.includes("SUMMARY:Giỗ ông nội"), "VEVENT must carry the SUMMARY");
});

test("one event with a description: still exactly one VEVENT with the given date", async () => {
  const out = await build([
    { uid: "ram-thang-gieng", date: "2026-03-03", summary: "Rằm tháng Giêng", description: "Đi chùa" },
  ]);
  const lines = contentLines(out);
  assert.equal(lines[0], "BEGIN:VCALENDAR");
  assert.equal(lines[lines.length - 1], "END:VCALENDAR");
  assert.equal(lines.filter((l) => l === "BEGIN:VEVENT").length, 1);
  assert.deepEqual(propertyLine(out, "DTSTART"), ["DTSTART;VALUE=DATE:20260303"]);
  assert.deepEqual(propertyLine(out, "DTEND"), ["DTEND;VALUE=DATE:20260304"]);
});

test("several events produce one VEVENT each, each with its own UID and dates", async () => {
  const out = await build([
    { uid: "a-1", date: "2027-01-05", summary: "A" },
    { uid: "b-2", date: "2027-06-30", summary: "B" },
    { uid: "c-3", date: "2027-11-11", summary: "C" },
  ]);
  const lines = contentLines(out);
  assert.equal(lines.filter((l) => l === "BEGIN:VEVENT").length, 3);
  assert.equal(lines.filter((l) => l === "END:VEVENT").length, 3);
  const uids = valuesOf(out, "UID");
  assert.equal(uids.length, 3);
  assert.equal(new Set(uids).size, 3, "UIDs must be distinct for distinct events");
  assert.deepEqual(propertyLine(out, "DTSTART"), [
    "DTSTART;VALUE=DATE:20270105",
    "DTSTART;VALUE=DATE:20270630",
    "DTSTART;VALUE=DATE:20271111",
  ]);
  assert.deepEqual(propertyLine(out, "DTEND"), [
    "DTEND;VALUE=DATE:20270106",
    "DTEND;VALUE=DATE:20270701",
    "DTEND;VALUE=DATE:20271112",
  ]);
  assert.equal(contentLines(out).filter((l) => l === "VERSION:2.0").length, 1, "one VCALENDAR only");
});

// ------------------------------------------------------------------ CRLF line endings
function assertCrlfOnly(out) {
  assert.ok(out.endsWith("\r\n"), "last line must end with CRLF");
  assert.ok(!/(^|[^\r])\n/.test(out), "no bare LF allowed");
  assert.ok(!/\r(?!\n)/.test(out), "no bare CR allowed");
}

test("every line ends with CRLF for a simple event", async () => {
  assertCrlfOnly(await build([{ uid: "x", date: "2025-02-10", summary: "Tết" }]));
});

test("every line ends with CRLF even when summaries contain newlines and there are many events", async () => {
  const out = await build([
    { uid: "n1", date: "2028-04-01", summary: "line one\nline two", description: "d1\nd2" },
    { uid: "n2", date: "2028-04-02", summary: "x".repeat(200) },
  ]);
  assertCrlfOnly(out);
});

// ------------------------------------------------------------------ TEXT escaping
test("comma, semicolon, backslash and newline in a summary are escaped", async () => {
  const out = await build([{ uid: "esc", date: "2025-02-10", summary: "a,b;c\\d\ne" }]);
  assert.deepEqual(valuesOf(out, "SUMMARY"), ["a\\,b\\;c\\\\d\\ne"]);
});

test("escaping handles repeated and adjacent special characters in Vietnamese text", async () => {
  const summary = "Giỗ bà; cụ ông, cụ bà\\\\ ;;,,\nNhớ mang hoa\n";
  const out = await build([{ uid: "esc2", date: "2029-09-09", summary }]);
  assert.deepEqual(valuesOf(out, "SUMMARY"), [escapeText(summary)]);
  assert.equal(
    valuesOf(out, "SUMMARY")[0],
    "Giỗ bà\\; cụ ông\\, cụ bà\\\\\\\\ \\;\\;\\,\\,\\nNhớ mang hoa\\n",
  );
});

test("a summary without special characters is not altered", async () => {
  const out = await build([{ uid: "plain", date: "2025-02-10", summary: "Ngày giỗ tổ Hùng Vương" }]);
  assert.deepEqual(valuesOf(out, "SUMMARY"), ["Ngày giỗ tổ Hùng Vương"]);
});

// ------------------------------------------------------------------ line folding at 75 octets
function assertFoldedCorrectly(out) {
  for (const line of physicalLines(out)) {
    assert.ok(line.isWellFormed(), `line must not contain a split character: ${JSON.stringify(line)}`);
    const octets = Buffer.byteLength(line, "utf8");
    assert.ok(octets <= 75, `physical line exceeds 75 octets (${octets}): ${JSON.stringify(line)}`);
  }
}

test("a long Vietnamese summary is folded with CRLF + space, ≤75 octets per line, content intact", async () => {
  const summary =
    "Giỗ cụ ông Nguyễn Văn Thường và cụ bà Trần Thị Hường — tưởng nhớ tổ tiên dòng họ Nguyễn ở làng Đông Ngạc";
  const out = await build([{ uid: "fold", date: "2025-02-10", summary }]);
  assertFoldedCorrectly(out);
  assert.ok(
    physicalLines(out).some((l) => l.startsWith(" ")),
    "a continuation line starting with one space is expected",
  );
  assert.deepEqual(valuesOf(out, "SUMMARY"), [summary], "unfolding must restore the exact summary");
});

test("folding counts octets, not characters: 60 three-byte characters must fold", async () => {
  const summary = "ễ".repeat(60); // 60 chars, 180 octets — "SUMMARY:" + this is < 75 chars
  const out = await build([{ uid: "octets", date: "2025-02-10", summary }]);
  assertFoldedCorrectly(out);
  assert.ok(physicalLines(out).filter((l) => l.startsWith(" ")).length >= 2, "must fold at least twice");
  assert.deepEqual(valuesOf(out, "SUMMARY"), [summary]);
});

test("folding never splits 4-byte characters (emoji) or mixed-width text", async () => {
  for (let pad = 0; pad < 4; pad++) {
    const summary = "a".repeat(pad) + "🌕🏮ễ".repeat(25);
    const out = await build([{ uid: "emoji" + pad, date: "2025-02-10", summary }]);
    assertFoldedCorrectly(out);
    assert.deepEqual(valuesOf(out, "SUMMARY"), [summary]);
  }
});

test("short lines are not folded", async () => {
  const out = await build([{ uid: "short", date: "2025-02-10", summary: "Rằm" }]);
  assert.ok(!physicalLines(out).some((l) => l.startsWith(" ")), "no continuation lines expected");
});

// ------------------------------------------------------------------ DTEND rolls over
test("event on 2024-12-31 ends on 20250101", async () => {
  const out = await build([{ uid: "nye", date: "2024-12-31", summary: "Giao thừa" }]);
  assert.deepEqual(propertyLine(out, "DTSTART"), ["DTSTART;VALUE=DATE:20241231"]);
  assert.deepEqual(propertyLine(out, "DTEND"), ["DTEND;VALUE=DATE:20250101"]);
});

test("DTEND rolls over month ends and respects leap years", async () => {
  const cases = [
    ["2024-02-28", "20240229"],
    ["2024-02-29", "20240301"],
    ["2023-02-28", "20230301"],
    ["2100-02-28", "21000301"],
    ["2030-04-30", "20300501"],
    ["2025-03-30", "20250331"], // EU DST change day
    ["2025-11-02", "20251103"], // US DST change day
  ];
  for (const [date, end] of cases) {
    const out = await build([{ uid: "d" + date, date, summary: "x" }]);
    assert.deepEqual(propertyLine(out, "DTEND"), ["DTEND;VALUE=DATE:" + end], `for ${date}`);
  }
});

// ------------------------------------------------------------------ stable UIDs
test("calling twice with the same input yields identical UIDs", async () => {
  const events = [{ uid: "gio-ong-noi-1", date: "2025-02-10", summary: "Giỗ ông nội" }];
  const a = valuesOf(await build(events), "UID");
  const b = valuesOf(await build(events), "UID");
  assert.equal(a.length, 1);
  assert.deepEqual(a, b);
});

test("UIDs are stable across calls for several events and differ between events", async () => {
  const events = [
    { uid: "tet-2031", date: "2031-01-23", summary: "Tết Nguyên Đán" },
    { uid: "ram-7-2031", date: "2031-09-01", summary: "Rằm tháng Bảy", description: "Xá tội vong nhân" },
  ];
  const a = valuesOf(await build(events), "UID");
  const b = valuesOf(await build(structuredClone(events)), "UID");
  assert.equal(a.length, 2);
  assert.deepEqual(a, b);
  assert.notEqual(a[0], a[1]);
  assert.ok(a[0].includes("tet-2031") && a[1].includes("ram-7-2031"));
});
