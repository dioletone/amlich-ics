// Acceptance tests for issue #30 — show the next solar date beside each giỗ in the list (F-02).
// The page harness (tiny in-memory DOM) is the same as issue-29's: index.html and its scripts run
// against it, so only observable behaviour is checked: what each #gio-list item shows and which
// data-i18n label precedes the date. "Today" is controlled by replacing the global Date.
import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

// A visitor west of Vietnam: "today" must be taken in UTC+7, not in the machine's local time.
process.env.TZ = "America/New_York";

const ROOT = new URL("../../", import.meta.url);
const INDEX_URL = new URL("index.html", ROOT);
const readIndex = () => readFileSync(INDEX_URL, "utf8");

// ---------------------------------------------------------------- tiny DOM
const VOID = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"]);
const RAW = new Set(["script", "style", "textarea", "title"]);
const decode = (s) =>
  s.replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (_, e) => ({ amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'", nbsp: " " })[e]);

class Node {
  constructor() { this.parentNode = null; this.childNodes = []; this._listeners = {}; }
  get parentElement() { return this.parentNode instanceof Element ? this.parentNode : null; }
  get firstChild() { return this.childNodes[0] ?? null; }
  get lastChild() { return this.childNodes.at(-1) ?? null; }
  appendChild(n) {
    if (n instanceof Fragment) { for (const c of [...n.childNodes]) this.appendChild(c); return n; }
    n.parentNode?.removeChild(n); n.parentNode = this; this.childNodes.push(n); return n;
  }
  append(...ns) { for (const n of ns) this.appendChild(typeof n === "string" ? new Text(n) : n); }
  prepend(...ns) { for (const n of ns.reverse()) this.insertBefore(typeof n === "string" ? new Text(n) : n, this.firstChild); }
  insertBefore(n, ref) {
    if (!ref) return this.appendChild(n);
    n.parentNode?.removeChild(n); n.parentNode = this;
    this.childNodes.splice(this.childNodes.indexOf(ref), 0, n); return n;
  }
  removeChild(n) { const i = this.childNodes.indexOf(n); if (i >= 0) this.childNodes.splice(i, 1); n.parentNode = null; return n; }
  replaceChildren(...ns) { for (const c of [...this.childNodes]) this.removeChild(c); this.append(...ns); }
  remove() { this.parentNode?.removeChild(this); }
  contains(n) { for (let x = n; x; x = x.parentNode) if (x === this) return true; return false; }
  get textContent() { return this.childNodes.map((c) => c.textContent).join(""); }
  set textContent(v) { this.replaceChildren(); if (v !== "" && v != null) this.appendChild(new Text(String(v))); }
  addEventListener(t, fn) { (this._listeners[t] ??= []).push(fn); }
  removeEventListener(t, fn) { this._listeners[t] = (this._listeners[t] ?? []).filter((f) => f !== fn); }
  dispatchEvent(ev) {
    ev.target ??= this;
    for (let n = this; n && !ev._stopped; n = n.parentNode ?? (n === globalThis.document ? null : null)) {
      ev.currentTarget = n;
      for (const fn of [...(n._listeners[ev.type] ?? [])]) typeof fn === "function" ? fn.call(n, ev) : fn.handleEvent(ev);
      const h = n["on" + ev.type]; if (typeof h === "function") h.call(n, ev);
      if (!ev.bubbles) break;
      if (n === globalThis.document) { // bubble to window
        for (const fn of [...(winListeners[ev.type] ?? [])]) fn.call(globalThis, ev);
      }
    }
    return !ev.defaultPrevented;
  }
}
class Text extends Node {
  constructor(data) { super(); this.data = data; this.nodeType = 3; }
  get textContent() { return this.data; }
  set textContent(v) { this.data = String(v); }
  get nodeValue() { return this.data; }
  set nodeValue(v) { this.data = String(v); }
}
class Fragment extends Node {}
class Event {
  constructor(type, init = {}) { this.type = type; this.bubbles = !!init.bubbles; this.cancelable = !!init.cancelable; this.defaultPrevented = false; this.target = null; }
  preventDefault() { this.defaultPrevented = true; }
  stopPropagation() { this._stopped = true; }
  stopImmediatePropagation() { this._stopped = true; }
}

class Element extends Node {
  constructor(tag) {
    super(); this.tagName = tag.toUpperCase(); this.localName = tag.toLowerCase(); this.nodeType = 1;
    this.attrs = new Map(); this.style = {}; this.hidden = false;
    this.dataset = new Proxy({}, {
      get: (_, k) => typeof k === "string" ? this.getAttribute("data-" + k.replace(/[A-Z]/g, (c) => "-" + c.toLowerCase())) ?? undefined : undefined,
      set: (_, k, v) => { this.setAttribute("data-" + k.replace(/[A-Z]/g, (c) => "-" + c.toLowerCase()), v); return true; },
      has: (_, k) => this.hasAttribute("data-" + String(k).replace(/[A-Z]/g, (c) => "-" + c.toLowerCase())),
      ownKeys: () => [...this.attrs.keys()].filter((a) => a.startsWith("data-")).map((a) => a.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase())),
      getOwnPropertyDescriptor: (_, k) => ({ enumerable: true, configurable: true, value: this.dataset[k] }),
    });
    const el = this;
    this.classList = {
      _get: () => (el.getAttribute("class") ?? "").split(/\s+/).filter(Boolean),
      contains: (c) => el.classList._get().includes(c),
      add: (...cs) => el.setAttribute("class", [...new Set([...el.classList._get(), ...cs])].join(" ")),
      remove: (...cs) => el.setAttribute("class", el.classList._get().filter((x) => !cs.includes(x)).join(" ")),
      toggle: (c, force) => { const on = force ?? !el.classList.contains(c); on ? el.classList.add(c) : el.classList.remove(c); return on; },
    };
  }
  getAttribute(n) { return this.attrs.has(n.toLowerCase()) ? this.attrs.get(n.toLowerCase()) : null; }
  setAttribute(n, v) { this.attrs.set(n.toLowerCase(), String(v)); }
  hasAttribute(n) { return this.attrs.has(n.toLowerCase()); }
  removeAttribute(n) { this.attrs.delete(n.toLowerCase()); }
  toggleAttribute(n, force) { const on = force ?? !this.hasAttribute(n); on ? this.setAttribute(n, "") : this.removeAttribute(n); return on; }
  get attributes() { return [...this.attrs].map(([name, value]) => ({ name, value })); }
  get id() { return this.getAttribute("id") ?? ""; } set id(v) { this.setAttribute("id", v); }
  get className() { return this.getAttribute("class") ?? ""; } set className(v) { this.setAttribute("class", v); }
  get lang() { return this.getAttribute("lang") ?? ""; } set lang(v) { this.setAttribute("lang", v); }
  get title() { return this.getAttribute("title") ?? ""; } set title(v) { this.setAttribute("title", v); }
  get type() { return this.getAttribute("type") ?? (this.localName === "button" ? "submit" : ""); } set type(v) { this.setAttribute("type", v); }
  get value() { return this.getAttribute("value") ?? ""; } set value(v) { this.setAttribute("value", v); }
  get disabled() { return this.hasAttribute("disabled"); } set disabled(v) { this.toggleAttribute("disabled", !!v); }
  get src() { return this.getAttribute("src") ?? ""; }
  get href() { return this.getAttribute("href") ?? ""; }
  get children() { return this.childNodes.filter((c) => c instanceof Element); }
  get firstElementChild() { return this.children[0] ?? null; }
  get innerText() { return this.textContent; } set innerText(v) { this.textContent = v; }
  get innerHTML() { return this.textContent; }
  set innerHTML(v) { this.replaceChildren(); for (const c of parseFragment(String(v))) this.appendChild(c); }
  get outerHTML() { return `<${this.localName}>${this.textContent}</${this.localName}>`; }
  setAttributeNS(_, n, v) { this.setAttribute(n, v); }
  click() { this.dispatchEvent(new Event("click", { bubbles: true })); }
  focus() {} blur() {}
  get checked() { return this.hasAttribute("checked"); } set checked(v) { this.toggleAttribute("checked", !!v); }
  get name() { return this.getAttribute("name") ?? ""; }
  get elements() { return this.querySelectorAll("input, select, textarea, button"); }
  reset() {}
  checkValidity() { return true; } reportValidity() { return true; }
  requestSubmit() { this.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })); }
  submit() {}
  matches(sel) { return sel.split(",").some((s) => matchComplex(this, s.trim())); }
  closest(sel) { for (let e = this; e instanceof Element; e = e.parentNode) if (e.matches(sel)) return e; return null; }
  querySelectorAll(sel) { const out = []; walk(this, (e) => { if (e !== this && e.matches(sel)) out.push(e); }); return out; }
  querySelector(sel) { return this.querySelectorAll(sel)[0] ?? null; }
  getElementsByTagName(t) { return this.querySelectorAll(t); }
  getElementsByClassName(c) { return this.querySelectorAll("." + c); }
}
function walk(n, fn) { for (const c of n.childNodes) if (c instanceof Element) { fn(c); walk(c, fn); } }
function matchCompound(el, s) {
  if (!(el instanceof Element)) return false;
  const re = /([#.]?[\w-]+|\*|\[[^\]]+\]|:[\w-]+(?:\([^)]*\))?)/g;
  let m, any = false;
  while ((m = re.exec(s))) {
    any = true; const t = m[1];
    if (t === "*") continue;
    if (t[0] === "#") { if (el.id !== t.slice(1)) return false; }
    else if (t[0] === ".") { if (!el.classList.contains(t.slice(1))) return false; }
    else if (t[0] === "[") {
      const a = /^\[\s*([\w-]+)\s*(?:([~^$*|]?=)\s*["']?([^"'\]]*)["']?)?\s*\]$/.exec(t); if (!a) return false;
      const v = el.getAttribute(a[1]); if (v == null) return false;
      if (a[2] === "=" && v !== a[3]) return false;
      if (a[2] === "^=" && !v.startsWith(a[3])) return false;
      if (a[2] === "$=" && !v.endsWith(a[3])) return false;
      if (a[2] === "*=" && !v.includes(a[3])) return false;
      if (a[2] === "~=" && !v.split(/\s+/).includes(a[3])) return false;
    } else if (t[0] === ":") { if (t.startsWith(":not(") && el.matches(t.slice(5, -1))) return false; }
    else if (el.localName !== t.toLowerCase()) return false;
  }
  return any;
}
function matchComplex(el, sel) {
  const parts = sel.replace(/\s*>\s*/g, " > ").split(/\s+/).filter(Boolean);
  const rec = (e, i) => {
    if (!matchCompound(e, parts[i])) return false;
    if (i === 0) return true;
    if (parts[i - 1] === ">") return rec(e.parentNode, i - 2);
    for (let p = e.parentNode; p instanceof Element; p = p.parentNode) if (rec(p, i - 1)) return true;
    return false;
  };
  return rec(el, parts.length - 1);
}
function parseInto(root, html) {
  const stack = [root];
  const re = /<!--[\s\S]*?-->|<!doctype[^>]*>|<\/([a-zA-Z][\w-]*)\s*>|<([a-zA-Z][\w-]*)((?:\s+[^\s=>\/]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?)*)\s*\/?>|([^<]+)/gi;
  let m;
  while ((m = re.exec(html))) {
    const top = stack.at(-1);
    if (m[1]) { const t = m[1].toLowerCase(); const i = stack.findLastIndex((e) => e.localName === t); if (i > 0) stack.length = i; }
    else if (m[2]) {
      const el = new Element(m[2]);
      for (const a of (m[3] ?? "").matchAll(/([^\s=>\/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g))
        el.setAttribute(a[1], decode(a[2] ?? a[3] ?? a[4] ?? ""));
      top.appendChild(el);
      if (RAW.has(el.localName)) {
        const end = html.toLowerCase().indexOf(`</${el.localName}`, re.lastIndex);
        const body = html.slice(re.lastIndex, end < 0 ? html.length : end);
        if (body) el.appendChild(new Text(el.localName === "title" ? decode(body) : body));
        re.lastIndex = end < 0 ? html.length : html.indexOf(">", end) + 1;
      } else if (!VOID.has(el.localName) && !m[0].endsWith("/>")) stack.push(el);
    } else if (m[4]) top.appendChild(new Text(decode(m[4])));
  }
}
function parseFragment(html) { const f = new Fragment(); parseInto(f, html); return [...f.childNodes]; }

class Document extends Node {
  constructor(html) {
    super(); this.nodeType = 9; this.readyState = "loading";
    parseInto(this, html);
    this.documentElement = this.childNodes.find((c) => c.localName === "html");
  }
  get head() { return this.documentElement.querySelector("head"); }
  get body() { return this.documentElement.querySelector("body"); }
  get title() { return this.head?.querySelector("title")?.textContent ?? ""; }
  set title(v) { const t = this.head?.querySelector("title"); if (t) t.textContent = v; }
  createElement(t) { return new Element(t); }
  createTextNode(s) { return new Text(s); }
  createDocumentFragment() { return new Fragment(); }
  getElementById(id) { return this.documentElement.querySelector("#" + id) ?? (this.documentElement.id === id ? this.documentElement : null); }
  querySelectorAll(sel) { const out = []; if (this.documentElement.matches(sel)) out.push(this.documentElement); return out.concat(this.documentElement.querySelectorAll(sel)); }
  querySelector(sel) { return this.querySelectorAll(sel)[0] ?? null; }
  getElementsByTagName(t) { return this.querySelectorAll(t); }
}

// ---------------------------------------------------------------- page harness
let winListeners = {};
let bust = 0;
const GLOBALS = ["FormData", "history", "window", "self", "document", "navigator", "localStorage", "location", "Event", "CustomEvent", "HTMLElement", "Element", "Node", "requestAnimationFrame", "addEventListener", "removeEventListener", "dispatchEvent", "matchMedia"];
let saved = null;

function makeStorage(seed = {}) {
  const m = new Map(Object.entries(seed));
  return {
    _map: m,
    getItem: (k) => (m.has(String(k)) ? m.get(String(k)) : null),
    setItem: (k, v) => void m.set(String(k), String(v)),
    removeItem: (k) => void m.delete(String(k)),
    clear: () => m.clear(),
    key: (i) => [...m.keys()][i] ?? null,
    get length() { return m.size; },
  };
}

function installGlobals({ language, languages, storage, document, initialHash }) {
  if (!saved) saved = Object.fromEntries(GLOBALS.map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
  winListeners = {};
  const nav = { language, languages: languages ?? [language], userAgent: "node-acceptance" };
  const def = (k, v) => Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true });
  def("window", globalThis); def("self", globalThis);
  def("document", document); def("navigator", nav); def("localStorage", storage);
  const loc = { href: INDEX_URL.href, search: "", pathname: "/index.html", origin: "null", _hash: initialHash };
  Object.defineProperty(loc, "hash", {
    enumerable: true,
    get: () => loc._hash,
    set: (v) => {
      const next = v === "" ? "" : "#" + String(v).replace(/^#/, "");
      if (next === loc._hash) return;
      loc._hash = next;
      queueMicrotask(() => globalThis.dispatchEvent(new Event("hashchange")));
    },
  });
  def("location", loc);
  const setFromUrl = (u) => { if (u != null) { const s = String(u); const i = s.indexOf("#"); loc._hash = i >= 0 && i < s.length - 1 ? s.slice(i) : ""; } };
  def("history", { state: null, replaceState: (_s, _t, u) => setFromUrl(u), pushState: (_s, _t, u) => setFromUrl(u) });
  def("FormData", class {
    constructor(form) {
      this._e = [];
      for (const c of form.querySelectorAll("input, select, textarea")) {
        const n = c.getAttribute("name"); if (!n) continue;
        if ((c.type === "checkbox" || c.type === "radio") && !c.checked) continue;
        this._e.push([n, c.value]);
      }
    }
    get(n) { return this._e.find(([k]) => k === n)?.[1] ?? null; }
    getAll(n) { return this._e.filter(([k]) => k === n).map(([, v]) => v); }
    has(n) { return this._e.some(([k]) => k === n); }
    entries() { return this._e[Symbol.iterator](); }
    [Symbol.iterator]() { return this.entries(); }
  });
  def("Event", Event); def("CustomEvent", class extends Event { constructor(t, i = {}) { super(t, i); this.detail = i.detail; } });
  def("HTMLElement", Element); def("Element", Element); def("Node", Node);
  def("requestAnimationFrame", (fn) => setTimeout(fn, 0));
  def("matchMedia", () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  def("addEventListener", (t, fn) => (winListeners[t] ??= []).push(fn));
  def("removeEventListener", (t, fn) => { winListeners[t] = (winListeners[t] ?? []).filter((f) => f !== fn); });
  def("dispatchEvent", (ev) => { for (const fn of [...(winListeners[ev.type] ?? [])]) fn.call(globalThis, ev); return true; });
}

afterEach(() => {
  if (!saved) return;
  for (const [k, d] of Object.entries(saved)) d ? Object.defineProperty(globalThis, k, d) : delete globalThis[k];
  saved = null;
});

const tick = () => new Promise((r) => setTimeout(r, 5));

/** Load index.html as a visitor would: run its scripts, fire DOMContentLoaded/load. */
async function loadPage({ language = "en-US", languages, storage = makeStorage(), hash = "" } = {}) {
  const document = new Document(readIndex());
  installGlobals({ language, languages, storage, document, initialHash: hash });
  const scripts = document.querySelectorAll("script");
  for (const s of scripts) {
    const src = s.getAttribute("src");
    const isModule = s.getAttribute("type") === "module";
    if (src) {
      const url = new URL(src, INDEX_URL);
      assert.equal(url.protocol, "file:", `script ${src} must be local`);
      if (isModule) await import(`${url.href}?page=${++bust}`);
      else vm.runInThisContext(readFileSync(url, "utf8"), { filename: fileURLToPath(url) });
    } else if (s.textContent.trim() && (!s.getAttribute("type") || isModule || /javascript/.test(s.getAttribute("type")))) {
      if (isModule) {
        const code = s.textContent.replace(/(\bfrom\s*|\bimport\s*\(?\s*)(["'])(\.{1,2}\/[^"']+)\2/g,
          (_, kw, q, p) => `${kw}${q}${new URL(p, INDEX_URL).href}?page=${bust}${q}`);
        await import(`data:text/javascript;charset=utf-8,${encodeURIComponent(code + `\n//${++bust}`)}`);
      } else vm.runInThisContext(s.textContent);
    }
  }
  document.readyState = "interactive";
  document.dispatchEvent(new Event("DOMContentLoaded", { bubbles: true }));
  document.readyState = "complete";
  globalThis.dispatchEvent(new Event("load"));
  await tick();
  return { document, storage, location: globalThis.location };
}

// ---------------------------------------------------------------- helpers for this feature
const { encodeList } = await import(new URL("share.js", ROOT).href);
const { strings } = await import(new URL("i18n.js", ROOT).href);
const { gioEvents } = await import(new URL("gio.js", ROOT).href);
const { lunarToSolar } = await import(new URL("amlich.js", ROOT).href);

const RealDate = globalThis.Date;
/** Freeze "now" at the given instant (ISO string with offset). */
function setNow(instant) {
  const now = RealDate.parse(instant);
  assert.ok(Number.isFinite(now), `bad instant ${instant}`);
  globalThis.Date = class extends RealDate {
    constructor(...args) { if (args.length) super(...args); else super(now); }
    static now() { return now; }
  };
}
afterEach(() => { globalThis.Date = RealDate; });

const norm = (s) => s.replace(/\s+/g, " ").trim();
const settle = () => new Promise((r) => setTimeout(r, 10));
const g = (name, day, month, leap = false) => ({ name, day, month, leap });
const open = (gio, opts = {}) => loadPage({ ...opts, hash: "#" + encodeList({ gio, presets: [] }) });
const items = (document) => document.getElementById("gio-list").querySelectorAll("li");
const dmy = (iso) => iso.split("-").reverse().join("/");
const nextDate = (entry, todayVn) => dmy(gioEvents(entry, { from: todayVn, years: 1 })[0].date);

/** The data-i18n element that labels the date: not the leap-month mark and not the remove button. */
function dateLabel(li) {
  const labels = li.querySelectorAll("[data-i18n]").filter(
    (el) => !["leapMonth", "gioRemove"].includes(el.getAttribute("data-i18n")) && !el.closest("button"),
  );
  assert.equal(labels.length, 1, `item needs one data-i18n label for its next date: "${norm(li.textContent)}"`);
  return labels[0];
}

/** Item `li` shows the entry, then a label in `lang`, then exactly the expected DD/MM/YYYY date. */
function assertItem(li, entry, expected, lang = "en") {
  assert.ok(li, `no list item for ${entry.name}`);
  const text = norm(li.textContent);
  assert.ok(text.includes(`${entry.name} — ${entry.day}/${entry.month}`), `item should still show the lunar entry, got "${text}"`);
  assert.deepEqual(text.match(/\d{1,2}\/\d{1,2}\/\d{4}/g), [expected], `next solar date of ${entry.name} in "${text}"`);
  const key = dateLabel(li).getAttribute("data-i18n");
  const label = norm(strings[lang][key] ?? "");
  assert.ok(label, `strings.${lang}.${key} is missing or empty`);
  assert.equal(norm(dateLabel(li).textContent), label, `date label in ${lang}`);
  const at = text.indexOf(label);
  assert.ok(at >= 0 && at < text.indexOf(expected), `label "${label}" must come before the date in "${text}"`);
  assert.match(text.slice(at + label.length, text.indexOf(expected)), /^[\s:–—-]*$/, `label must be right before the date in "${text}"`);
}

function assertList(document, entries, todayVn, lang = "en") {
  const shown = items(document);
  assert.equal(shown.length, entries.length, "number of list items");
  entries.forEach((e, i) => assertItem(shown[i], e, nextDate(e, todayVn), lang));
}

async function addViaForm(document, entry) {
  document.getElementById("gio-name").value = entry.name;
  document.getElementById("gio-day").value = String(entry.day);
  document.getElementById("gio-month").value = String(entry.month);
  document.getElementById("gio-leap").checked = entry.leap;
  document.getElementById("gio-form").dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
  await settle();
}

// ================================================================= DoD 1: date on page load
test("DoD1: the issue's giỗ (Ông Nội 15/7) shows its next solar date as DD/MM/YYYY", async () => {
  setNow("2026-12-10T09:00:00+07:00");
  const entry = g("Ông Nội", 15, 7);
  const { document } = await open([entry]);
  assert.equal(nextDate(entry, "2026-12-10"), "16/08/2027");
  assertItem(items(document)[0], entry, "16/08/2027");
});

test("DoD1: other values — several entries each show their own date, zero-padded, leap record included", async () => {
  setNow("2028-05-01T12:00:00+07:00");
  const entries = [g("Cụ Tám", 3, 1), g("Dì Út", 23, 12), g("Bác Hai", 10, 3, true), g("Chú Ba", 5, 11)];
  const { document } = await open(entries);
  assertList(document, entries, "2028-05-01");
  assertItem(items(document)[0], entries[0], "15/02/2029");
  assertItem(items(document)[2], entries[2], "23/04/2029");
  assert.ok(items(document)[2].querySelector('[data-i18n="leapMonth"]'), "leap mark is kept");
});

test("DoD1: today is the UTC+7 date — just after Vietnam midnight, yesterday's giỗ moves to next year", async () => {
  // 17:30 UTC on 16/08/2027 is already 17/08/2027 in Vietnam.
  setNow("2027-08-16T17:30:00Z");
  const entry = g("Ông Nội", 15, 7);
  const { document } = await open([entry]);
  assert.notEqual(nextDate(entry, "2027-08-17"), "16/08/2027");
  assertItem(items(document)[0], entry, nextDate(entry, "2027-08-17"));
});

test("DoD1: other values — a giỗ falling today in Vietnam shows today's date", async () => {
  // 00:10 on 08/02/2027 in Vietnam (3/1 lunar) is still 07/02 in UTC and in the visitor's zone.
  setNow("2027-02-08T00:10:00+07:00");
  const entry = g("Thầy", 3, 1);
  const { document } = await open([entry]);
  assertItem(items(document)[0], entry, "08/02/2027");
});

// ================================================================= DoD 2: day-30 fallback
test("DoD2: a day-30 giỗ whose next month has 29 days shows the day-29 date", async () => {
  setNow("2027-04-20T08:00:00+07:00");
  assert.equal(lunarToSolar(30, 3, 2027), null, "lunar month 3 of 2027 has only 29 days");
  const entry = g("Bà Nội", 30, 3);
  const { document } = await open([entry]);
  const s = lunarToSolar(29, 3, 2027);
  assert.deepEqual(s, { day: 5, month: 5, year: 2027 });
  assertItem(items(document)[0], entry, "05/05/2027");
});

test("DoD2: other values — month-12 and month-8 day-30 entries fall back, a real day 30 does not", async () => {
  setNow("2026-12-10T09:00:00+07:00");
  assert.equal(lunarToSolar(30, 12, 2026), null);
  assert.equal(lunarToSolar(30, 8, 2027), null);
  const entries = [g("Cô Sáu", 30, 12), g("Chị Hai", 30, 8, true), g("Anh Cả", 30, 10)];
  const { document } = await open(entries);
  assertList(document, entries, "2026-12-10");
  assertItem(items(document)[0], entries[0], "05/02/2027");
  assertItem(items(document)[1], entries[1], "29/09/2027");
  assertItem(items(document)[2], entries[2], "27/11/2027");
});

// ================================================================= DoD 3: adding through the form
test("DoD3: a giỗ added through the form shows its next date at once", async () => {
  setNow("2026-12-10T09:00:00+07:00");
  const { document } = await open([]);
  const entry = g("Ông Nội", 15, 7);
  await addViaForm(document, entry);
  assert.equal(items(document).length, 1);
  assertItem(items(document)[0], entry, "16/08/2027");
});

test("DoD3: other values — adding day-30 and leap entries to a list keeps every item's date", async () => {
  setNow("2027-03-01T09:00:00+07:00");
  const entries = [g("Mẹ", 5, 11)];
  const { document } = await open(entries, { language: "vi-VN" });
  for (const e of [g("Lê Văn Bình", 30, 5), g("U", 10, 3, true)]) {
    entries.push(e);
    await addViaForm(document, e);
    assertList(document, entries, "2027-03-01", "vi");
  }
  assertItem(items(document)[1], entries[1], "03/07/2027", "vi");
});

// ================================================================= DoD 4: language toggle
/** Every item uses the same label key, present in both locales, NFC and translated. */
function labelKey(document) {
  const keys = new Set(items(document).map((li) => dateLabel(li).getAttribute("data-i18n")));
  assert.equal(keys.size, 1, "one label key for the next date");
  const [key] = keys;
  for (const l of ["vi", "en"]) {
    assert.equal(typeof strings[l][key], "string", `strings.${l}.${key}`);
    assert.ok(strings[l][key].trim(), `strings.${l}.${key} is empty`);
    assert.equal(strings[l][key], strings[l][key].normalize("NFC"));
  }
  assert.notEqual(strings.vi[key], strings.en[key], "label differs between vi and en");
  return key;
}

test("DoD4: the language toggle switches the date label en -> vi -> en and keeps the date", async () => {
  setNow("2026-12-10T09:00:00+07:00");
  const entries = [g("Ông Nội", 15, 7)];
  const { document } = await open(entries);
  const toggle = document.getElementById("lang-toggle");
  const key = labelKey(document);
  assertList(document, entries, "2026-12-10", "en");
  toggle.click();
  await settle();
  assertList(document, entries, "2026-12-10", "vi");
  toggle.click();
  await settle();
  assertList(document, entries, "2026-12-10", "en");
  assert.equal(labelKey(document), key);
});

test("DoD4: other values — a Vietnamese visitor sees Vietnamese labels, also on added items, until toggled", async () => {
  setNow("2028-05-01T12:00:00+07:00");
  const entries = [g("Cậu Năm", 30, 4), g("Mợ", 18, 8, true)];
  const { document } = await open(entries, { language: "vi-VN" });
  labelKey(document);
  assertList(document, entries, "2028-05-01", "vi");
  document.getElementById("lang-toggle").click();
  await settle();
  entries.push(g("Thím Tư", 2, 2));
  await addViaForm(document, entries[2]);
  assertList(document, entries, "2028-05-01", "en");
});
