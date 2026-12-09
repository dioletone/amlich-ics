// Preset event lists in buildIcs shape ({ uid, date: 'YYYY-MM-DD', summary }). Pure: no DOM, no network.
import { jdFromDate, jdToDate, lunarToSolar, solarToLunar } from "./amlich.js";
import { strings } from "./i18n.js";

const pad = (n, w = 2) => String(n).padStart(w, "0");
const iso = ({ day, month, year }) => `${pad(year, 4)}-${pad(month)}-${pad(day)}`;

/**
 * Main Tết days of `lunarYear`: 23/12 (ông Công ông Táo) and giao thừa (last day of month 12,
 * 29 or 30) of the previous lunar year, then mùng 1-3 of month 1. UIDs depend only on the
 * lunar year and the day, so regenerating the same year re-imports without duplicates.
 */
export function tetEvents(lunarYear, lang = "vi") {
  if (!Number.isInteger(lunarYear)) throw new RangeError(`invalid lunar year: ${lunarYear}`);
  const t = strings[lang] ?? strings.vi;
  const mung1 = lunarToSolar(1, 1, lunarYear);
  const jd1 = jdFromDate(mung1.day, mung1.month, mung1.year);
  const days = [
    ["ong-tao", iso(lunarToSolar(23, 12, lunarYear - 1)), t.tetOngTao],
    ["giao-thua", iso(jdToDate(jd1 - 1)), t.tetGiaoThua],
    ["mung-1", iso(mung1), t.tetMung1],
    ["mung-2", iso(jdToDate(jd1 + 1)), t.tetMung2],
    ["mung-3", iso(jdToDate(jd1 + 2)), t.tetMung3],
  ];
  return days.map(([key, date, summary]) => ({ uid: `tet-${lunarYear}-${key}`, date, summary }));
}

/**
 * Every solar day of `solarYear` whose lunar day is 1 (mùng 1) or 15 (rằm), leap months included.
 * Optionally retitles rằm tháng 7 (Vu Lan) and rằm tháng 8 (Trung Thu). UIDs depend only on the
 * lunar date, not on language or flags, so re-importing never duplicates.
 */
export function ramEvents(solarYear, { vuLan = false, trungThu = false, lang = "vi" } = {}) {
  if (!Number.isInteger(solarYear)) throw new RangeError(`invalid solar year: ${solarYear}`);
  const t = strings[lang] ?? strings.vi;
  const out = [];
  const end = jdFromDate(31, 12, solarYear);
  for (let jd = jdFromDate(1, 1, solarYear); jd <= end; jd++) {
    const g = jdToDate(jd);
    const { day, month, year, leap } = solarToLunar(g.day, g.month, g.year);
    if (day !== 1 && day !== 15) continue;
    const m = leap ? t.ramLeap.replace("{n}", month) : String(month);
    let summary = (day === 1 ? t.ramMung1 : t.ramRam).replace("{m}", m);
    if (day === 15 && !leap && month === 7 && vuLan) summary = t.ramVuLan;
    if (day === 15 && !leap && month === 8 && trungThu) summary = t.ramTrungThu;
    out.push({ uid: `ram-${year}-${month}${leap ? "n" : ""}-${day}`, date: iso(g), summary });
  }
  return out;
}
