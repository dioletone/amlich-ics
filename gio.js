// Expand a giỗ (lunar death anniversary) into yearly all-day events in buildIcs shape. Pure: no DOM, no network.
import { lunarToSolar } from "./amlich.js";

const pad = (n, w = 2) => String(n).padStart(w, "0");
const iso = ({ day, month, year }) => `${pad(year, 4)}-${pad(month)}-${pad(day)}`;

/**
 * One event per lunar year, dates >= `from`. A leap-month record is observed in the regular
 * month of that number (leapPolicy "both" adds the leap month too). Day 30 in a 29-day month falls back to day 29, or with
 * shortMonth "next" moves to the day after it. UIDs depend only on the record and the lunar year, so re-imports (or a later `from`) never duplicate.
 */
export function gioEvents({ name, day, month, leap = false }, { from, years = 10, leapPolicy = "regular", shortMonth = "prev" } = {}) {
  if (leapPolicy !== "regular" && leapPolicy !== "both") throw new RangeError(`invalid leapPolicy: ${leapPolicy}`);
  if (shortMonth !== "prev" && shortMonth !== "next") throw new RangeError(`invalid shortMonth: ${shortMonth}`);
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
  // Solar date observed in lunar year y, or null when that (leap) month does not exist.
  const observed = (y, isLeap) => {
    const exact = lunarToSolar(day, month, y, isLeap);
    if (exact) return exact;
    const last = lunarToSolar(day - 1, month, y, isLeap);
    if (!last || day !== 30 || shortMonth === "prev") return last;
    const t = new Date(Date.UTC(last.year, last.month - 1, last.day + 1));
    return { day: t.getUTCDate(), month: t.getUTCMonth() + 1, year: t.getUTCFullYear() };
  };
  for (let y = Number(m[1]) - 1; n < years; y++) {
    const s = observed(y, false);
    if (!s) throw new RangeError(`invalid giỗ date: ${day}/${month}`);
    const a = add(y, s, leap ? "n" : "");
    // "both": also the leap-month occurrence, when this lunar year has that leap month.
    const l = leapPolicy === "both" && leap ? observed(y, true) : null;
    const b = l ? add(y, l, "L") : false;
    if (a || b) n++;
  }
  return out;
}
