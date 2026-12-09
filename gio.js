// Expand a giỗ (lunar death anniversary) into yearly all-day events in buildIcs shape. Pure: no DOM, no network.
import { lunarToSolar } from "./amlich.js";

const pad = (n, w = 2) => String(n).padStart(w, "0");
const iso = ({ day, month, year }) => `${pad(year, 4)}-${pad(month)}-${pad(day)}`;

/**
 * One event per lunar year, dates >= `from`. A leap-month record is observed in the regular
 * month of that number (leapPolicy "both" adds the leap month too); day 30 in a 29-day month falls back to day 29. UIDs depend only on
 * the record and the lunar year, so re-imports (or a later `from`) never duplicate.
 */
export function gioEvents({ name, day, month, leap = false }, { from, years = 10, leapPolicy = "regular" } = {}) {
  if (leapPolicy !== "regular" && leapPolicy !== "both") throw new RangeError(`invalid leapPolicy: ${leapPolicy}`);
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(from ?? "");
  if (!m) throw new RangeError(`invalid from date: ${from}`);
  if (!Number.isInteger(years) || years < 1) throw new RangeError(`invalid years: ${years}`);
  const label = String(name ?? "").normalize("NFC");
  const key = [...label].map((c) => c.codePointAt(0).toString(16)).join(".");
  const out = [];
  let n = 0;
  const add = (y, s, suffix) => {
    const date = iso(s);
    if (date < from) return false;
    out.push({ uid: `gio-${day}-${month}${suffix}-${y}-${key}`, date, summary: `Giỗ ${label}` });
    return true;
  };
  for (let y = Number(m[1]) - 1; n < years; y++) {
    const s = lunarToSolar(day, month, y) ?? lunarToSolar(day - 1, month, y);
    if (!s) throw new RangeError(`invalid giỗ date: ${day}/${month}`);
    const a = add(y, s, leap ? "n" : "");
    // "both": also the leap-month occurrence, when this lunar year has that leap month.
    const l = leapPolicy === "both" && leap ? lunarToSolar(day, month, y, true) ?? lunarToSolar(day - 1, month, y, true) : null;
    const b = l ? add(y, l, "L") : false;
    if (a || b) n++;
  }
  return out;
}
