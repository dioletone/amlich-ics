// Acceptance tests for issue #9 — solar -> lunar conversion and today's lunar date (F-01, partial).
// Public interface under test:
//   amlich.js (ES module at the site root) exporting solarToLunar(dd, mm, yyyy) -> { day, month, year, leap }
//   (Ho Ngoc Duc algorithm, UTC+7), and index.html showing today's lunar date in #today-lunar.
// Expected values come from the Ho Ngoc Duc algorithm at UTC+7 (Vietnamese calendar), not the Chinese one.
import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { register } from "node:module";
import vm from "node:vm";

const ROOT = new URL("../../", import.meta.url);
const INDEX_URL = new URL("index.html", ROOT);
const AMLICH_URL = new URL("amlich.js", ROOT);
const readIndex = () => readFileSync(INDEX_URL, "utf8");

async function loadAmlich() {
  assert.ok(existsSync(fileURLToPath(AMLICH_URL)), "amlich.js must exist at the site root");
  const mod = await import(AMLICH_URL.href);
  assert.equal(typeof mod.solarToLunar, "function", "amlich.js must export solarToLunar");
  return mod.solarToLunar;
}

function check(solarToLunar, [dd, mm, yyyy], expected) {
  const got = solarToLunar(dd, mm, yyyy);
  assert.ok(got && typeof got === "object", `solarToLunar(${dd}, ${mm}, ${yyyy}) must return an object`);
  assert.deepEqual(
    { day: got.day, month: got.month, year: got.year, leap: got.leap },
    expected,
    `solarToLunar(${dd}, ${mm}, ${yyyy})`,
  );
}
const L = (day, month, year, leap = false) => ({ day, month, year, leap });

// ================================================================= Tết (mùng 1 tháng Giêng)
test("Tết: 2024-02-10, 2025-01-29, 2026-02-17 are 1/1 (not leap) of lunar 2024, 2025, 2026", async () => {
  const s2l = await loadAmlich();
  check(s2l, [10, 2, 2024], L(1, 1, 2024));
  check(s2l, [29, 1, 2025], L(1, 1, 2025));
  check(s2l, [17, 2, 2026], L(1, 1, 2026));
});

test("Tết (dates not in the issue): 2027-02-06 is 1/1/2027; the day before Tết belongs to month 12 of the previous lunar year", async () => {
  const s2l = await loadAmlich();
  check(s2l, [6, 2, 2027], L(1, 1, 2027));
  check(s2l, [9, 2, 2024], L(30, 12, 2023)); // giao thừa, 30-day month 12
  check(s2l, [28, 1, 2025], L(29, 12, 2024)); // giao thừa, 29-day month 12
  check(s2l, [1, 1, 2000], L(25, 11, 1999)); // solar new year still in lunar 1999
});

// ================================================================= VN / CN divergence
test("VN/CN divergence 1985: 1985-01-21 is Vietnamese Tết 1/1/1985; 1985-02-20 (Chinese Tết) is 1/2", async () => {
  const s2l = await loadAmlich();
  check(s2l, [21, 1, 1985], L(1, 1, 1985));
  check(s2l, [20, 2, 1985], L(1, 2, 1985));
});

test("VN/CN divergence (years not in the issue): Tết 1968 is 1968-01-29 and Tết 2007 is 2007-02-17 (UTC+7)", async () => {
  const s2l = await loadAmlich();
  check(s2l, [29, 1, 1968], L(1, 1, 1968));
  check(s2l, [30, 1, 1968], L(2, 1, 1968));
  check(s2l, [17, 2, 2007], L(1, 1, 2007));
  check(s2l, [18, 2, 2007], L(2, 1, 2007));
});

// ================================================================= leap months
test("Leap month 2 of 2023: 2023-03-22 is 1/2 leap; its last day and the next regular month are right", async () => {
  const s2l = await loadAmlich();
  check(s2l, [22, 3, 2023], L(1, 2, 2023, true));
  check(s2l, [19, 4, 2023], L(29, 2, 2023, true));
  check(s2l, [20, 4, 2023], L(1, 3, 2023, false));
  check(s2l, [19, 2, 2023], L(29, 1, 2023, false));
});

