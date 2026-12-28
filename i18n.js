// UI strings for the page, keyed by data-i18n attribute. Keep vi and en key sets identical.
export const strings = {
  vi: {
    title: "Âm lịch ICS",
    intro: "Đưa ngày giỗ, rằm và Tết vào lịch Google, Apple hoặc Outlook — tạo ngay trong trình duyệt, không cần tài khoản.",
    toggle: "English",
    todayLunar: "Hôm nay theo âm lịch:",
    leapMonth: "(tháng nhuận)",
    tetOngTao: "Ông Công ông Táo (23 tháng Chạp)",
    tetGiaoThua: "Giao thừa",
    tetMung1: "Mùng 1 Tết",
    tetMung2: "Mùng 2 Tết",
    tetMung3: "Mùng 3 Tết",
    ramMung1: "Mùng 1 tháng {m}",
    ramRam: "Rằm tháng {m}",
    ramVuLan: "Vu Lan (rằm tháng 7)",
    ramTrungThu: "Trung Thu (rằm tháng 8)",
    ramLeap: "{n} nhuận",
    gioName: "Tên người đã khuất",
    gioSolar: "Ngày mất (dương lịch, không bắt buộc)",
    gioDay: "Ngày âm lịch (1-30)",
    gioMonth: "Tháng âm lịch (1-12)",
    gioLeap: "Tháng nhuận",
    gioBoth: "Cúng cả tháng thường và tháng nhuận (chỉ cho giỗ tháng nhuận)",
    gioBothMark: "(cả hai tháng)",
    gioAdd: "Thêm ngày giỗ",
    gioRemove: "Xóa",
    gioNext: "Lần tới:",
    reminder: "Nhắc trước mỗi sự kiện",
    reminderNone: "Không nhắc",
    reminder1: "Trước 1 ngày",
    reminder3: "Trước 3 ngày",
    reminder7: "Trước 7 ngày",
    downloadIcs: "Tải file .ics",
    copyLink: "Sao chép liên kết",
    copyDone: "Đã sao chép liên kết",
    copyUnavailable: "Trình duyệt này không hỗ trợ sao chép tự động. Hãy sao chép liên kết từ thanh địa chỉ.",
    copyFailed: "Trình duyệt không cho phép sao chép liên kết. Hãy sao chép từ thanh địa chỉ.",
  },
  en: {
    title: "Âm lịch ICS",
    intro: "Turn giỗ, rằm and Tết into calendar files for Google, Apple or Outlook — built in your browser, no account.",
    toggle: "Tiếng Việt",
    todayLunar: "Today in the lunar calendar:",
    leapMonth: "(leap month)",
    tetOngTao: "Kitchen Gods' Day (23rd of the 12th lunar month)",
    tetGiaoThua: "Lunar New Year's Eve",
    tetMung1: "Lunar New Year (Tết), day 1",
    tetMung2: "Lunar New Year (Tết), day 2",
    tetMung3: "Lunar New Year (Tết), day 3",
    ramMung1: "New moon (1st of lunar month {m})",
    ramRam: "Full moon (15th of lunar month {m})",
    ramVuLan: "Vu Lan (15th of the 7th lunar month)",
    ramTrungThu: "Mid-Autumn Festival (15th of the 8th lunar month)",
    ramLeap: "{n} (leap)",
    gioName: "Name",
    gioSolar: "Solar date of passing (optional)",
    gioDay: "Lunar day (1-30)",
    gioMonth: "Lunar month (1-12)",
    gioLeap: "Leap month",
    gioBoth: "Observe in both the regular and leap month (leap-month giỗ only)",
    gioBothMark: "(both months)",
    gioAdd: "Add giỗ",
    gioRemove: "Remove",
    gioNext: "Next:",
    reminder: "Reminder before each event",
    reminderNone: "None",
    reminder1: "1 day before",
    reminder3: "3 days before",
    reminder7: "7 days before",
    downloadIcs: "Download .ics file",
    copyLink: "Copy link",
    copyDone: "Link copied",
    copyUnavailable: "This browser does not support copying. Copy the link from the address bar instead.",
    copyFailed: "The browser did not allow copying. Copy the link from the address bar instead.",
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
