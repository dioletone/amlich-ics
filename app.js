import { STORAGE_KEY, applyLang, pickLang } from "./i18n.js";
import { solarToLunar } from "./amlich.js";
import { decodeList, encodeList } from "./share.js";
import { buildIcs } from "./ics.js";
import { listEvents } from "./calendar.js";
import { gioEvents } from "./gio.js";

function readStored() {
  try { return localStorage.getItem(STORAGE_KEY); } catch { return null; }
}
function store(lang) {
  try { localStorage.setItem(STORAGE_KEY, lang); } catch { /* storage unavailable: choice lasts this visit only */ }
}

/** Today's date (YYYY-MM-DD) as seen in Vietnam (UTC+7). */
function todayVn() {
  return new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);
}

/** Fill #today-lunar-date with today's lunar date as seen in Vietnam (UTC+7). */
function showTodayLunar() {
  const target = document.getElementById("today-lunar-date");
  if (!target) return;
  const vn = new Date(Date.now() + 7 * 3600 * 1000);
  const { day, month, year, leap } = solarToLunar(vn.getUTCDate(), vn.getUTCMonth() + 1, vn.getUTCFullYear());
  target.textContent = `${day}/${month}/${year}`;
  if (leap) {
    const mark = document.createElement("span");
    mark.setAttribute("data-i18n", "leapMonth");
    target.append(" ", mark);
  }
}

/** The giỗ list lives in the URL fragment; entries are rendered with textContent only. */
let list = { gio: [], presets: [] };

function renderGio() {
  const ul = document.getElementById("gio-list");
  if (!ul) return;
  ul.replaceChildren();
  const from = todayVn();
  for (const [i, g] of list.gio.entries()) {
    const li = document.createElement("li");
    const entry = document.createElement("span");
    entry.setAttribute("id", `gio-item-${i}`);
    entry.textContent = `${g.name} — ${g.day}/${g.month}`;
    li.append(entry);
    if (g.leap) {
      const mark = document.createElement("span");
      mark.setAttribute("data-i18n", "leapMonth");
      li.append(" ", mark);
    }
    if (g.leap && g.both) {
      const mark = document.createElement("span");
      mark.setAttribute("data-i18n", "gioBothMark");
      li.append(" ", mark);
    }
    const label = document.createElement("span");
    label.setAttribute("data-i18n", "gioNext");
    const next = gioEvents(g, { from, years: 1, leapPolicy: g.both ? "both" : "regular" })[0].date.split("-").reverse().join("/");
    li.append(" · ", label, " ", next);
    const remove = document.createElement("button");
    remove.setAttribute("type", "button");
    remove.setAttribute("data-i18n", "gioRemove");
    remove.setAttribute("aria-describedby", `gio-item-${i}`);
    remove.setAttribute("style", "min-width:24px;min-height:24px");
    remove.addEventListener("click", () => removeGio(i));
    li.append(" ", remove);
    ul.append(li);
  }
  const btn = document.getElementById("download-ics");
  const empty = list.gio.length === 0 && list.presets.length === 0;
  if (btn) btn.disabled = empty;
  const copy = document.getElementById("copy-link");
  if (copy) copy.disabled = empty;
  showCopyStatus(null); // a message about the previous list would be misleading
  applyLang(document, lang);
}

function removeGio(index) {
  list = { ...list, gio: list.gio.filter((_, i) => i !== index) };
  location.hash = encodeList(list);
  renderGio();
  // The clicked button is gone: keep keyboard users in place instead of dropping focus to <body>.
  const buttons = document.getElementById("gio-list").querySelectorAll("button");
  (buttons[Math.min(index, buttons.length - 1)] ?? document.getElementById("gio-name"))?.focus();
}

function downloadIcs() {
  if (list.gio.length === 0 && list.presets.length === 0) return;
  const daysBefore = Number(document.getElementById("reminder")?.value);
  const alarm = daysBefore ? { daysBefore } : null;
  const ics = buildIcs(listEvents(list, { from: todayVn(), lang }), { alarm });
  const url = URL.createObjectURL(new Blob([ics], { type: "text/calendar;charset=utf-8" }));
  const a = document.createElement("a");
  a.setAttribute("href", url);
  a.setAttribute("download", "amlich.ics");
  document.body.append(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/** Show a translated message (by i18n key) in the polite live region; null clears it. */
function showCopyStatus(key) {
  const status = document.getElementById("copy-status");
  if (!status) return;
  status.textContent = "";
  if (!key) return status.removeAttribute("data-i18n");
  status.setAttribute("data-i18n", key); // lets a language switch re-translate it
  applyLang(document, lang);
}

async function copyLink() {
  showCopyStatus(null); // so a repeated message is announced again
  if (!navigator.clipboard?.writeText) return showCopyStatus("copyUnavailable");
  try {
    await navigator.clipboard.writeText(location.href);
  } catch {
    return showCopyStatus("copyFailed");
  }
  showCopyStatus("copyDone");
}

function loadFromHash() {
  list = decodeList(location.hash.replace(/^#/, ""));
  renderGio();
}

showTodayLunar();
let lang = pickLang(readStored(), navigator.language);
applyLang(document, lang);
loadFromHash();

document.getElementById("gio-form")?.addEventListener("submit", (ev) => {
  ev.preventDefault();
  const data = new FormData(ev.currentTarget ?? ev.target);
  const name = String(data.get("name") ?? "").trim();
  const day = Number(data.get("day"));
  const month = Number(data.get("month"));
  if (!name || !Number.isInteger(day) || day < 1 || day > 30 || !Number.isInteger(month) || month < 1 || month > 12) return;
  const leap = data.has("leap");
  const both = leap && data.has("both");
  list = { ...list, gio: [...list.gio, { name, day, month, leap, ...(both && { both }) }] };
  location.hash = encodeList(list);
  renderGio();
});
document.getElementById("gio-solar")?.addEventListener("change", (ev) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ev.currentTarget?.value ?? ev.target.value);
  if (!m) return;
  const l = solarToLunar(Number(m[3]), Number(m[2]), Number(m[1]));
  document.getElementById("gio-day").value = String(l.day);
  document.getElementById("gio-month").value = String(l.month);
  document.getElementById("gio-leap").checked = l.leap;
});
window.addEventListener("hashchange", () => {
  if (location.hash.replace(/^#/, "") !== encodeList(list)) loadFromHash();
});

document.getElementById("lang-toggle")?.addEventListener("click", () => {
  lang = lang === "vi" ? "en" : "vi";
  store(lang);
  applyLang(document, lang);
});

document.getElementById("download-ics")?.addEventListener("click", downloadIcs);
document.getElementById("copy-link")?.addEventListener("click", copyLink);
