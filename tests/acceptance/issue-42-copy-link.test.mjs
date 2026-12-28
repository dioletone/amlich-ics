// Acceptance tests for issue #42 — "Copy link" button for the shareable list URL (F-08).
// Page harness (tiny in-memory DOM) is the same as issue-25's, extended with a live location.href,
// a `hidden` attribute reflection and a stubbed clipboard. Only observable behaviour is checked:
// what is written to the clipboard, what the polite live region shows, whether #copy-link is disabled.
import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const ROOT = new URL("../../", import.meta.url);
const INDEX_URL = new URL("index.html", ROOT);
const readIndex = () => readFileSync(INDEX_URL, "utf8");
const loadStrings = async () => (await import(new URL("i18n.js", ROOT).href)).strings;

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
const hashFor = async (gio, presets = []) => "#" + (await import(new URL("share.js", ROOT).href)).encodeList({ gio, presets });
const G = (name, day, month, leap = false) => ({ name, day, month, leap });

function copyButton(document) {
  const btn = document.getElementById("copy-link");
  assert.ok(btn, "index.html needs an element with id copy-link");
  assert.equal(btn.localName, "button", "#copy-link must be a <button>");
  return btn;
}

async function click(el) {
  el.click();
  await sleep(20);
}

const isShown = (el) => {
  for (let e = el; e instanceof Element; e = e.parentNode) {
    if (e.hidden || e.style.display === "none" || /display\s*:\s*none|visibility\s*:\s*hidden/.test(e.getAttribute("style") ?? "")) return false;
  }
  return true;
};

/** Text currently shown in the page's polite live region(s): aria-live="polite", role="status" or <output>. */
function politeText(document) {
  return document
    .querySelectorAll('[aria-live="polite"], [role="status"], output')
    .filter((el) => !["assertive", "off"].includes(el.getAttribute("aria-live")) && isShown(el))
    .map((el) => el.textContent.trim())
    .filter(Boolean)
    .join(" ");
}

async function addGio(document, name, day, month) {
  document.getElementById("gio-name").value = name;
  document.getElementById("gio-day").value = String(day);
  document.getElementById("gio-month").value = String(month);
  document.getElementById("gio-form").dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
  await sleep();
}

const COPIED_EN = /link copied/i;
const FALLBACK_EN = /address bar/i;
const FALLBACK_VI = /thanh địa chỉ/i;

/** A shown message must be a real locale string, so it is translated and not hard-coded. */
async function assertFromLocale(text, lang) {
  const strings = await loadStrings();
  assert.ok(Object.values(strings[lang]).includes(text), `"${text}" must come from strings.${lang} in i18n.js`);
  assert.equal(text, text.normalize("NFC"));
}

