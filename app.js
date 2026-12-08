import { STORAGE_KEY, applyLang, pickLang } from "./i18n.js";

function readStored() {
  try { return localStorage.getItem(STORAGE_KEY); } catch { return null; }
}
function store(lang) {
  try { localStorage.setItem(STORAGE_KEY, lang); } catch { /* storage unavailable: choice lasts this visit only */ }
}

let lang = pickLang(readStored(), navigator.language);
applyLang(document, lang);

document.getElementById("lang-toggle")?.addEventListener("click", () => {
  lang = lang === "vi" ? "en" : "vi";
  store(lang);
  applyLang(document, lang);
});
