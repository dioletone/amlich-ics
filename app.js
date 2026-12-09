import { STORAGE_KEY, applyLang, pickLang } from "./i18n.js";
import { solarToLunar } from "./amlich.js";
import { decodeList, encodeList } from "./share.js";

function readStored() {
  try { return localStorage.getItem(STORAGE_KEY); } catch { return null; }
}
function store(lang) {
  try { localStorage.setItem(STORAGE_KEY, lang); } catch { /* storage unavailable: choice lasts this visit only */ }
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
  for (const g of list.gio) {
    const li = document.createElement("li");
    li.textContent = `${g.name} — ${g.day}/${g.month}`;
    if (g.leap) {
      const mark = document.createElement("span");
      mark.setAttribute("data-i18n", "leapMonth");
      li.append(" ", mark);
    }
    ul.append(li);
  }
  applyLang(document, lang);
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
  list = { ...list, gio: [...list.gio, { name, day, month, leap: data.has("leap") }] };
  location.hash = encodeList(list);
  renderGio();
});
window.addEventListener("hashchange", () => {
  if (location.hash.replace(/^#/, "") !== encodeList(list)) loadFromHash();
});

document.getElementById("lang-toggle")?.addEventListener("click", () => {
  lang = lang === "vi" ? "en" : "vi";
  store(lang);
  applyLang(document, lang);
});