// ================================================================= DoD 1: copy the page URL
test("copy: a list loaded from the link → writeText gets the page URL with its #v1. fragment, then 'Link copied'", async () => {
  const hash = await hashFor([G("Ông nội", 15, 7)]);
  const { document, writes, network, location } = await loadPage({ hash });
  const btn = copyButton(document);
  assert.equal(btn.disabled, false);
  assert.equal(btn.getAttribute("type"), "button");
  assert.doesNotMatch(politeText(document), COPIED_EN, "no message before the click");
  await click(btn);
  assert.deepEqual(writes, [PAGE + hash]);
  assert.match(writes[0], /#v1\./);
  assert.match(politeText(document), COPIED_EN);
  await assertFromLocale(politeText(document), "en");
  assert.equal(location.hash, hash, "copying does not change the fragment");
  assert.deepEqual(network, [], "the list is not sent anywhere");
  assert.equal(document.getElementById("download-ics").disabled, false);
});

test("copy: the URL is the current one — after adding and then removing giỗ on the page", async () => {
  const { document, writes, location, network } = await loadPage();
  const btn = copyButton(document);
  await addGio(document, "Cụ Tám Lựu", 9, 4);
  assert.equal(btn.disabled, false, "enabled once the first giỗ is added");
  await click(btn);
  const first = location.href;
  await addGio(document, "Dì Út & \"Bé\" #2", 22, 10);
  await click(btn);
  const second = location.href;
  document.getElementById("gio-list").querySelectorAll("button")[0].click();
  await sleep();
  await click(btn);
  const third = location.href;
  assert.equal(new Set([first, second, third]).size, 3);
  assert.deepEqual(writes, [first, second, third]);
  for (const w of writes) assert.ok(w.startsWith(PAGE + "#v1."), w);
  assert.deepEqual(network, []);
});

test("copy: Vietnamese visitor gets a translated success message", async () => {
  const hash = await hashFor([G("Bác Hai", 10, 3, true), G("Chú Ba", 1, 12)], ["tet"]);
  const { document, writes } = await loadPage({ hash, language: "vi-VN" });
  await click(copyButton(document));
  assert.deepEqual(writes, [PAGE + hash]);
  const text = politeText(document);
  assert.ok(text, "a message is shown in the polite live region");
  assert.doesNotMatch(text, COPIED_EN);
  await assertFromLocale(text, "vi");
});

test("copy: 'Link copied' appears only after the clipboard write has succeeded", async () => {
  const hash = await hashFor([G("Mợ Sáu", 28, 11)]);
  const { document, writes, clip } = await loadPage({ hash, clipboard: "pending" });
  await click(copyButton(document));
  assert.equal(writes.length, 1);
  assert.doesNotMatch(politeText(document), COPIED_EN);
  clip.release();
  await sleep(20);
  assert.match(politeText(document), COPIED_EN);
});

test("copy: switching language never leaves the message in the other language", async () => {
  const hash = await hashFor([G("Cậu Tư", 2, 2)]);
  const { document } = await loadPage({ hash });
  await click(copyButton(document));
  assert.match(politeText(document), COPIED_EN);
  await click(document.getElementById("lang-toggle"));
  const after = politeText(document);
  if (after) await assertFromLocale(after, "vi");
});

test("copy: button label is translated, with keys present in both en and vi", async () => {
  const strings = await loadStrings();
  const hash = await hashFor([G("Ông Cố", 5, 1)]);
  const { document } = await loadPage({ hash });
  const btn = copyButton(document);
  const key = btn.getAttribute("data-i18n");
  assert.ok(key, "#copy-link needs a data-i18n key");
  assert.ok(strings.en[key]?.trim() && strings.vi[key]?.trim());
  assert.notEqual(strings.en[key], strings.vi[key]);
  assert.equal(btn.textContent.trim(), strings.en[key]);
  await click(document.getElementById("lang-toggle"));
  assert.equal(btn.textContent.trim(), strings.vi[key]);
  assert.deepEqual(Object.keys(strings.vi).sort(), Object.keys(strings.en).sort());
});

// ================================================================= DoD 2: empty list
test("empty: no fragment → #copy-link is disabled on render", async () => {
  for (const language of ["en-US", "vi-VN"]) {
    const { document, writes } = await loadPage({ language });
    assert.equal(copyButton(document).disabled, true);
    assert.deepEqual(writes, [], "nothing is copied on load");
  }
});

test("empty: an unusable or empty-list fragment → #copy-link is disabled", async () => {
  for (const hash of ["#v1.%%%broken", "#v9.abc", "#hello", await hashFor([]), await hashFor([G("Sai ngày", 45, 13)])]) {
    const { document } = await loadPage({ hash });
    assert.equal(copyButton(document).disabled, true, hash);
  }
});

test("empty: removing the last giỗ disables #copy-link again", async () => {
  const { document } = await loadPage({ hash: await hashFor([G("Thím Bảy", 17, 6)]) });
  const btn = copyButton(document);
  assert.equal(btn.disabled, false);
  document.getElementById("gio-list").querySelectorAll("button")[0].click();
  await sleep();
  assert.equal(btn.disabled, true);
});

// ================================================================= DoD 3: clipboard unavailable or rejects
for (const [clipboard, label] of [
  ["missing", "navigator.clipboard is undefined"],
  ["no-writeText", "navigator.clipboard has no writeText"],
  ["reject", "writeText rejects (permission denied)"],
  ["throw", "writeText throws synchronously"],
]) {
  test(`fallback: ${label} → address-bar message, no uncaught error`, async () => {
    for (const [language, lang, expected] of [["en-US", "en", FALLBACK_EN], ["vi-VN", "vi", FALLBACK_VI]]) {
      const hash = await hashFor([G("Bà Ngoại", 30, 3)]);
      const { document, network, location } = await loadPage({ hash, language, clipboard });
      const btn = copyButton(document);
      assert.equal(btn.disabled, false);
      await click(btn);
      const text = politeText(document);
      assert.match(text, expected, `${lang} fallback message in the polite live region`);
      assert.doesNotMatch(text, COPIED_EN);
      await assertFromLocale(text, lang);
      assert.deepEqual(uncaught, [], "no uncaught error");
      assert.equal(location.hash, hash);
      assert.deepEqual(network, []);
    }
  });
}

test("fallback: a later successful click replaces the failure message, and the reverse", async () => {
  const hash = await hashFor([G("Ông Ngoại", 12, 8)]);
  const { document, writes, clip } = await loadPage({ hash, clipboard: "reject" });
  const btn = copyButton(document);
  await click(btn);
  assert.match(politeText(document), FALLBACK_EN);
  clip.mode = "ok";
  await click(btn);
  assert.match(politeText(document), COPIED_EN);
  assert.doesNotMatch(politeText(document), FALLBACK_EN);
  clip.mode = "reject";
  await click(btn);
  assert.match(politeText(document), FALLBACK_EN);
  assert.doesNotMatch(politeText(document), COPIED_EN);
  assert.equal(writes.length, 3);
  assert.deepEqual(uncaught, []);
});
