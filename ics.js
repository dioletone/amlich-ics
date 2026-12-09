// RFC 5545 serializer for all-day events. Pure: no DOM, no network.
// buildIcs(events, { now }) -> string, where each event is { uid, date: 'YYYY-MM-DD', summary, description? }.
// `alarm: { daysBefore }` (integer 1-30) adds a DISPLAY VALARM to every event.
// `now` (a Date) sets DTSTAMP; it defaults to the current time and can be injected for deterministic output.

const CRLF = "\r\n";
const PRODID = "-//amlich-ics//Am lich ICS//VI";
const UID_DOMAIN = "amlich-ics";
const MAX_OCTETS = 75;

/** Escape a TEXT value: backslash, semicolon, comma and newlines (RFC 5545 §3.3.11). */
export function escapeText(s) {
  return String(s)
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r\n|\r|\n/g, "\\n");
}

/** Fold one content line to ≤75 octets per physical line, never splitting a UTF-8 character. */
export function foldLine(line) {
  const enc = new TextEncoder();
  const parts = [];
  let current = "";
  let octets = 0;
  for (const ch of line) {
    const size = enc.encode(ch).length;
    if (octets + size > MAX_OCTETS) {
      parts.push(current);
      current = " ";
      octets = 1;
    }
    current += ch;
    octets += size;
  }
  parts.push(current);
  return parts.join(CRLF);
}

function parseDate(date) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(date));
  if (!m) throw new RangeError(`invalid date: ${date}`);
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const t = new Date(Date.UTC(y, mo - 1, d));
  if (t.getUTCFullYear() !== y || t.getUTCMonth() !== mo - 1 || t.getUTCDate() !== d) {
    throw new RangeError(`invalid date: ${date}`);
  }
  return t;
}

const pad = (n, w = 2) => String(n).padStart(w, "0");
const formatDate = (t) => `${pad(t.getUTCFullYear(), 4)}${pad(t.getUTCMonth() + 1)}${pad(t.getUTCDate())}`;
const formatStamp = (t) =>
  `${formatDate(t)}T${pad(t.getUTCHours())}${pad(t.getUTCMinutes())}${pad(t.getUTCSeconds())}Z`;

export function buildIcs(events, { now = new Date(), alarm = null } = {}) {
  let alarmDays = null;
  if (alarm != null) {
    const n = alarm.daysBefore;
    if (!Number.isInteger(n) || n < 1 || n > 30) {
      throw new RangeError(`alarm.daysBefore must be an integer from 1 to 30: ${n}`);
    }
    alarmDays = n;
  }
  const stamp = formatStamp(now);
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", `PRODID:${PRODID}`, "CALSCALE:GREGORIAN"];
  for (const ev of events) {
    const start = parseDate(ev.date);
    const end = new Date(start.getTime() + 86400000);
    lines.push(
      "BEGIN:VEVENT",
      `UID:${escapeText(ev.uid)}@${UID_DOMAIN}`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${formatDate(start)}`,
      `DTEND;VALUE=DATE:${formatDate(end)}`,
      `SUMMARY:${escapeText(ev.summary)}`,
    );
    if (ev.description != null && ev.description !== "") {
      lines.push(`DESCRIPTION:${escapeText(ev.description)}`);
    }
    lines.push("TRANSP:TRANSPARENT");
    if (alarmDays !== null) {
      lines.push(
        "BEGIN:VALARM",
        "ACTION:DISPLAY",
        `TRIGGER:-P${alarmDays}D`,
        `DESCRIPTION:${escapeText(ev.summary)}`,
        "END:VALARM",
      );
    }
    lines.push("END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return lines.map(foldLine).join(CRLF) + CRLF;
}
