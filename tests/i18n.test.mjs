import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { strings, pickLang } from "../i18n.js";

test("vi and en define every data-i18n key in index.html with non-empty values", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const keys = [...html.matchAll(/data-i18n="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(keys.length > 0);
  assert.deepEqual(Object.keys(strings.vi).sort(), Object.keys(strings.en).sort());
  for (const lang of ["vi", "en"]) for (const k of keys) assert.ok(strings[lang][k]?.trim(), `${lang}.${k}`);
});

test("pickLang: stored choice wins, else browser language, else English", () => {
  assert.equal(pickLang(null, "vi-VN"), "vi");
  assert.equal(pickLang(null, "vi"), "vi");
  assert.equal(pickLang(null, "en-GB"), "en");
  assert.equal(pickLang(null, undefined), "en");
  assert.equal(pickLang(null, "vietnamese"), "en");
  assert.equal(pickLang("en", "vi-VN"), "en");
  assert.equal(pickLang("vi", "en-US"), "vi");
  assert.equal(pickLang("fr", "vi-VN"), "vi");
});
