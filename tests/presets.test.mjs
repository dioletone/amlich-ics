import { test } from "node:test";
import assert from "node:assert/strict";
import { tetEvents } from "../presets.js";
import { solarToLunar } from "../amlich.js";
import { strings } from "../i18n.js";

const lunarOf = (iso) => {
  const [y, m, d] = iso.split("-").map(Number);
  return solarToLunar(d, m, y);
};

test("property: for every year 1900-2100 the events land on the right lunar days, consecutively", () => {
  for (let year = 1900; year <= 2100; year++) {
    const [ongTao, giaoThua, m1, m2, m3] = tetEvents(year, "vi");
    assert.deepEqual(lunarOf(ongTao.date), { day: 23, month: 12, year: year - 1, leap: false }, `${year} ông Táo`);
    const eve = lunarOf(giaoThua.date);
    assert.ok(eve.month === 12 && eve.year === year - 1 && (eve.day === 29 || eve.day === 30), `${year} giao thừa`);
    for (const [ev, day] of [[m1, 1], [m2, 2], [m3, 3]]) {
      assert.deepEqual(lunarOf(ev.date), { day, month: 1, year, leap: false }, `${year} mùng ${day}`);
    }
    const t = [giaoThua, m1, m2, m3].map((e) => Date.parse(e.date));
    for (let i = 1; i < t.length; i++) assert.equal(t[i] - t[i - 1], 86400000, `${year} consecutive days`);
  }
});

test("summaries come from the locale strings; unknown lang falls back to vi", () => {
  assert.equal(tetEvents(2024, "en")[1].summary, strings.en.tetGiaoThua);
  assert.deepEqual(tetEvents(2024, "fr"), tetEvents(2024, "vi"));
});

test("non-integer year is rejected", () => {
  assert.throws(() => tetEvents(2024.5, "vi"), RangeError);
});
