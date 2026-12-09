// Acceptance tests for issue #25 — download the giỗ list and presets as one .ics file (F-07, F-02).
// Page harness (tiny in-memory DOM) is the same as issue-20's; calendar.js is tested as a pure module.
// Same approach as issue-5: index.html and its scripts run against a small in-memory DOM
// (extended here with form controls, FormData, location.hash and history), so only observable
// behaviour is checked: what #gio-list shows, what location.hash becomes, which strings change.
import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const ROOT = new URL("../../", import.meta.url);
const INDEX_URL = new URL("index.html", ROOT);
const I18N_URL = new URL("i18n.js", ROOT);
const readIndex = () => readFileSync(INDEX_URL, "utf8");

// ---------------------------------------------------------------- dictionary access
async function loadStrings() {
  assert.ok(existsSync(fileURLToPath(I18N_URL)), "i18n.js must exist at the site root");
  const mod = await import(I18N_URL.href);
  const strings = mod.strings ?? mod.default?.strings ?? mod.default;
  assert.ok(strings && typeof strings === "object", "i18n.js must export a `strings` dictionary");
  assert.ok(strings.vi && typeof strings.vi === "object", 'strings must have a "vi" entry');
  assert.ok(strings.en && typeof strings.en === "object", 'strings must have an "en" entry');
  return strings;
}

function i18nKeysInHtml(html) {
  return [...html.matchAll(/\sdata-i18n\s*=\s*(?:"([^"]*)"|'([^']*)')/g)].map((m) => m[1] ?? m[2]);
}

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
const CAL_URL = new URL("calendar.js", ROOT);
const calendar = () => import(CAL_URL.href);
const share = () => import(new URL("share.js", ROOT).href);
const hashFor = async (list) => (await share()).encodeList(list);
const icsMod = () => import(new URL("ics.js", ROOT).href);
const gioMod = () => import(new URL("gio.js", ROOT).href);
const presetsMod = () => import(new URL("presets.js", ROOT).href);

const G = (name, day, month, leap = false) => ({ name, day, month, leap });
const uids = (evs) => evs.map((e) => e.uid);
const todayVn = () => new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);

// ================================================================= DoD 1: listEvents
test("listEvents: two giỗ + tet,ram → union of gio/tet/ram events, all >= from, unique UIDs", async () => {
  const { listEvents } = await calendar();
  const { gioEvents } = await gioMod();
  const { tetEvents, ramEvents } = await presetsMod();
  const from = "2026-03-01";
  const list = { gio: [G("Ông nội", 15, 7), G("Bà ngoại", 3, 2, true)], presets: ["tet", "ram"] };
  const evs = listEvents(list, { from, years: 3, lang: "vi" });
  assert.ok(Array.isArray(evs) && evs.length > 0);
  assert.ok(evs.every((e) => e.date >= from), "every event is dated >= from");
  assert.equal(new Set(uids(evs)).size, evs.length, "no duplicate UIDs");
  for (const g of list.gio) for (const e of gioEvents(g, { from, years: 3 }))
    assert.ok(uids(evs).includes(e.uid), `contains giỗ event ${e.uid}`);
  assert.ok(evs.some((e) => e.uid.startsWith("tet-")), "has tet events");
  assert.ok(evs.some((e) => e.uid.startsWith("ram-")), "has ram events");
  const tetKnown = new Set(); const ramKnown = new Set();
  for (let y = 2025; y <= 2031; y++) { tetEvents(y, "vi").forEach((e) => tetKnown.add(e.uid)); ramEvents(y, { lang: "vi" }).forEach((e) => ramKnown.add(e.uid)); }
  for (const e of evs.filter((e) => e.uid.startsWith("tet-"))) assert.ok(tetKnown.has(e.uid), `tet event ${e.uid} comes from presets.tetEvents`);
  for (const e of evs.filter((e) => e.uid.startsWith("ram-"))) assert.ok(ramKnown.has(e.uid), `ram event ${e.uid} comes from presets.ramEvents`);
  for (const e of evs) assert.match(e.date, /^\d{4}-\d{2}-\d{2}$/);
});

