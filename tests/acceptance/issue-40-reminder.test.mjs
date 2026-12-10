// Acceptance tests for issue #40 — pick a reminder before each event in the downloaded .ics (F-09).
// The page harness (tiny in-memory DOM) is the one issue-39 uses, extended with <select>/<option>
// behaviour. Only observable behaviour is checked: select#reminder, its label and option texts,
// the downloaded file, location.hash and network use.
// Option `value`s and i18n keys are left to the implementer: options are recognised by the number
// of days in their visible text (the "None" option is the one without a number).
import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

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
  get value() {
    if (this.localName === "select") return this.options[this.selectedIndex]?.value ?? "";
    if (this.localName === "option") return this.getAttribute("value") ?? this.textContent.replace(/\s+/g, " ").trim();
    return this.getAttribute("value") ?? "";
  }
  set value(v) {
    if (this.localName === "select") this._index = this.options.findIndex((o) => o.value === String(v));
    else this.setAttribute("value", v);
  }
  get options() { return this.querySelectorAll("option"); }
  get selectedIndex() {
    if (this._index !== undefined) return this._index;
    const all = this.options;
    const marked = all.findLastIndex((o) => o.hasAttribute("selected"));
    return marked >= 0 ? marked : all.length ? 0 : -1;
  }
  set selectedIndex(i) { this._index = Number(i); }
  get selectedOptions() { return this.options.filter((_, i) => i === this.selectedIndex); }
  get selected() { const s = this.closest("select"); return !!s && s.options[s.selectedIndex] === this; }
  set selected(on) { const s = this.closest("select"); if (s && on) s._index = s.options.indexOf(this); }
  get text() { return this.textContent; } set text(v) { this.textContent = v; }
  get label() { return this.getAttribute("label") ?? (this.localName === "option" ? this.textContent : ""); }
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
  get elements() {
    const all = this.querySelectorAll("input, select, textarea, button");
    for (const c of all) for (const k of [c.getAttribute("id"), c.getAttribute("name")]) if (k && !(k in all)) all[k] = c;
    all.namedItem = (k) => all.find((c) => c.id === k || c.name === k) ?? null;
    return all;
  }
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
        const n = c.getAttribute("name"); if (!n || c.disabled) continue;
        if ((c.type === "checkbox" || c.type === "radio") && !c.checked) continue;
        this._e.push([n, c.type === "checkbox" && !c.hasAttribute("value") ? "on" : c.value]);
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
const { listEvents } = await import(new URL("calendar.js", ROOT).href);
const { buildIcs } = await import(new URL("ics.js", ROOT).href);
const norm = (s) => s.replace(/\s+/g, " ").trim();
const settle = () => new Promise((r) => setTimeout(r, 10));
const todayVn = () => new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);
const hashOf = (list) => "#" + encodeList(list);
const G = (name, day, month, leap = false) => ({ name, day, month, leap });

function reminder(document) {
  const el = document.getElementById("reminder");
  assert.ok(el, "index.html needs a select#reminder");
  assert.equal(el.localName, "select", "#reminder must be a <select>");
  return el;
}

/** Days offered by an option, read from its visible text; 0 is the "None" option. */
const daysOf = (option) => Number(/\d+/.exec(option.textContent)?.[0] ?? 0);

/** Choose an option as a user would. */
async function choose(document, days) {
  const select = reminder(document);
  const index = select.options.findIndex((o) => daysOf(o) === days);
  assert.ok(index >= 0, `#reminder has no option for ${days} day(s)`);
  select.selectedIndex = index;
  for (const type of ["input", "change"]) select.dispatchEvent(new Event(type, { bubbles: true }));
  await settle();
}

const chosenDays = (document) => {
  const select = reminder(document);
  const option = select.options[select.selectedIndex];
  assert.ok(option, "#reminder must have a selected option");
  return daysOf(option);
};

/** Load the page with Blob downloads and network calls recorded. */
async function withPage(opts, fn) {
  const rec = { blobs: [], network: [] };
  const orig = { create: URL.createObjectURL, revoke: URL.revokeObjectURL, fetch: globalThis.fetch, xhr: globalThis.XMLHttpRequest };
  URL.createObjectURL = (b) => `blob:amlich/${rec.blobs.push(b)}`;
  URL.revokeObjectURL = () => {};
  globalThis.fetch = (...a) => { rec.network.push(a[0]); return Promise.reject(new Error("no network")); };
  globalThis.XMLHttpRequest = class { constructor() { rec.network.push("xhr"); } open() {} send() {} };
  try {
    const page = await loadPage(opts);
    return await fn({ ...page, rec });
  } finally {
    URL.createObjectURL = orig.create; URL.revokeObjectURL = orig.revoke;
    globalThis.fetch = orig.fetch; globalThis.XMLHttpRequest = orig.xhr;
  }
}

