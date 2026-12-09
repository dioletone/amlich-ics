// Acceptance tests for issue #20 — giỗ entry form that keeps the list in the URL hash (F-08).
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
const SHARE_URL = new URL("share.js", ROOT);
const share = () => import(SHARE_URL.href);
const hashFor = async (list) => { const { encodeList } = await share(); return encodeList(list); };
const bare = (h) => String(h ?? "").replace(/^#/, "");
const norm = (s) => s.replace(/\s+/g, " ").trim();
const lines = (document) => {
  const list = document.getElementById("gio-list");
  assert.ok(list, "index.html must contain an element with id gio-list");
  return list.querySelectorAll("li");
};
const asText = (li) => norm(li.textContent);
const LEAP = /nhuận|leap/i;

function formControls(document) {
  const form = document.querySelector("form");
  assert.ok(form, "index.html must contain a <form> for giỗ entries");
  const ctrls = form.querySelectorAll("input, select, textarea");
  const attrsOf = (c) => [c.id, c.getAttribute("name"), c.getAttribute("autocomplete")].join(" ");
  const leap = ctrls.find((c) => c.type === "checkbox");
  assert.ok(leap, "form needs a leap-month checkbox");
  const others = ctrls.filter((c) => c !== leap && !["submit", "button", "hidden"].includes(c.type));
  const day = others.find((c) => /day|ngay|ngày/i.test(attrsOf(c)));
  const month = others.find((c) => /month|thang|tháng/i.test(attrsOf(c)));
  const numeric = others.filter((c) => c.localName === "select" || c.type === "number");
  const name = others.find((c) => c.localName === "textarea" || (c.localName === "input" && c.type !== "number")) ?? others[0];
  const d = day ?? numeric[0];
  const m = month ?? numeric[1];
  assert.ok(name && d && m && d !== m, "form needs name, lunar day and lunar month controls");
  return { form, name, day: d, month: m, leap, all: ctrls };
}

function submitEntry(document, { name, day, month, leap = false }) {
  const f = formControls(document);
  f.name.value = name;
  f.day.value = String(day);
  f.month.value = String(month);
  f.leap.checked = leap;
  const ev = new Event("submit", { bubbles: true, cancelable: true });
  f.form.dispatchEvent(ev);
}
const tick2 = () => new Promise((r) => setTimeout(r, 10));

// ================================================================= DoD 1: submit adds entry + updates hash
test("DoD1: submitting the form lists the entry in #gio-list and sets location.hash to encodeList", async () => {
  const { document, location } = await loadPage();
  assert.equal(lines(document).length, 0, "list starts empty");
  submitEntry(document, { name: "Ông nội", day: 15, month: 7, leap: false });
  await tick2();
  const items = lines(document);
  assert.equal(items.length, 1);
  assert.match(asText(items[0]), /Ông nội/);
  assert.match(asText(items[0]), /\b15\D+7\b/);
  assert.doesNotMatch(asText(items[0]), LEAP);
  assert.equal(bare(location.hash), await hashFor({ gio: [{ name: "Ông nội", day: 15, month: 7, leap: false }], presets: [] }));
});

test("DoD1: a leap-month entry (other values) shows a leap marker and is encoded with leap:true", async () => {
  const { document, location } = await loadPage();
  submitEntry(document, { name: "Bà ngoại", day: 30, month: 12, leap: true });
  await tick2();
  const items = lines(document);
  assert.equal(items.length, 1);
  assert.match(asText(items[0]), /Bà ngoại/);
  assert.match(asText(items[0]), /\b30\D+12\b/);
  assert.match(asText(items[0]), LEAP);
  assert.equal(bare(location.hash), await hashFor({ gio: [{ name: "Bà ngoại", day: 30, month: 12, leap: true }], presets: [] }));
});

test("DoD1: several submissions accumulate in order and the hash holds all of them", async () => {
  const { document, location } = await loadPage();
  const entries = [
    { name: "Cụ Tám", day: 1, month: 1, leap: false },
    { name: "Chú Ba", day: 9, month: 4, leap: true },
    { name: "Dì Út", day: 22, month: 10, leap: false },
  ];
  for (const e of entries) { submitEntry(document, e); await tick2(); }
  const items = lines(document);
  assert.equal(items.length, 3);
  entries.forEach((e, i) => assert.match(asText(items[i]), new RegExp(e.name)));
  assert.equal(bare(location.hash), await hashFor({ gio: entries, presets: [] }));
});

test("DoD1: adding to a page opened with a hash keeps existing entries and presets", async () => {
  const start = { gio: [{ name: "Ông cố", day: 3, month: 3, leap: false }], presets: ["tet"] };
  const { document, location } = await loadPage({ hash: "#" + (await hashFor(start)) });
  submitEntry(document, { name: "Bác Hai", day: 12, month: 6, leap: false });
  await tick2();
  assert.equal(lines(document).length, 2);
  assert.equal(
    bare(location.hash),
    await hashFor({ gio: [...start.gio, { name: "Bác Hai", day: 12, month: 6, leap: false }], presets: ["tet"] }),
  );
});

test("DoD1: day and month are stored as numbers (not strings) in the hash", async () => {
  const { decodeList } = await share();
  const { document, location } = await loadPage();
  submitEntry(document, { name: "Anh Cả", day: 7, month: 2, leap: false });
  await tick2();
  const decoded = decodeList(bare(location.hash));
  assert.deepEqual(decoded.gio, [{ name: "Anh Cả", day: 7, month: 2, leap: false }]);
});

// ================================================================= DoD 2: load from hash
test("DoD2: opening a hash with two giỗ lists both names with day/month and a leap marker only where leap", async () => {
  const gio = [
    { name: "Ông nội", day: 15, month: 7, leap: false },
    { name: "Bà nội", day: 2, month: 11, leap: true },
  ];
  const { document } = await loadPage({ hash: "#" + (await hashFor({ gio, presets: [] })) });
  const items = lines(document);
  assert.equal(items.length, 2);
  assert.match(asText(items[0]), /Ông nội/);
  assert.match(asText(items[0]), /\b15\D+7\b/);
  assert.doesNotMatch(asText(items[0]), LEAP);
  assert.match(asText(items[1]), /Bà nội/);
  assert.match(asText(items[1]), /\b2\D+11\b/);
  assert.match(asText(items[1]), LEAP);
});

test("DoD2: three different entries from a hash (unicode name, boundary values) all render", async () => {
  const gio = [
    { name: "Nguyễn Thị Hồng", day: 30, month: 12, leap: false },
    { name: "Lê Văn A", day: 1, month: 1, leap: true },
    { name: "Mẹ", day: 14, month: 5, leap: false },
  ];
  const { document } = await loadPage({ hash: "#" + (await hashFor({ gio, presets: [] })) });
  const items = lines(document);
  assert.equal(items.length, 3);
  gio.forEach((g, i) => {
    assert.match(asText(items[i]), new RegExp(g.name));
    assert.match(asText(items[i]), new RegExp(`\\b${g.day}\\D+${g.month}\\b`));
    assert.equal(LEAP.test(asText(items[i])), g.leap);
  });
});

test("DoD2: an entry added through the form survives a reload from the resulting hash", async () => {
  const first = await loadPage();
  submitEntry(first.document, { name: "Cô Sáu", day: 18, month: 8, leap: true });
  await tick2();
  const second = await loadPage({ hash: first.location.hash });
  const items = lines(second.document);
  assert.equal(items.length, 1);
  assert.match(asText(items[0]), /Cô Sáu/);
  assert.match(asText(items[0]), LEAP);
});

// ================================================================= DoD 3: names are text only
test("DoD3: a name with markup from the hash is shown as literal text, creating no element", async () => {
  const name = "<img src=x onerror=alert(1)>";
  const { document } = await loadPage({ hash: "#" + (await hashFor({ gio: [{ name, day: 5, month: 5, leap: false }], presets: [] })) });
  const list = document.getElementById("gio-list");
  assert.ok(list);
  assert.equal(lines(document).length, 1);
  assert.ok(list.textContent.includes(name), "the markup must appear verbatim as text");
  assert.equal(list.querySelectorAll("img, script").length, 0);
  assert.equal(document.querySelectorAll("img").length, 0);
});

test("DoD3: a name with markup typed into the form is also plain text", async () => {
  const name = `<b>bold</b><script>alert("x")</script>`;
  const { document } = await loadPage();
  submitEntry(document, { name, day: 10, month: 10, leap: false });
  await tick2();
  const list = document.getElementById("gio-list");
  assert.ok(list.textContent.includes(name));
  assert.equal(list.querySelectorAll("b, script").length, 0);
  assert.equal(document.querySelectorAll("script").filter((s) => s.textContent.includes("alert")).length, 0);
});

// ================================================================= DoD 4: malformed hash
for (const [label, hash] of [
  ["garbage text", "#hello-world"],
  ["unknown version prefix", "#v9.e30"],
  ["valid prefix, invalid base64url", "#v1.%%%not*base64"],
  ["valid prefix, JSON of the wrong shape", "#v1." + Buffer.from('{"gio":"x"}').toString("base64url")],
  ["only the prefix", "#v1."],
  ["empty fragment marker", "#"],
]) {
  test(`DoD4: malformed hash (${label}) gives an empty list and no error`, async () => {
    const { document } = await loadPage({ hash });
    assert.equal(lines(document).length, 0);
    assert.ok(document.getElementById("today-lunar-date"), "rest of the page still works");
  });
}

test("DoD4: a truncated valid hash gives an empty list and no error", async () => {
  const full = await hashFor({ gio: [{ name: "Ông nội", day: 15, month: 7, leap: false }], presets: [] });
  const { document } = await loadPage({ hash: "#" + full.slice(0, full.length - 9) });
  assert.equal(lines(document).length, 0);
});

test("DoD4: the form still works after loading a malformed hash", async () => {
  const { document, location } = await loadPage({ hash: "#v1.@@@" });
  submitEntry(document, { name: "Chị Hai", day: 4, month: 9, leap: false });
  await tick2();
  assert.equal(lines(document).length, 1);
  assert.equal(bare(location.hash), await hashFor({ gio: [{ name: "Chị Hai", day: 4, month: 9, leap: false }], presets: [] }));
});

// ================================================================= DoD 5: i18n of the form
const NEW_KEYS_MSG = "form labels and button must use data-i18n keys defined in both vi and en";
async function strings() {
  assert.ok(existsSync(fileURLToPath(new URL("i18n.js", ROOT))));
  return (await import(new URL("i18n.js", ROOT).href)).strings;
}
function formTexts(document) {
  const { form, all } = formControls(document);
  const labels = form.querySelectorAll("label");
  const submit = form.querySelectorAll("button").find((b) => b.type === "submit") ?? form.querySelector("input[type=submit]");
  assert.ok(submit, "form needs a submit button");
  return { form, labels, submit, controls: all };
}

test("DoD5: every form label and the submit button carry a data-i18n key present in vi and en", async () => {
  const s = await strings();
  const { document } = await loadPage();
  const { labels, submit } = formTexts(document);
  assert.ok(labels.length >= 4, "labels for name, day, month and leap");
  for (const el of [...labels, submit]) {
    const key = el.getAttribute("data-i18n");
    assert.ok(key, `${el.localName} must have data-i18n (${NEW_KEYS_MSG})`);
    for (const lang of ["vi", "en"]) {
      assert.equal(typeof s[lang][key], "string", `strings.${lang}.${key}`);
      assert.ok(s[lang][key].trim());
      assert.equal(s[lang][key], s[lang][key].normalize("NFC"));
    }
  }
  assert.deepEqual(Object.keys(s.vi).sort(), Object.keys(s.en).sort(), "vi/en key parity");
});

test("DoD5: toggling the language switches form labels and the button text vi <-> en", async () => {
  const s = await strings();
  const { document } = await loadPage({ language: "en-US" });
  const toggle = document.getElementById("lang-toggle");
  const state = (lang) => {
    const { labels, submit } = formTexts(document);
    for (const el of [...labels, submit]) {
      assert.equal(norm(el.textContent), norm(s[lang][el.getAttribute("data-i18n")]), `${el.getAttribute("data-i18n")} in ${lang}`);
    }
  };
  state("en");
  toggle.click(); await tick2();
  state("vi");
  toggle.click(); await tick2();
  state("en");
  const { labels, submit } = formTexts(document);
  const keys = [...labels, submit].map((e) => e.getAttribute("data-i18n"));
  assert.ok(keys.some((k) => norm(s.vi[k]) !== norm(s.en[k])), "at least some form strings differ between vi and en");
  assert.notEqual(norm(s.vi[submit.getAttribute("data-i18n")]), norm(s.en[submit.getAttribute("data-i18n")]), "button text differs per language");
});

test("DoD5: a Vietnamese browser sees the form in Vietnamese on load", async () => {
  const s = await strings();
  const { document } = await loadPage({ language: "vi-VN" });
  const { labels, submit } = formTexts(document);
  for (const el of [...labels, submit])
    assert.equal(norm(el.textContent), norm(s.vi[el.getAttribute("data-i18n")]));
});

test("DoD5: every form input has an associated label (for/id or wrapping)", async () => {
  const { document } = await loadPage();
  const { form, labels, controls } = formTexts(document);
  for (const c of controls.filter((x) => x.type !== "hidden" && x.type !== "submit")) {
    const byFor = c.id && labels.some((l) => l.getAttribute("for") === c.id);
    const wrapped = labels.some((l) => l.contains(c));
    assert.ok(byFor || wrapped || c.getAttribute("aria-label"), `input ${c.id || c.getAttribute("name")} needs a label`);
  }
  assert.ok(form);
});

// ================================================================= Do-NOT
test("Do-NOT: no external scripts or network calls; #today-lunar display and share.js format unchanged", async () => {
  const html = readIndex();
  assert.doesNotMatch(html, /<script[^>]+src\s*=\s*["']?(https?:)?\/\//i);
  for (const f of ["app.js"]) {
    const code = readFileSync(new URL(f, ROOT), "utf8");
    assert.doesNotMatch(code, /\bfetch\s*\(|XMLHttpRequest|sendBeacon|WebSocket/, `${f} must not make network calls`);
  }
  const { document } = await loadPage();
  assert.match(norm(document.getElementById("today-lunar-date").textContent), /^\d{1,2}\/\d{1,2}\/\d{4}/);
  const { encodeList } = await share();
  assert.match(encodeList({ gio: [], presets: [] }), /^v1\./);
});