test("listEvents: the span covers `years` years — giỗ yields exactly `years` events per record", async () => {
  const { listEvents } = await calendar();
  const evs = listEvents({ gio: [G("Cụ Tám", 9, 4)], presets: [] }, { from: "2030-06-15", years: 4 });
  assert.equal(evs.length, 4);
  assert.ok(evs.every((e) => e.date >= "2030-06-15"));
  const years = evs.map((e) => Number(e.date.slice(0, 4)));
  assert.ok(Math.max(...years) - Math.min(...years) <= 4);
});

test("listEvents: default years is 10 (giỗ only)", async () => {
  const { listEvents } = await calendar();
  const evs = listEvents({ gio: [G("Dì Út", 22, 10)], presets: [] }, { from: "2027-01-01" });
  assert.equal(evs.length, 10);
});

test("listEvents: presets only — tet alone has no ram events and vice versa; dates >= from", async () => {
  const { listEvents } = await calendar();
  const from = "2028-05-20";
  const tet = listEvents({ gio: [], presets: ["tet"] }, { from, years: 2 });
  assert.ok(tet.length > 0 && tet.every((e) => e.uid.startsWith("tet-") && e.date >= from));
  const ram = listEvents({ gio: [], presets: ["ram"] }, { from, years: 2 });
  assert.ok(ram.length > 0 && ram.every((e) => e.uid.startsWith("ram-") && e.date >= from));
  assert.equal(new Set(uids(ram)).size, ram.length);
  // ram over ~2 years: roughly 2 rằm + 2 mùng 1 per month
  assert.ok(ram.length >= 40, `expected ~48 ram events for 2 years, got ${ram.length}`);
});

test("listEvents: duplicated presets and duplicated giỗ never produce duplicate UIDs", async () => {
  const { listEvents } = await calendar();
  const evs = listEvents({ gio: [G("Ông", 1, 1), G("Ông", 1, 1)], presets: ["tet", "tet", "ram", "ram"] }, { from: "2026-01-01", years: 3 });
  assert.equal(new Set(uids(evs)).size, evs.length);
});

test("listEvents: lang changes summaries but not UIDs", async () => {
  const { listEvents } = await calendar();
  const l = { gio: [], presets: ["tet"] };
  const vi = listEvents(l, { from: "2026-01-01", years: 2, lang: "vi" });
  const en = listEvents(l, { from: "2026-01-01", years: 2, lang: "en" });
  assert.deepEqual(uids(vi), uids(en));
  assert.notDeepEqual(vi.map((e) => e.summary), en.map((e) => e.summary));
});

test("listEvents: empty list → empty array", async () => {
  const { listEvents } = await calendar();
  assert.deepEqual(listEvents({ gio: [], presets: [] }, { from: "2026-01-01" }), []);
});

test("listEvents: output feeds buildIcs and yields a VCALENDAR with one VEVENT per event", async () => {
  const { listEvents } = await calendar();
  const { buildIcs } = await icsMod();
  const evs = listEvents({ gio: [G("Ông nội", 15, 7)], presets: ["tet"] }, { from: "2026-01-01", years: 2 });
  const ics = buildIcs(evs);
  assert.equal(ics.match(/BEGIN:VEVENT/g).length, evs.length);
});

// ================================================================= DoD 2: unknown preset
test("listEvents: unknown preset id 'foo' is ignored without throwing", async () => {
  const { listEvents } = await calendar();
  const base = listEvents({ gio: [G("Ông nội", 15, 7)], presets: ["tet"] }, { from: "2026-01-01", years: 2 });
  let withFoo;
  assert.doesNotThrow(() => { withFoo = listEvents({ gio: [G("Ông nội", 15, 7)], presets: ["foo", "tet"] }, { from: "2026-01-01", years: 2 }); });
  assert.deepEqual(withFoo, base);
});