/** Click Download and return the text of the one file it produced. */
async function download({ document, rec }) {
  const before = rec.blobs.length;
  document.getElementById("download-ics").click();
  await settle();
  assert.equal(rec.blobs.length, before + 1, "clicking download produces one file");
  return rec.blobs.at(-1).text();
}

const unfold = (ics) => ics.replace(/\r\n[ \t]/g, "");
const vevents = (ics) => unfold(ics).match(/BEGIN:VEVENT\r\n[\s\S]*?END:VEVENT/g) ?? [];
const uids = (ics) => vevents(ics).map((e) => /^UID:(.*)@amlich-ics\r?$/m.exec(e)[1]);
const withoutStamp = (ics) => ics.replace(/^DTSTAMP:.*$/gm, "DTSTAMP:x");

/** Every VEVENT of the list carries exactly one VALARM firing `days` days before. */
function assertAlarms(ics, list, days, lang = "en") {
  const expected = listEvents(list, { from: todayVn(), lang });
  assert.deepEqual(uids(ics), expected.map((e) => e.uid), "the same events as without a reminder");
  for (const event of vevents(ics)) {
    const alarms = event.match(/BEGIN:VALARM\r\n[\s\S]*?END:VALARM/g) ?? [];
    assert.equal(alarms.length, 1, `one VALARM per VEVENT:\n${event}`);
    assert.deepEqual(alarms[0].match(/^TRIGGER.*?(?=\r?$)/gm), [`TRIGGER:-P${days}D`]);
    assert.match(alarms[0], /^ACTION:DISPLAY\r?$/m);
  }
}

/** The file is the one the page produces today: buildIcs without an alarm. */
function assertNoAlarm(ics, list, lang = "en") {
  assert.doesNotMatch(ics, /VALARM|TRIGGER/);
  const today = buildIcs(listEvents(list, { from: todayVn(), lang }));
  assert.equal(withoutStamp(ics), withoutStamp(today));
}

function isVisible(el) {
  for (let e = el; e && e.nodeType === 1; e = e.parentNode) {
    if (e.hidden || e.hasAttribute("hidden")) return false;
    if (e.style.display === "none" || e.style.visibility === "hidden") return false;
    if (/display\s*:\s*none|visibility\s*:\s*hidden/i.test(e.getAttribute("style") ?? "")) return false;
  }
  return true;
}

/** Visible label text and option texts (keyed by days) of the reminder select. */
function texts(document) {
  const select = reminder(document);
  const label = document.querySelectorAll("label").find((l) => l.getAttribute("for") === "reminder" || l.contains(select));
  assert.ok(label, "select#reminder needs a <label>");
  assert.ok(isVisible(label) && isVisible(select), "the label and select must be visible");
  const own = (n) => (n === select ? "" : n.nodeType === 3 ? n.textContent : n.childNodes.map(own).join(""));
  const options = Object.fromEntries(select.options.map((o) => [daysOf(o), norm(o.textContent)]));
  return { label: norm(own(label)), options };
}

function assertLanguage(shown, lang) {
  assert.ok(shown.label, `the label has text in ${lang}`);
  assert.deepEqual(Object.keys(shown.options).map(Number).sort((a, b) => a - b), [0, 1, 3, 7]);
  for (const text of [shown.label, ...Object.values(shown.options)]) {
    assert.ok(text, `empty text in ${lang}`);
    assert.equal(text, text.normalize("NFC"), `"${text}" is not NFC`);
  }
  for (const days of [1, 3, 7]) assert.match(shown.options[days], lang === "vi" ? /ngày/i : /\bdays?\b/i);
}

function assertTranslated(en, vi) {
  assertLanguage(en, "en");
  assertLanguage(vi, "vi");
  assert.notEqual(en.label, vi.label, "label is translated");
  for (const days of [0, 1, 3, 7]) assert.notEqual(en.options[days], vi.options[days], `option ${days} is translated`);
}

async function toggle(document) {
  document.getElementById("lang-toggle").click();
  await settle();
}

// ================================================================= the select itself
test("select#reminder offers None (default), 1, 3 and 7 days before", async () => {
  await withPage({}, async ({ document }) => {
    const options = reminder(document).options;
    assert.deepEqual(options.map(daysOf).sort((a, b) => a - b), [0, 1, 3, 7]);
    assert.equal(chosenDays(document), 0, "None is the default");
  });
});

