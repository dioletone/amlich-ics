// Acceptance tests for issue #43 — fill the lunar day and month from a solar date of passing (F-07).
// Page harness (tiny in-memory DOM) is the same as issue-42's, plus date-input properties.
// Only observable behaviour is checked: the values of #gio-day, #gio-month and #gio-leap, the label,
// the rendered list and the URL fragment.
import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const ROOT = new URL("../../", import.meta.url);
const INDEX_URL = new URL("index.html", ROOT);
const readIndex = () => readFileSync(INDEX_URL, "utf8");
const load = (file) => import(new URL(file, ROOT).href);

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
    this.attrs = new Map(); this.style = {};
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
  get hidden() { return this.hasAttribute("hidden"); } set hidden(v) { this.toggleAttribute("hidden", !!v); }
  get checked() { return this.hasAttribute("checked"); } set checked(v) { this.toggleAttribute("checked", !!v); }
  get name() { return this.getAttribute("name") ?? ""; }
  get elements() {
    const list = this.querySelectorAll("input, select, textarea, button");
    list.namedItem = (k) => list.find((c) => c.id === k || c.name === k) ?? null;
    for (const c of list) for (const k of [c.name, c.id]) if (k && !(k in list)) list[k] = c;
    return list;
  }
  get form() { return this.closest("form"); }
  get required() { return this.hasAttribute("required"); } set required(v) { this.toggleAttribute("required", !!v); }
  get valueAsNumber() {
    if (this.type !== "date") return this.value === "" ? NaN : Number(this.value);
    return /^\d{4}-\d{2}-\d{2}$/.test(this.value) ? Date.parse(this.value + "T00:00:00Z") : NaN;
  }
  get valueAsDate() { const n = this.valueAsNumber; return this.type !== "date" || Number.isNaN(n) ? null : new Date(n); }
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
const PAGE = "https://dioletone.github.io/amlich-ics/";
let winListeners = {};
let bust = 0;
const GLOBALS = ["FormData", "history", "window", "self", "document", "navigator", "localStorage", "location", "isSecureContext", "Event", "CustomEvent", "HTMLElement", "Element", "Node", "requestAnimationFrame", "addEventListener", "removeEventListener", "dispatchEvent", "matchMedia", "fetch", "XMLHttpRequest", "WebSocket"];
let saved = null;
let uncaught = [];
const onUncaught = (e) => uncaught.push(e);

function makeStorage() {
  const m = new Map();
  return {
    getItem: (k) => (m.has(String(k)) ? m.get(String(k)) : null),
    setItem: (k, v) => void m.set(String(k), String(v)),
    removeItem: (k) => void m.delete(String(k)),
  };
}

/** Clipboard stubs. `mode` picks how the browser behaves; every write attempt is recorded. */
function makeClipboard(mode, writes) {
  if (mode === "missing") return undefined;
  if (mode === "no-writeText") return {};
  const clipboard = {
    mode,
    release: null,
    writeText(text) {
      // Real browsers throw "Illegal invocation" when writeText is detached from navigator.clipboard.
      if (this !== clipboard) throw new TypeError("Illegal invocation");
      writes.push(text);
      if (clipboard.mode === "reject") return Promise.reject(Object.assign(new Error("Write permission denied."), { name: "NotAllowedError" }));
      if (clipboard.mode === "throw") throw Object.assign(new Error("Document is not focused."), { name: "SecurityError" });
      if (clipboard.mode === "pending") return new Promise((resolve) => { clipboard.release = resolve; });
      return Promise.resolve();
    },
  };
  return clipboard;
}

function installGlobals({ language, document, initialHash, clipboard, network }) {
  if (!saved) saved = Object.fromEntries(GLOBALS.map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
  winListeners = {};
  const def = (k, v) => Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true });
  const nav = { language, languages: [language], userAgent: "node-acceptance", sendBeacon: (u) => { network.push(["beacon", u]); return true; } };
  if (clipboard !== undefined) nav.clipboard = clipboard;
  def("window", globalThis); def("self", globalThis); def("isSecureContext", true);
  def("document", document); def("navigator", nav); def("localStorage", makeStorage());
  const u = new URL(PAGE);
  const loc = { protocol: u.protocol, host: u.host, hostname: u.hostname, origin: u.origin, pathname: u.pathname, search: "", _hash: initialHash };
  const setFromUrl = (to) => { if (to != null) { const s = String(to); const i = s.indexOf("#"); loc._hash = i >= 0 && i < s.length - 1 ? s.slice(i) : ""; } };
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
  Object.defineProperty(loc, "href", { enumerable: true, get: () => PAGE + loc._hash, set: setFromUrl });
  loc.toString = () => loc.href;
  def("location", loc);
  Object.defineProperty(document, "URL", { configurable: true, get: () => loc.href });
  document.location = loc;
  document.execCommand = () => false;
  def("history", { state: null, replaceState: (_s, _t, to) => setFromUrl(to), pushState: (_s, _t, to) => setFromUrl(to) });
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
    has(n) { return this._e.some(([k]) => k === n); }
  });
  def("Event", Event); def("CustomEvent", class extends Event { constructor(t, i = {}) { super(t, i); this.detail = i.detail; } });
  def("HTMLElement", Element); def("Element", Element); def("Node", Node);
  def("requestAnimationFrame", (fn) => setTimeout(fn, 0));
  def("matchMedia", () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  def("addEventListener", (t, fn) => (winListeners[t] ??= []).push(fn));
  def("removeEventListener", (t, fn) => { winListeners[t] = (winListeners[t] ?? []).filter((f) => f !== fn); });
  def("dispatchEvent", (ev) => { for (const fn of [...(winListeners[ev.type] ?? [])]) fn.call(globalThis, ev); return true; });
  def("fetch", (url) => { network.push(["fetch", url]); return Promise.reject(new Error("no network")); });
  def("XMLHttpRequest", class { constructor() { network.push(["xhr"]); } open() {} send() {} });
  def("WebSocket", class { constructor(url) { network.push(["ws", url]); } send() {} });
}

