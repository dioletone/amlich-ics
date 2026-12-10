// Combine a saved list (giỗ + preset ids) into one event array for buildIcs. Pure: no DOM, no network.
import { gioEvents } from "./gio.js";
import { tetEvents, ramEvents } from "./presets.js";

/**
 * Events dated in [from, from + years). Unknown preset ids are ignored; UIDs are de-duplicated
 * (first occurrence wins), so repeated giỗ or presets never double up.
 * @param {{gio?: Array<{name:string, day:number, month:number, leap?:boolean, both?:boolean}>, presets?: string[]}} list
 * @param {{from: string, years?: number, lang?: string}} opts `from` is 'YYYY-MM-DD'
 */
export function listEvents({ gio = [], presets = [] } = {}, { from, years = 10, lang = "vi" } = {}) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(from ?? "");
  if (!m) throw new RangeError(`invalid from date: ${from}`);
  const y0 = Number(m[1]);
  const end = `${String(y0 + years).padStart(4, "0")}-${m[2]}-${m[3]}`;
  const inSpan = (e) => e.date >= from && e.date < end;
  const ids = new Set(Array.isArray(presets) ? presets.filter((p) => typeof p === "string") : []);
  const all = [];
  for (const g of Array.isArray(gio) ? gio : []) all.push(...gioEvents(g, { from, years, leapPolicy: g.both === true ? "both" : "regular" }));
  for (let y = y0; y <= y0 + years; y++) {
    if (ids.has("tet")) all.push(...tetEvents(y, lang).filter(inSpan));
    if (ids.has("ram")) all.push(...ramEvents(y, { lang }).filter(inSpan));
  }
  const seen = new Set();
  return all.filter((e) => !seen.has(e.uid) && seen.add(e.uid));
}