test("Leap months not in the issue: 4/2020, 6/2025 and 11/2033 are flagged leap, neighbours are not", async () => {
  const s2l = await loadAmlich();
  check(s2l, [23, 5, 2020], L(1, 4, 2020, true));
  check(s2l, [20, 6, 2020], L(29, 4, 2020, true));
  check(s2l, [21, 6, 2020], L(1, 5, 2020, false));
  check(s2l, [25, 7, 2025], L(1, 6, 2025, true));
  check(s2l, [22, 8, 2025], L(29, 6, 2025, true));
  check(s2l, [22, 12, 2033], L(1, 11, 2033, true));
  check(s2l, [20, 1, 2034], L(1, 12, 2033, false));
});

// ================================================================= rằm
test("Rằm tháng 8: 2024-09-17 is 15/8/2024, not leap", async () => {
  const s2l = await loadAmlich();
  check(s2l, [17, 9, 2024], L(15, 8, 2024));
});

test("Rằm (dates not in the issue): Trung Thu 2025-10-06 is 15/8/2025; 2026-12-09 is 1/11/2026", async () => {
  const s2l = await loadAmlich();
  check(s2l, [6, 10, 2025], L(15, 8, 2025));
  check(s2l, [9, 12, 2026], L(1, 11, 2026));
  check(s2l, [31, 12, 2100], L(1, 12, 2100));
});

// ================================================================= property: continuity
test("Property: over 2019-2027 each solar day advances the lunar date by one day or starts a new 29/30-day month", async () => {
  const s2l = await loadAmlich();
  const day = 86400000;
  let prev = null;
  let leapMonths = 0;
  for (let t = Date.UTC(2019, 0, 1); t <= Date.UTC(2027, 11, 31); t += day) {
    const d = new Date(t);
    const cur = s2l(d.getUTCDate(), d.getUTCMonth() + 1, d.getUTCFullYear());
    const at = d.toISOString().slice(0, 10);
    assert.ok(Number.isInteger(cur.day) && cur.day >= 1 && cur.day <= 30, `${at}: day out of range`);
    assert.ok(Number.isInteger(cur.month) && cur.month >= 1 && cur.month <= 12, `${at}: month out of range`);
    assert.equal(typeof cur.leap, "boolean", `${at}: leap must be a boolean`);
    if (prev) {
      if (cur.day === prev.day + 1) {
        assert.deepEqual([cur.month, cur.year, cur.leap], [prev.month, prev.year, prev.leap], `${at}: same month continues`);
      } else {
        assert.equal(cur.day, 1, `${at}: lunar day must advance by 1 or restart at 1`);
        assert.ok(prev.day === 29 || prev.day === 30, `${at}: a lunar month has 29 or 30 days, got ${prev.day}`);
        if (cur.leap) {
          leapMonths++;
          assert.deepEqual([cur.month, cur.year], [prev.month, prev.year], `${at}: a leap month repeats the previous month`);
        } else if (prev.month === 12) {
          assert.deepEqual([cur.month, cur.year], [1, prev.year + 1], `${at}: month 12 is followed by 1/1 of the next year`);
        } else {
          assert.deepEqual([cur.month, cur.year], [prev.month + 1, prev.year], `${at}: next regular month`);
        }
      }
    }
    prev = cur;
  }
  assert.equal(leapMonths, 3, "2019-2027 has exactly three leap months (4/2020, 2/2023, 6/2025)");
});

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
  constructor(type, init = {}) { this.type = type; this.bubbles = !!init.bubbles; this.defaultPrevented = false; this.target = null; }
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
// Every module the page imports (directly or transitively) is re-evaluated on each page load:
// a resolve hook copies the "?page=N" marker from the importing module to its local imports.
register(
  "data:text/javascript," +
    encodeURIComponent(`export async function resolve(spec, ctx, next) {
      const r = await next(spec, ctx);
      const m = ctx.parentURL && /[?&]page=(\\d+)/.exec(ctx.parentURL);
      if (m && r.url.startsWith("file:") && !/[?&]page=/.test(r.url)) r.url += (r.url.includes("?") ? "&" : "?") + "page=" + m[1];
      return r;
    }`),
);