afterEach(() => {
  process.removeListener("unhandledRejection", onUncaught);
  process.removeListener("uncaughtException", onUncaught);
  if (!saved) return;
  for (const [k, d] of Object.entries(saved)) d ? Object.defineProperty(globalThis, k, d) : delete globalThis[k];
  saved = null;
});

const sleep = (ms = 5) => new Promise((r) => setTimeout(r, ms));

/** Load index.html as a visitor would. `clipboard`: ok | pending | reject | throw | missing | no-writeText. */
async function loadPage({ language = "en-US", hash = "", clipboard = "ok" } = {}) {
  const document = new Document(readIndex());
  const writes = [];
  const network = [];
  const clip = makeClipboard(clipboard, writes);
  installGlobals({ language, document, initialHash: hash, clipboard: clip, network });
  uncaught = [];
  process.on("unhandledRejection", onUncaught);
  process.on("uncaughtException", onUncaught);
  for (const s of document.querySelectorAll("script")) {
    const src = s.getAttribute("src");
    if (!src) continue;
    const url = new URL(src, INDEX_URL);
    assert.equal(url.protocol, "file:", `script ${src} must be local`);
    if (s.getAttribute("type") === "module") await import(`${url.href}?page=${++bust}`);
    else vm.runInThisContext(readFileSync(url, "utf8"), { filename: fileURLToPath(url) });
  }
  document.readyState = "interactive";
  document.dispatchEvent(new Event("DOMContentLoaded", { bubbles: true }));
  document.readyState = "complete";
  globalThis.dispatchEvent(new Event("load"));
  await sleep();
  return { document, writes, network, clip, location: globalThis.location };
}

// ---------------------------------------------------------------- helpers for this feature
function solarInput(document) {
  const el = document.getElementById("gio-solar");
  assert.ok(el, "index.html needs an input with id gio-solar");
  assert.equal(el.localName, "input");
  assert.equal(el.getAttribute("type"), "date");
  return el;
}

/** Pick (or, with "", clear) a date as a browser does: set the value, then fire input and change. */
async function enterSolar(document, value) {
  const el = solarInput(document);
  el.value = value;
  el.dispatchEvent(new Event("input", { bubbles: true }));
  el.dispatchEvent(new Event("change", { bubbles: true }));
  await sleep();
}

const field = (document, id) => document.getElementById(id);
const lunarFields = (document) => ({
  day: field(document, "gio-day").value,
  month: field(document, "gio-month").value,
  leap: field(document, "gio-leap").checked,
});
const F = (day, month, leap) => ({ day: String(day), month: String(month), leap });

function typeLunar(document, day, month, leap) {
  field(document, "gio-day").value = String(day);
  field(document, "gio-month").value = String(month);
  field(document, "gio-leap").checked = leap;
}

async function submit(document, name) {
  field(document, "gio-name").value = name;
  field(document, "gio-form").dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
  await sleep();
}

