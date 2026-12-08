// Acceptance tests for issue #8 — encode/decode the event list in the URL fragment (F-08, partial).
// Public interface under test: share.js (ES module at the site root) exporting
//   encodeList(list) -> string   and   decodeList(string) -> list
// where list is { gio: [{ name, day, month, leap }], presets: [string] }.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

const SHARE_URL = new URL("../../share.js", import.meta.url);

async function loadShare() {
  assert.ok(existsSync(fileURLToPath(SHARE_URL)), "share.js must exist at the site root");
  const mod = await import(SHARE_URL.href);
  assert.equal(typeof mod.encodeList, "function", "share.js must export encodeList");
  assert.equal(typeof mod.decodeList, "function", "share.js must export decodeList");
  return mod;
}

const EMPTY = { gio: [], presets: [] };

// RFC 3986 fragment = *( pchar / "/" / "?" ), pchar = unreserved / pct-encoded / sub-delims / ":" / "@"
const FRAGMENT_SAFE = /^(?:[A-Za-z0-9\-._~!$&'()*+,;=:@/?]|%[0-9A-Fa-f]{2})*$/;

function assertFragmentSafe(s) {
  assert.equal(typeof s, "string", "encodeList must return a string");
  assert.ok(!s.includes("#"), `encoded string must not contain '#': ${s}`);
  assert.ok(!/\s/.test(s), `encoded string must not contain whitespace: ${s}`);
  assert.match(s, FRAGMENT_SAFE, "encoded string must only use URL-fragment-safe characters");
  // A browser must not need to re-encode it: the fragment reads back unchanged.
  assert.equal(new URL("https://example.test/amlich-ics/#" + s).hash, "#" + s);
}

// ------------------------------------------------------------------ round trip
test("round trip: Vietnamese names with '&', '#' and spaces deep-equal the original", async () => {
  const { encodeList, decodeList } = await loadShare();
  const list = {
    gio: [
      { name: "Giỗ ông nội", day: 15, month: 3, leap: false },
      { name: "&", day: 1, month: 1, leap: false },
      { name: "#", day: 30, month: 12, leap: false },
      { name: "Bà ngoại & cụ # 2", day: 10, month: 4, leap: true },
    ],
    presets: ["tet", "ram"],
  };
  assert.deepEqual(decodeList(encodeList(list)), list);
});

test("round trip: unusual characters not named in the issue survive (%, +, /, ?, =, quotes, emoji)", async () => {
  const { encodeList, decodeList } = await loadShare();
  const list = {
    gio: [
      { name: '100% + "cụ" / ?x=1;y', day: 29, month: 7, leap: false },
      { name: "Mẹ 🙏 ở Huế", day: 2, month: 11, leap: true },
      { name: "", day: 5, month: 6, leap: false },
    ],
    presets: ["vu-lan", "trung thu & #2"],
  };
  assert.deepEqual(decodeList(encodeList(list)), list);
});

test("round trip: an empty list and a long list both survive", async () => {
  const { encodeList, decodeList } = await loadShare();
  assert.deepEqual(decodeList(encodeList(EMPTY)), EMPTY);
  const long = {
    gio: Array.from({ length: 60 }, (_, i) => ({
      name: `Giỗ người thứ ${i + 1}`,
      day: (i % 30) + 1,
      month: (i % 12) + 1,
      leap: i % 7 === 0,
    })),
    presets: [],
  };
  assert.deepEqual(decodeList(encodeList(long)), long);
});

// ------------------------------------------------------------------ encoded form
test("encoded string is fragment-safe and starts with a version prefix (issue's names)", async () => {
  const { encodeList } = await loadShare();
  const s = encodeList({
    gio: [
      { name: "Giỗ ông nội", day: 15, month: 3, leap: false },
      { name: "& # spaces here", day: 1, month: 1, leap: false },
    ],
    presets: ["tet"],
  });
  assertFragmentSafe(s);
  assert.match(s, /^v[0-9]+\./, "encoded string must start with a version prefix like 'v1.'");
});

test("encoded string is fragment-safe for inputs not named in the issue (tabs, newlines, %, emoji, empty)", async () => {
  const { encodeList } = await loadShare();
  for (const list of [
    EMPTY,
    { gio: [{ name: "a\tb\nc %20 %zz 🙏 <>\"`{}|\\^[]", day: 30, month: 12, leap: true }], presets: ["x y#z"] },
  ]) {
    const s = encodeList(list);
    assertFragmentSafe(s);
    assert.match(s, /^v[0-9]+\./);
  }
});

// ------------------------------------------------------------------ bad input
test("malformed input returns an empty list instead of throwing", async () => {
  const { decodeList } = await loadShare();
  for (const bad of ["", "garbage", "v1.", "v1.!!!!", "v1.%E0%A4%A", "#v1.abc", "v1", ".", "v1.\u0000￿"]) {
    let out;
    assert.doesNotThrow(() => { out = decodeList(bad); }, `decodeList(${JSON.stringify(bad)}) threw`);
    assert.deepEqual(out, EMPTY, `decodeList(${JSON.stringify(bad)})`);
  }
});

test("non-string input returns an empty list instead of throwing", async () => {
  const { decodeList } = await loadShare();
  for (const bad of [undefined, null, 42, {}, []]) {
    let out;
    assert.doesNotThrow(() => { out = decodeList(bad); });
    assert.deepEqual(out, EMPTY);
  }
});

test("truncated encodings return an empty list instead of throwing", async () => {
  const { encodeList, decodeList } = await loadShare();
  const list = {
    gio: [
      { name: "Giỗ ông nội", day: 15, month: 3, leap: false },
      { name: "Giỗ bà nội", day: 8, month: 9, leap: false },
      { name: "Giỗ cụ cố", day: 20, month: 2, leap: true },
    ],
    presets: ["tet", "ram"],
  };
  const s = encodeList(list);
  for (const cut of [Math.floor(s.length / 2), s.length - 3]) {
    let out;
    assert.doesNotThrow(() => { out = decodeList(s.slice(0, cut)); });
    assert.deepEqual(out, EMPTY, `truncated to ${cut} of ${s.length} chars`);
  }
});

test("an unknown version prefix returns an empty list", async () => {
  const { encodeList, decodeList } = await loadShare();
  const s = encodeList({ gio: [{ name: "Giỗ ông nội", day: 15, month: 3, leap: false }], presets: ["tet"] });
  const dot = s.indexOf(".");
  assert.ok(dot > 0, "encoded string must have a version prefix ending in '.'");
  const body = s.slice(dot + 1);
  for (const version of ["v999", "v0", "x1"]) {
    let out;
    assert.doesNotThrow(() => { out = decodeList(`${version}.${body}`); });
    assert.deepEqual(out, EMPTY, `version ${version}`);
  }
});

// ------------------------------------------------------------------ out-of-range entries
test("entries with day 0 or 31, month 13 or a non-string name are dropped; valid ones kept", async () => {
  const { encodeList, decodeList } = await loadShare();
  const good1 = { name: "Giỗ ông nội", day: 15, month: 3, leap: false };
  const good2 = { name: "Giỗ bà nội", day: 30, month: 12, leap: true };
  const list = {
    gio: [
      { name: "Day zero", day: 0, month: 5, leap: false },
      good1,
      { name: "Day 31", day: 31, month: 5, leap: false },
      { name: "Month 13", day: 10, month: 13, leap: false },
      { name: 12345, day: 10, month: 5, leap: false },
      good2,
    ],
    presets: ["tet"],
  };
  assert.deepEqual(decodeList(encodeList(list)), { gio: [good1, good2], presets: ["tet"] });
});

test("other out-of-range values not named in the issue are dropped too (negative day, month 0, null name)", async () => {
  const { encodeList, decodeList } = await loadShare();
  const good = { name: "Giỗ mẹ", day: 1, month: 1, leap: false };
  const list = {
    gio: [
      { name: "Negative", day: -1, month: 4, leap: false },
      { name: "Month zero", day: 4, month: 0, leap: false },
      { name: null, day: 4, month: 4, leap: false },
      { name: "Huge", day: 1000, month: 1000, leap: false },
      good,
    ],
    presets: [],
  };
  assert.deepEqual(decodeList(encodeList(list)), { gio: [good], presets: [] });
});