test("listEvents: only unknown presets (other ids, odd values) → just the giỗ events, no throw", async () => {
  const { listEvents } = await calendar();
  const only = listEvents({ gio: [G("Cô Năm", 5, 5)], presets: [] }, { from: "2026-01-01", years: 2 });
  for (const bad of [["bar"], ["", "TET", "__proto__", "constructor"], ["vu-lan-x"]]) {
    let r;
    assert.doesNotThrow(() => { r = listEvents({ gio: [G("Cô Năm", 5, 5)], presets: bad }, { from: "2026-01-01", years: 2 }); });
    assert.deepEqual(r, only);
  }
  assert.deepEqual(listEvents({ gio: [], presets: ["foo"] }, { from: "2026-01-01" }), []);
});

// ================================================================= DoD 3: page download
function stubDownload() {
  const rec = { blobs: [], urls: [], clicks: [], network: [], revoked: [] };
  const origCreate = URL.createObjectURL, origRevoke = URL.revokeObjectURL;
  let n = 0;
  URL.createObjectURL = (b) => { rec.blobs.push(b); const u = `blob:amlich/${++n}`; rec.urls.push(u); return u; };
  URL.revokeObjectURL = (u) => { rec.revoked.push(u); };
  const origClick = Element.prototype.click;
  Element.prototype.click = function () {
    if (this.localName === "a") rec.clicks.push({ href: this.getAttribute("href"), download: this.getAttribute("download") });
    return origClick.call(this);
  };
  const origDispatch = Element.prototype.dispatchEvent;
  Element.prototype.dispatchEvent = function (ev) {
    if (this.localName === "a" && ev?.type === "click") rec.clicks.push({ href: this.getAttribute("href"), download: this.getAttribute("download") });
    return origDispatch.call(this, ev);
  };
  const origFetch = globalThis.fetch, origXhr = globalThis.XMLHttpRequest;
  globalThis.fetch = (...a) => { rec.network.push(["fetch", a[0]]); return Promise.reject(new Error("no network")); };
  globalThis.XMLHttpRequest = class { constructor() { rec.network.push(["xhr"]); } open() { rec.network.push(["xhr-open"]); } send() {} };
  rec.restore = () => {
    URL.createObjectURL = origCreate; URL.revokeObjectURL = origRevoke;
    Element.prototype.click = origClick; Element.prototype.dispatchEvent = origDispatch;
    globalThis.fetch = origFetch; globalThis.XMLHttpRequest = origXhr;
  };
  return rec;
}

function downloadButton(document) {
  const btn = document.querySelectorAll("button").find((b) => /download/i.test(b.getAttribute("data-i18n") ?? ""));
  assert.ok(btn, 'index.html needs a <button> whose data-i18n key contains "download"');
  return btn;
}

async function withPage(opts, fn) {
  const rec = stubDownload();
  try {
    const page = await loadPage(opts);
    return await fn({ ...page, rec });
  } finally { rec.restore(); }
}

const blobText = async (b) => (typeof b.text === "function" ? b.text() : String(b));

test("i18n: the download button's key exists in vi and en with non-empty, different text", async () => {
  const strings = await loadStrings();
  const key = i18nKeysInHtml(readIndex()).find((k) => /download/i.test(k));
  assert.ok(key, 'index.html needs a data-i18n key containing "download"');
  for (const l of ["vi", "en"]) assert.ok(typeof strings[l][key] === "string" && strings[l][key].trim(), `${l}.${key}`);
  assert.notEqual(strings.vi[key], strings.en[key]);
});

test("page: clicking download saves amlich.ics via a Blob link containing the list's events", async () => {
  const { listEvents } = await calendar();
  const list = { gio: [G("Ông nội", 15, 7), G("Bà ngoại", 3, 2, true)], presets: ["tet", "ram"] };
  await withPage({ hash: "#" + (await hashFor(list)) }, async ({ document, rec }) => {
    const btn = downloadButton(document);
    assert.equal(btn.disabled, false);
    btn.click();
    await tick();
    assert.equal(rec.blobs.length, 1, "exactly one Blob is created");
    assert.ok(rec.clicks.length >= 1, "an <a> link is clicked");
    assert.equal(rec.clicks.at(-1).download, "amlich.ics");
    assert.ok(rec.urls.includes(rec.clicks.at(-1).href), "link href is the blob URL");
    const text = await blobText(rec.blobs[0]);
    assert.match(text, /^BEGIN:VCALENDAR/);
    assert.match(text, /END:VCALENDAR\s*$/);
    const expected = listEvents(list, { from: todayVn(), lang: "vi" });
    assert.equal(text.match(/BEGIN:VEVENT/g).length, expected.length);
    for (const e of expected.slice(0, 5)) assert.ok(text.includes(`UID:${e.uid}`), `contains ${e.uid}`);
    assert.deepEqual(rec.network, [], "no network call");
  });
});