const savedGio = async () => (await load("share.js")).decodeList(location.hash.replace(/^#/, "")).gio;

// ================================================================= DoD 1: fill from a solar date
test("fill: 2023-04-05 → day 15, month 2, leap checked (2023 has a leap month 2)", async () => {
  const { document, network, location } = await loadPage();
  await enterSolar(document, "2023-04-05");
  assert.deepEqual(lunarFields(document), F(15, 2, true));
  assert.equal(location.hash, "", "picking a date alone does not write the URL");
  assert.deepEqual(network, [], "the date is not sent anywhere");
});

test("fill: other leap-month dates, replacing values already in the form", async () => {
  const { document } = await loadPage();
  typeLunar(document, 3, 11, false);
  await enterSolar(document, "2025-07-25");
  assert.deepEqual(lunarFields(document), F(1, 6, true));
  await enterSolar(document, "2020-05-23");
  assert.deepEqual(lunarFields(document), F(1, 4, true));
});

test("fill: every date matches solarToLunar, including dates before Tết (previous lunar year)", async () => {
  const { solarToLunar } = await load("amlich.js");
  const { document } = await loadPage({ language: "vi-VN" });
  for (const iso of ["2000-01-01", "2024-02-09", "2024-02-10", "1987-11-12", "2023-03-22", "2023-04-19"]) {
    const [y, m, d] = iso.split("-").map(Number);
    const l = solarToLunar(d, m, y);
    await enterSolar(document, iso);
    assert.deepEqual(lunarFields(document), F(l.day, l.month, l.leap), iso);
  }
});

test("fill: the picked calendar date does not shift with the visitor's time zone", async () => {
  const before = process.env.TZ;
  try {
    for (const tz of ["America/Los_Angeles", "Pacific/Kiritimati", "Pacific/Pago_Pago"]) {
      process.env.TZ = tz;
      const { document } = await loadPage();
      await enterSolar(document, "2023-04-05");
      assert.deepEqual(lunarFields(document), F(15, 2, true), tz);
      await enterSolar(document, "2024-02-10");
      assert.deepEqual(lunarFields(document), F(1, 1, false), tz);
    }
  } finally {
    if (before === undefined) delete process.env.TZ;
    else process.env.TZ = before;
  }
});

// ================================================================= DoD 2: non-leap month
test("non-leap: the regular month 2 of 2023 unchecks a previously checked leap box", async () => {
  const { document } = await loadPage();
  typeLunar(document, 8, 5, true);
  await enterSolar(document, "2023-03-21");
  assert.deepEqual(lunarFields(document), F(30, 2, false));
});

test("non-leap: picking a regular date after a leap one unchecks the box", async () => {
  const { document } = await loadPage();
  await enterSolar(document, "2023-04-05");
  assert.equal(field(document, "gio-leap").checked, true);
  await enterSolar(document, "2024-09-17");
  assert.deepEqual(lunarFields(document), F(15, 8, false));
  await enterSolar(document, "2025-07-25");
  await enterSolar(document, "2026-08-30");
  assert.deepEqual(lunarFields(document), F(18, 7, false));
});

// ================================================================= DoD 3: cleared field
test("cleared: values filled from a date stay after the date is cleared", async () => {
  const { document } = await loadPage();
  await enterSolar(document, "2023-04-05");
  await enterSolar(document, "");
  assert.deepEqual(lunarFields(document), F(15, 2, true));
});

test("cleared: values typed by hand are left untouched, and an empty form stays empty", async () => {
  const { document } = await loadPage();
  await enterSolar(document, "");
  assert.deepEqual(lunarFields(document), F("", "", false));
  typeLunar(document, 27, 9, true);
  await enterSolar(document, "");
  assert.deepEqual(lunarFields(document), F(27, 9, true));
  typeLunar(document, 4, 12, false);
  await enterSolar(document, "");
  assert.deepEqual(lunarFields(document), F(4, 12, false));
});

// ================================================================= label and Do-NOTs
test("label: #gio-solar is in the form with a label translated in en and vi", async () => {
  const { strings } = await load("i18n.js");
  const { document } = await loadPage();
  const input = solarInput(document);
  assert.equal(input.closest("form")?.id, "gio-form");
  const label = document.querySelector('label[for="gio-solar"]');
  assert.ok(label, "needs <label for=gio-solar>");
  const key = label.getAttribute("data-i18n");
  assert.ok(key, "the label needs a data-i18n key");
  assert.ok(strings.en[key]?.trim() && strings.vi[key]?.trim());
  assert.notEqual(strings.en[key], strings.vi[key]);
  assert.equal(strings.vi[key], strings.vi[key].normalize("NFC"));
  assert.equal(label.textContent.trim(), strings.en[key]);
  field(document, "lang-toggle").click();
  await sleep();
  assert.equal(label.textContent.trim(), strings.vi[key]);
});

test("optional: #gio-solar is not required; a giỗ can be added without it", async () => {
  const { document } = await loadPage();
  assert.equal(solarInput(document).hasAttribute("required"), false);
  typeLunar(document, 10, 3, false);
  await submit(document, "Cụ Năm");
  assert.equal(solarInput(document).required, false);
  assert.deepEqual(await savedGio(), [{ name: "Cụ Năm", day: 10, month: 3, leap: false }]);
});

test("URL: a giỗ added from a solar date stores the lunar day/month/leap, never the solar date", async () => {
  const { encodeList } = await load("share.js");
  const { document, network } = await loadPage();
  await enterSolar(document, "2023-04-05");
  await submit(document, "Bà Cố");
  const expected = { name: "Bà Cố", day: 15, month: 2, leap: true };
  assert.deepEqual(await savedGio(), [expected]);
  assert.equal(location.hash.replace(/^#/, ""), encodeList({ gio: [expected], presets: [] }));
  assert.match(field(document, "gio-list").textContent, /Bà Cố — 15\/2/);
  assert.deepEqual(network, []);
});
