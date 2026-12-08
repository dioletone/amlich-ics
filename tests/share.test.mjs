// Unit tests for share.js beyond the locked acceptance tests: a seeded randomized round-trip
// (property-style, no dependencies) and edge cases of the validator.
import { test } from "node:test";
import assert from "node:assert/strict";
import { encodeList, decodeList } from "../share.js";

const FRAGMENT_SAFE = /^v1\.[A-Za-z0-9_-]*$/;

// Small deterministic PRNG (mulberry32) so failures are reproducible.
function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ALPHABET = [..."aăâbcdđeêghiklmnoôơpqrstuưvxyỗộ &#%+/?=\"'\t\n<>🙏😀"];
function randString(r, max = 20) {
  const n = Math.floor(r() * max);
  let s = "";
  for (let i = 0; i < n; i++) s += ALPHABET[Math.floor(r() * ALPHABET.length)];
  return s;
}

test("property: any valid list round-trips and encodes to fragment-safe text", () => {
  const r = rng(20261209);
  for (let run = 0; run < 300; run++) {
    const list = {
      gio: Array.from({ length: Math.floor(r() * 8) }, () => ({
        name: randString(r),
        day: 1 + Math.floor(r() * 30),
        month: 1 + Math.floor(r() * 12),
        leap: r() < 0.5,
      })),
      presets: Array.from({ length: Math.floor(r() * 4) }, () => randString(r, 10)),
    };
    const s = encodeList(list);
    assert.match(s, FRAGMENT_SAFE);
    assert.deepEqual(decodeList(s), list);
  }
});

test("non-integer day, non-boolean leap, non-object entries and non-string presets are dropped", () => {
  const good = { name: "ok", day: 2, month: 2, leap: false };
  const s = encodeList({
    gio: [{ name: "x", day: 1.5, month: 2, leap: false }, { name: "y", day: 2, month: 2, leap: "no" }, null, good],
    presets: ["tet", 7, null],
  });
  assert.deepEqual(decodeList(s), { gio: [good], presets: ["tet"] });
});

test("extra keys on entries are not carried through", () => {
  const s = encodeList({ gio: [{ name: "a", day: 1, month: 1, leap: true, extra: 1 }], presets: [] });
  assert.deepEqual(decodeList(s), { gio: [{ name: "a", day: 1, month: 1, leap: true }], presets: [] });
});

test("valid base64 of a non-list payload returns an empty list", () => {
  for (const json of ["null", "[]", '{"gio":1,"presets":[]}', '{"gio":[]}', '"str"']) {
    const body = Buffer.from(json).toString("base64url");
    assert.deepEqual(decodeList("v1." + body), { gio: [], presets: [] });
  }
});

test("encodeList tolerates a missing or partial list", () => {
  assert.deepEqual(decodeList(encodeList(undefined)), { gio: [], presets: [] });
  assert.deepEqual(decodeList(encodeList({ presets: ["tet"] })), { gio: [], presets: ["tet"] });
});