test("page: a different list (single giỗ, no presets) downloads only that giỗ's events", async () => {
  const list = { gio: [G("Chú Ba", 9, 4, true)], presets: [] };
  await withPage({ hash: "#" + (await hashFor(list)), language: "vi-VN" }, async ({ document, rec }) => {
    downloadButton(document).click();
    await tick();
    assert.equal(rec.blobs.length, 1);
    const text = await blobText(rec.blobs[0]);
    assert.equal(text.match(/BEGIN:VEVENT/g).length, 10);
    assert.ok(!/UID:tet-/.test(text) && !/UID:ram-/.test(text));
    assert.match(text, /Chú Ba/);
    assert.equal(rec.clicks.at(-1).download, "amlich.ics");
    assert.deepEqual(rec.network, []);
  });
});

test("page: downloaded events start no earlier than today in UTC+7", async () => {
  const list = { gio: [G("Ông nội", 15, 7)], presets: ["ram"] };
  await withPage({ hash: "#" + (await hashFor(list)) }, async ({ document, rec }) => {
    const before = todayVn();
    downloadButton(document).click();
    await tick();
    const text = await blobText(rec.blobs[0]);
    const dates = [...text.matchAll(/DTSTART;VALUE=DATE:(\d{8})/g)].map((m) => m[1]);
    assert.ok(dates.length > 0, "has DTSTART;VALUE=DATE lines");
    const min = before.replace(/-/g, "");
    assert.ok(dates.every((d) => d >= min), `all dates >= ${min}`);
  });
});

test("page: giỗ added through the form are included in the download", async () => {
  await withPage({}, async ({ document, rec }) => {
    const form = document.getElementById("gio-form");
    const set = (id, v) => { document.getElementById(id).value = v; };
    set("gio-name", "Bác Hai"); set("gio-day", "12"); set("gio-month", "6");
    form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    await tick();
    const btn = downloadButton(document);
    assert.equal(btn.disabled, false, "enabled once the list is non-empty");
    btn.click();
    await tick();
    assert.match(await blobText(rec.blobs[0]), /Bác Hai/);
  });
});

test("page: index.html and its scripts contain no fetch/XMLHttpRequest", () => {
  for (const f of ["index.html", "app.js", "calendar.js"]) {
    const p = new URL(f, ROOT);
    if (!existsSync(fileURLToPath(p))) { assert.equal(f, "calendar.js", "only calendar.js may be missing"); assert.fail("calendar.js must exist"); }
    assert.doesNotMatch(readFileSync(p, "utf8"), /\bfetch\s*\(|XMLHttpRequest/);
  }
});

// ================================================================= DoD 4: empty list
test("page: empty list → download button is disabled", async () => {
  await withPage({}, async ({ document, rec }) => {
    assert.equal(downloadButton(document).disabled, true);
    downloadButton(document).click();
    await tick();
    assert.equal(rec.blobs.length, 0, "no file is produced");
  });
});

test("page: unusable hash (garbage) behaves as an empty list → disabled", async () => {
  await withPage({ hash: "#v1.%%%not-valid" }, async ({ document }) => {
    assert.equal(downloadButton(document).disabled, true);
  });
});

test("page: a list with only a preset enables the button", async () => {
  const list = { gio: [], presets: ["tet"] };
  await withPage({ hash: "#" + (await hashFor(list)) }, async ({ document }) => {
    assert.equal(downloadButton(document).disabled, false);
  });
});