test("a Vietnamese visitor opening a shared list also starts at None, with the four choices", async () => {
  const list = { gio: [G("Cụ Cố", 5, 11)], presets: ["ram"] };
  await withPage({ language: "vi-VN", hash: hashOf(list) }, async ({ document }) => {
    assert.equal(chosenDays(document), 0);
    assertLanguage(texts(document), "vi");
  });
});

// ================================================================= DoD 1: a reminder is picked
test("DoD1: picking 1 day puts a VALARM with TRIGGER:-P1D in every VEVENT", async () => {
  const list = { gio: [G("Ông nội", 15, 7)], presets: ["tet", "ram"] };
  await withPage({ hash: hashOf(list) }, async (page) => {
    await choose(page.document, 1);
    const ics = await download(page);
    assert.ok(vevents(ics).length > 100, "giỗ and both presets are in the file");
    assertAlarms(ics, list, 1);
  });
});

test("DoD1: other values — 3 days on a Vietnamese list with a leap-month, both-months giỗ", async () => {
  const list = { gio: [{ ...G("Dì Út; chi, hai", 29, 6, true), both: true }, G("Bác Tư", 30, 12)], presets: [] };
  await withPage({ language: "vi-VN", hash: hashOf(list) }, async (page) => {
    await choose(page.document, 3);
    assertAlarms(await download(page), list, 3, "vi");
  });
});

test("DoD1: 7 days applies to a giỗ added through the form after the choice was made", async () => {
  const added = G("Cô Sáu", 21, 9);
  await withPage({}, async (page) => {
    const { document } = page;
    await choose(document, 7);
    document.getElementById("gio-name").value = added.name;
    document.getElementById("gio-day").value = String(added.day);
    document.getElementById("gio-month").value = String(added.month);
    document.getElementById("gio-form").dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    await settle();
    assert.equal(chosenDays(document), 7, "adding a giỗ keeps the choice");
    assertAlarms(await download(page), { gio: [added], presets: [] }, 7);
  });
});

test("DoD1: each download follows the current choice (7, then 1, then 3 days)", async () => {
  const list = { gio: [], presets: ["tet"] };
  await withPage({ hash: hashOf(list) }, async (page) => {
    for (const days of [7, 1, 3]) {
      await choose(page.document, days);
      assertAlarms(await download(page), list, days);
    }
  });
});

test("picking a reminder and downloading leaves the URL fragment unchanged and uses no network", async () => {
  const list = { gio: [G("Thím Năm", 2, 8, true)], presets: ["ram"] };
  await withPage({ hash: hashOf(list) }, async (page) => {
    const before = page.location.hash;
    await choose(page.document, 3);
    assertAlarms(await download(page), list, 3);
    assert.equal(page.location.hash, before);
    assert.deepEqual(page.rec.network, []);
  });
});

// ================================================================= DoD 2: None
test("DoD2: left at None, the download has no VALARM and is the same file as today", async () => {
  const list = { gio: [G("Ông nội", 15, 7)], presets: ["tet", "ram"] };
  await withPage({ hash: hashOf(list) }, async (page) => {
    assert.equal(chosenDays(page.document), 0);
    assertNoAlarm(await download(page), list);
  });
});

test("DoD2: other values — going back to None after 7 days removes the reminder", async () => {
  const list = { gio: [G("Mợ Hai", 18, 4, true)], presets: [] };
  await withPage({ language: "vi-VN", hash: hashOf(list) }, async (page) => {
    await choose(page.document, 7);
    assertAlarms(await download(page), list, 7, "vi");
    await choose(page.document, 0);
    assertNoAlarm(await download(page), list, "vi");
  });
});

// ================================================================= DoD 3: vi / en
test("DoD3: the language toggle translates the label and options en -> vi -> en", async () => {
  await withPage({}, async ({ document }) => {
    const en = texts(document);
    await toggle(document);
    const vi = texts(document);
    assertTranslated(en, vi);
    assert.equal(chosenDays(document), 0, "still None after switching");
    await toggle(document);
    assert.deepEqual(texts(document), en);
  });
});

test("DoD3: from a stored vi choice, switching to English keeps the 3-day choice in the next download", async () => {
  const list = { gio: [G("Mệ ngoại", 9, 3)], presets: ["tet"] };
  const storage = makeStorage({ "amlich-ics.lang": "vi" });
  await withPage({ language: "en-GB", storage, hash: hashOf(list) }, async (page) => {
    await choose(page.document, 3);
    const vi = texts(page.document);
    await toggle(page.document);
    assertTranslated(texts(page.document), vi);
    assert.equal(chosenDays(page.document), 3, "switching language keeps the choice");
    assertAlarms(await download(page), list, 3, "en");
  });
});
