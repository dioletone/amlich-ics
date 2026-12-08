// Preset event lists in buildIcs shape ({ uid, date: 'YYYY-MM-DD', summary }). Pure: no DOM, no network.
import { jdFromDate, jdToDate, lunarToSolar } from "./amlich.js";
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
