// Expand a giỗ (lunar death anniversary) into yearly all-day events in buildIcs shape. Pure: no DOM, no network.
import { lunarToSolar } from "./amlich.js";

const pad = (n, w = 2) => String(n).padStart(w, "0");
const iso = ({ day, month, year }) => `${pad(year, 4)}-${pad(month)}-${pad(day)}`;

/**
 * One event per lunar year, dates >= `from`. A leap-month record is observed in the regular
 * month of that number; day 30 in a 29-day month falls back to day 29. UIDs depend only on
 * the record and the lunar year, so re-imports (or a later `from`) never duplicate.
 */
export function gioEvents({ name, day, month, leap = false }, { from, years = 10 } = {}) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(from ?? "");
  if (!m) throw new RangeError(`invalid from date: ${from}`);
  if (!Number.isInteger(years) || years < 1) throw new RangeError(`invalid years: ${years}`);
  const label = String(name ?? "").normalize("NFC");
  const key = [...label].map((c) => c.codePointAt(0).toString(16)).join(".");
  const out = [];
  for (let y = Number(m[1]) - 1; out.length < years; y++) {
    const s = lunarToSolar(day, month, y) ?? lunarToSolar(day - 1, month, y);
    if (!s) throw new RangeError(`invalid giỗ date: ${day}/${month}`);
    const date = iso(s);
    if (date < from) continue;
    out.push({ uid: `gio-${day}-${month}${leap ? "n" : ""}-${y}-${key}`, date, summary: `Giỗ ${label}` });
  }
  return out;
}
