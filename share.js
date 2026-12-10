// Encode/decode the event list for the URL fragment (#...). Nothing leaves the browser.
// Format: "v1." + base64url(UTF-8 JSON of { gio: [{ name, day, month, leap, both? }], presets: [string] }).
// `both` (observe a leap-month giỗ in both months) is only written when true.
// decodeList never throws: anything malformed, truncated or of an unknown version yields an empty list,
// and individual entries with out-of-range values are dropped.

const PREFIX = "v1.";
const B64URL = /^[A-Za-z0-9_-]*$/;

const empty = () => ({ gio: [], presets: [] });

function toBase64Url(text) {
  let bin = "";
  for (const byte of new TextEncoder().encode(text)) bin += String.fromCharCode(byte);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(body) {
  if (!B64URL.test(body) || body.length % 4 === 1) throw new Error("bad base64url");
  const bin = atob(body.replace(/-/g, "+").replace(/_/g, "/"));
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
}

// Optional flag: present only as `both: true`, so entries without it keep their old shape.
const bothFlag = (v) => (v === true ? { both: true } : {});
const inRange = (n, lo, hi) => Number.isInteger(n) && n >= lo && n <= hi;

function validGio(g) {
  return (
    g !== null &&
    typeof g === "object" &&
    typeof g.name === "string" &&
    inRange(g.day, 1, 30) &&
    inRange(g.month, 1, 12) &&
    typeof g.leap === "boolean"
  );
}

/** @param {{gio: Array<{name:string, day:number, month:number, leap:boolean, both?:boolean}>, presets: string[]}} list */
export function encodeList(list) {
  const gio = Array.isArray(list?.gio) ? list.gio : [];
  const presets = Array.isArray(list?.presets) ? list.presets : [];
  const payload = {
    gio: gio.map((g) => ({ name: g?.name, day: g?.day, month: g?.month, leap: g?.leap, ...bothFlag(g?.both) })),
    presets,
  };
  return PREFIX + toBase64Url(JSON.stringify(payload));
}

/** @param {string} s @returns {{gio: Array<{name:string, day:number, month:number, leap:boolean, both?:boolean}>, presets: string[]}} */
export function decodeList(s) {
  if (typeof s !== "string" || !s.startsWith(PREFIX)) return empty();
  let data;
  try {
    data = JSON.parse(fromBase64Url(s.slice(PREFIX.length)));
  } catch {
    return empty();
  }
  if (data === null || typeof data !== "object" || !Array.isArray(data.gio) || !Array.isArray(data.presets)) {
    return empty();
  }
  return {
    gio: data.gio
      .filter(validGio)
      .map(({ name, day, month, leap, both }) => ({ name, day, month, leap, ...bothFlag(both) })),
    presets: data.presets.filter((p) => typeof p === "string"),
  };
}