let winListeners = {};
let bust = 0;
const GLOBALS = ["window", "self", "document", "navigator", "localStorage", "location", "Event", "CustomEvent", "HTMLElement", "Element", "Node", "requestAnimationFrame", "addEventListener", "removeEventListener", "dispatchEvent", "matchMedia", "Date"];
let saved = null;

function makeStorage() {
  const m = new Map();
  return {
    getItem: (k) => (m.has(String(k)) ? m.get(String(k)) : null),
    setItem: (k, v) => void m.set(String(k), String(v)),
    removeItem: (k) => void m.delete(String(k)),
    clear: () => m.clear(),
    key: (i) => [...m.keys()][i] ?? null,
    get length() { return m.size; },
  };
}

/** A Date whose "now" is frozen at `nowMs`; all other uses behave like the real Date. */
function frozenDate(nowMs) {
  const Real = saved?.Date?.value ?? Date;
  class FrozenDate extends Real {
    constructor(...args) { if (args.length === 0) super(nowMs); else super(...args); }
    static now() { return nowMs; }
  }
  return FrozenDate;
}

function installGlobals({ language, document, nowMs }) {
  if (!saved) saved = Object.fromEntries(GLOBALS.map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
  winListeners = {};
  const def = (k, v) => Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true });
  def("window", globalThis); def("self", globalThis);
  def("document", document); def("navigator", { language, languages: [language], userAgent: "node-acceptance" });
  def("localStorage", makeStorage());
  def("location", { href: INDEX_URL.href, hash: "", search: "", pathname: "/index.html", origin: "null" });
  def("Event", Event); def("CustomEvent", class extends Event { constructor(t, i = {}) { super(t, i); this.detail = i.detail; } });
  def("HTMLElement", Element); def("Element", Element); def("Node", Node);
  def("requestAnimationFrame", (fn) => setTimeout(fn, 0));
  def("matchMedia", () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  def("addEventListener", (t, fn) => (winListeners[t] ??= []).push(fn));
  def("removeEventListener", (t, fn) => { winListeners[t] = (winListeners[t] ?? []).filter((f) => f !== fn); });
  def("dispatchEvent", (ev) => { for (const fn of [...(winListeners[ev.type] ?? [])]) fn.call(globalThis, ev); return true; });
  def("Date", frozenDate(nowMs));
}

afterEach(() => {
  if (!saved) return;
  for (const [k, d] of Object.entries(saved)) d ? Object.defineProperty(globalThis, k, d) : delete globalThis[k];
  saved = null;
});

const tick = () => new Promise((r) => setTimeout(r, 5));

/**
 * Open index.html as a visitor would on the solar date y-m-d. "Now" is frozen at 12:00 UTC that day,
 * which is the same calendar date in Vietnam (19:00 UTC+7) and in any machine time zone from UTC-11 to UTC+11.
 */
