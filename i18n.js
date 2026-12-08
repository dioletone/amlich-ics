// UI strings for the page, keyed by data-i18n attribute. Keep vi and en key sets identical.
export const strings = {
  vi: {
    title: "Âm lịch ICS",
    intro: "Đưa ngày giỗ, rằm và Tết vào lịch Google, Apple hoặc Outlook — tạo ngay trong trình duyệt, không cần tài khoản.",
    toggle: "English",
    todayLunar: "Hôm nay theo âm lịch:",
    leapMonth: "(tháng nhuận)",
  },
  en: {
    title: "Âm lịch ICS",
    intro: "Turn giỗ, rằm and Tết into calendar files for Google, Apple or Outlook — built in your browser, no account.",
    toggle: "Tiếng Việt",
    todayLunar: "Today in the lunar calendar:",
    leapMonth: "(leap month)",
  },
};

export const STORAGE_KEY = "amlich-ics.lang";

/** Pick the page language: a stored choice wins, then the browser language, else English. */
export function pickLang(stored, browserLang) {
  if (stored === "vi" || stored === "en") return stored;
  return /^vi\b/i.test(browserLang ?? "") ? "vi" : "en";
}

/** Render every [data-i18n] element and <html lang> in the given language. */
export function applyLang(doc, lang) {
  doc.documentElement.setAttribute("lang", lang);
  for (const el of doc.querySelectorAll("[data-i18n]")) {
    const text = strings[lang][el.getAttribute("data-i18n")];
    if (text) el.textContent = text;
  }
}
