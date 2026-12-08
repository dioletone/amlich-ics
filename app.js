import { STORAGE_KEY, applyLang, pickLang } from "./i18n.js";
import { solarToLunar } from "./amlich.js";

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

showTodayLunar();
let lang = pickLang(readStored(), navigator.language);
applyLang(document, lang);

document.getElementById("lang-toggle")?.addEventListener("click", () => {
  lang = lang === "vi" ? "en" : "vi";
  store(lang);
  applyLang(document, lang);
});