async function loadPageOn(y, m, d, { language = "vi-VN" } = {}) {
  const document = new Document(readIndex());
  installGlobals({ language, document, nowMs: Date.UTC(y, m - 1, d, 12) });
  for (const s of document.querySelectorAll("script")) {
    const src = s.getAttribute("src");
    const isModule = s.getAttribute("type") === "module";
    if (src) {
      const url = new URL(src, INDEX_URL);
      assert.equal(url.protocol, "file:", `script ${src} must be local`);
      if (isModule) await import(`${url.href}?page=${++bust}`);
      else vm.runInThisContext(readFileSync(url, "utf8"), { filename: fileURLToPath(url) });
    } else if (s.textContent.trim() && (!s.getAttribute("type") || isModule || /javascript/.test(s.getAttribute("type")))) {
      if (isModule) {
        const n = ++bust;
        const code = s.textContent.replace(/(\bfrom\s*|\bimport\s*\(?\s*)(["'])(\.{1,2}\/[^"']+)\2/g,
          (_, kw, q, p) => `${kw}${q}${new URL(p, INDEX_URL).href}?page=${n}${q}`);
        await import(`data:text/javascript;charset=utf-8,${encodeURIComponent(code + `\n//${n}`)}`);
      } else vm.runInThisContext(s.textContent);
    }
  }
  document.readyState = "interactive";
  document.dispatchEvent(new Event("DOMContentLoaded", { bubbles: true }));
  document.readyState = "complete";
  globalThis.dispatchEvent(new Event("load"));
  await tick();
  return document;
}

const LEAP_MARK = /nhuận|leap/i;

/** The element's text must show day, month and year of the lunar date, in that order. */
function assertShowsLunar(document, { day, month, year, leap }) {
  const el = document.getElementById("today-lunar");
  assert.ok(el, "index.html must have an element with id today-lunar");
  const text = el.textContent.replace(/\s+/g, " ").trim();
  const nums = (text.match(/\d+/g) ?? []).map(Number);
  const want = [day, month, year];
  let i = 0;
  for (const n of nums) if (i < want.length && n === want[i]) i++;
  assert.equal(i, 3, `#today-lunar should show lunar ${day}/${month}/${year} (day, month, year in order), got "${text}"`);
  if (leap) assert.match(text, LEAP_MARK, `#today-lunar should mark the leap month ("nhuận"/"leap"), got "${text}"`);
  else assert.doesNotMatch(text, LEAP_MARK, `#today-lunar must not mark a regular month as leap, got "${text}"`);
}

// ================================================================= page: today's lunar date
test("Page: amlich.js is loaded from index.html through a local module script", () => {
  const html = readIndex();
  assert.match(html, /<script[^>]*type\s*=\s*["']?module/i, "index.html must use a module script");
  assert.match(html, /id\s*=\s*["']?today-lunar\b/, "index.html must contain the #today-lunar element");
});

test("Page: opened on 2024-09-17 (Vietnamese page), #today-lunar shows 15/8/2024 without a leap marker", async () => {
  const document = await loadPageOn(2024, 9, 17);
  assertShowsLunar(document, L(15, 8, 2024));
});

test("Page: opened on 2026-12-09 (English page), #today-lunar shows 1/11/2026 without a leap marker", async () => {
  const document = await loadPageOn(2026, 12, 9, { language: "en-US" });
  assertShowsLunar(document, L(1, 11, 2026));
});

test("Page: opened on 2023-04-01 (in leap month 2), #today-lunar shows 11/2/2023 with a leap marker", async () => {
  const document = await loadPageOn(2023, 4, 1);
  assertShowsLunar(document, L(11, 2, 2023, true));
});

test("Page: opened on 2025-08-22 (last day of leap month 6, English page), #today-lunar shows 29/6/2025 with a leap marker", async () => {
  const document = await loadPageOn(2025, 8, 22, { language: "en-US" });
  assertShowsLunar(document, L(29, 6, 2025, true));
});

test("Page: two visits on different days show different lunar dates (the date is computed, not hard-coded)", async () => {
  const a = await loadPageOn(2025, 1, 29);
  assertShowsLunar(a, L(1, 1, 2025));
  const b = await loadPageOn(2025, 1, 28);
  assertShowsLunar(b, L(29, 12, 2024));
});

// ================================================================= Do-NOT
test("Do-NOT: <title> and the <main> landmark stay; no external scripts", () => {
  const html = readIndex();
  assert.match(html, /<title>[^<]+<\/title>/);
  assert.match(html, /<main>/);
  assert.doesNotMatch(html, /<script[^>]+src\s*=\s*["']?(https?:)?\/\//i, "no external scripts");
});
