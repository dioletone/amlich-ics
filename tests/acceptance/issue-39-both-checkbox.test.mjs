// Acceptance tests for issue #39 — an "observe in both months" checkbox for a leap-month giỗ (F-04).
// The page harness (tiny in-memory DOM) is the one issue-29 uses: index.html and its scripts run
// against it, so only observable behaviour is checked: the form, what #gio-list shows, what
// location.hash becomes and which strings change.
// The new box's id, name and i18n keys are left to the implementer: it is found as the one checkbox
// in #gio-form besides #gio-leap.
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
const { encodeList, decodeList } = await import(new URL("share.js", ROOT).href);
const { strings } = await import(new URL("i18n.js", ROOT).href);
const bare = (h) => String(h ?? "").replace(/^#/, "");
const norm = (s) => s.replace(/\s+/g, " ").trim();
const settle = () => new Promise((r) => setTimeout(r, 10));
const items = (document) => document.getElementById("gio-list").querySelectorAll("li");
const stored = (page) => decodeList(bare(page.location.hash));

function bothBox(document) {
  const boxes = document
    .getElementById("gio-form")
    .querySelectorAll('input[type="checkbox"]')
    .filter((c) => c.id !== "gio-leap");
  assert.equal(boxes.length, 1, 'the giỗ form needs exactly one new "both months" checkbox');
  return boxes[0];
}

/** Tick or untick like a user would, so that listeners on the box see it. */
async function setBox(box, on) {
  if (box.checked !== on) {
    box.checked = on;
    for (const type of ["click", "input", "change"]) box.dispatchEvent(new Event(type, { bubbles: true }));
    await settle();
  }
}

/** Fill the form and submit it. `leap` is set before `both`, as in the visual order of the story. */
async function add(page, { name, day, month, leap, both }) {
  const { document } = page;
  document.getElementById("gio-name").value = name;
  document.getElementById("gio-day").value = String(day);
  document.getElementById("gio-month").value = String(month);
  await setBox(document.getElementById("gio-leap"), leap);
  await setBox(bothBox(document), both);
  document.getElementById("gio-form").dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
  await settle();
}

/** Tick "both" while Leap month is checked, then untick Leap month: the box was ticked, leap is not. */
async function addAfterUnticking(page, entry) {
  await setBox(page.document.getElementById("gio-leap"), true);
  await setBox(bothBox(page.document), true);
  await setBox(page.document.getElementById("gio-leap"), false);
  page.document.getElementById("gio-name").value = entry.name;
  page.document.getElementById("gio-day").value = String(entry.day);
  page.document.getElementById("gio-month").value = String(entry.month);
  page.document.getElementById("gio-form").dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
  await settle();
}

function assertNotBoth(entry, { name, day, month, leap }) {
  assert.ok(entry, `no stored entry for ${name}`);
  assert.notEqual(entry.both, true, `${name} must be stored without both:true`);
  const { both, ...rest } = entry;
  assert.deepEqual(rest, { name, day, month, leap });
}

function isVisible(el) {
  for (let e = el; e && e.nodeType === 1; e = e.parentNode) {
    if (e.hidden || e.hasAttribute("hidden") || e.style.display === "none" || e.style.visibility === "hidden") return false;
    if (/display\s*:\s*none|visibility\s*:\s*hidden/i.test(e.getAttribute("style") ?? "")) return false;
  }
  return true;
}

const keysIn = (li) => li.querySelectorAll("[data-i18n]").map((e) => e.getAttribute("data-i18n"));

/** Keys that the list item of a both-months entry shows and that of a plain leap entry does not. */
async function markerKeys(language = "en-US") {
  const gio = [
    { name: "x", day: 3, month: 4, leap: true },
    { name: "y", day: 3, month: 4, leap: true, both: true },
  ];
  const page = await loadPage({ language, hash: "#" + encodeList({ gio, presets: [] }) });
  const [plain, flagged] = items(page.document).map(keysIn);
  const extra = flagged.filter((k) => !plain.includes(k));
  assert.ok(extra.length > 0, 'a both:true entry needs a "both months" marker (data-i18n) that others do not have');
  return extra;
}

function assertTranslated(key) {
  for (const l of ["vi", "en"]) {
    assert.equal(typeof strings[l][key], "string", `strings.${l}.${key}`);
    assert.ok(strings[l][key].trim(), `strings.${l}.${key} is empty`);
    assert.equal(strings[l][key], strings[l][key].normalize("NFC"), `strings.${l}.${key} is not NFC`);
  }
  assert.notEqual(strings.vi[key], strings.en[key], `${key} differs between vi and en`);
}

/** The li at `index` visibly shows the marker, in `lang`. */
function assertMarker(document, index, keys, lang) {
  const li = items(document)[index];
  assert.ok(li, `there is no list item at position ${index}`);
  for (const key of keys) {
    assertTranslated(key);
    const el = li.querySelectorAll("[data-i18n]").find((e) => e.getAttribute("data-i18n") === key);
    assert.ok(el, `item ${index} lacks the "both months" marker: "${norm(li.textContent)}"`);
    assert.equal(norm(el.textContent), norm(strings[lang][key]), `marker text in ${lang}`);
    assert.ok(isVisible(el), "the marker must be visible");
  }
}

function assertNoMarker(document, index, keys) {
  const li = items(document)[index];
  assert.ok(li, `there is no list item at position ${index}`);
  const shown = li.querySelectorAll("[data-i18n]").filter((e) => keys.includes(e.getAttribute("data-i18n")) && isVisible(e));
  assert.equal(shown.length, 0, `item ${index} must not show the "both months" marker: "${norm(li.textContent)}"`);
}

/** The element that carries the checkbox's visible label text. */
function boxLabel(document) {
  const box = bothBox(document);
  const label = document.querySelectorAll("label").find((l) => (box.id && l.getAttribute("for") === box.id) || l.contains(box));
  assert.ok(label, 'the "both months" checkbox needs a <label>');
  const el = label.hasAttribute("data-i18n") ? label : label.querySelector("[data-i18n]");
  assert.ok(el, "the checkbox label needs a data-i18n key");
  return el;
}

function assertBoxLabel(document, lang) {
  const el = boxLabel(document);
  const key = el.getAttribute("data-i18n");
  assertTranslated(key);
  assert.equal(norm(el.textContent), norm(strings[lang][key]), `checkbox label in ${lang}`);
  assert.ok(isVisible(el), "the checkbox label must be visible");
  return key;
}

// ================================================================= DoD 1: leap + both
test("DoD1: Leap month and both months ticked stores leap:true, both:true and marks the list item", async () => {
  const page = await loadPage();
  await add(page, { name: "Ông nội", day: 10, month: 6, leap: true, both: true });
  assert.deepEqual(stored(page), { gio: [{ name: "Ông nội", day: 10, month: 6, leap: true, both: true }], presets: [] });
  assert.equal(items(page.document).length, 1);
  const fragment = page.location.hash;
  const keys = await markerKeys();
  const again = await loadPage({ hash: fragment });
  assertMarker(again.document, 0, keys, "en");
});

test("DoD1: other values — a new both entry beside existing ones keeps them and the presets; only it is marked", async () => {
  const keys = await markerKeys("vi-VN");
  const old = [
    { name: "Cụ Tám", day: 30, month: 12, leap: false },
    { name: "Bác Hai", day: 12, month: 2, leap: true },
  ];
  const page = await loadPage({ language: "vi-VN", hash: "#" + encodeList({ gio: old, presets: ["tet", "ram"] }) });
  const mine = { name: 'Dì Út <b>"&"</b>', day: 29, month: 11, leap: true, both: true };
  await add(page, mine);
  const out = stored(page);
  assert.deepEqual(out.presets, ["tet", "ram"]);
  assert.equal(out.gio.length, 3);
  assertNotBoth(out.gio[0], old[0]);
  assertNotBoth(out.gio[1], old[1]);
  assert.deepEqual(out.gio[2], mine);
  assertNoMarker(page.document, 0, keys);
  assertNoMarker(page.document, 1, keys);
  assertMarker(page.document, 2, keys, "vi");
});

test("DoD1: the box starts unticked, and a leap giỗ added without ticking it stays regular-only", async () => {
  const keys = await markerKeys();
  const page = await loadPage();
  assert.equal(bothBox(page.document).checked, false, "regular-only is the default");
  await add(page, { name: "Bà", day: 1, month: 5, leap: true, both: false });
  assertNotBoth(stored(page).gio[0], { name: "Bà", day: 1, month: 5, leap: true });
  assertNoMarker(page.document, 0, keys);
});

test("DoD1: the existing form fields keep their ids and names beside the new checkbox", async () => {
  const { document } = await loadPage();
  const box = bothBox(document);
  for (const [id, name] of [["gio-name", "name"], ["gio-day", "day"], ["gio-month", "month"], ["gio-leap", "leap"]]) {
    const el = document.getElementById(id);
    assert.ok(el, `#${id} must still exist`);
    assert.equal(el.name, name);
  }
  assert.ok(!["gio-name", "gio-day", "gio-month", "gio-leap"].includes(box.id));
  assert.ok(!["name", "day", "month", "leap"].includes(box.name));
});

// ================================================================= DoD 2: leap unchecked
test("DoD2: both months ticked with Leap month never checked stores no both:true and shows no marker", async () => {
  const keys = await markerKeys();
  const page = await loadPage();
  await add(page, { name: "Ông nội", day: 10, month: 6, leap: false, both: true });
  assert.equal(stored(page).gio.length, 1, "the entry is still added");
  assertNotBoth(stored(page).gio[0], { name: "Ông nội", day: 10, month: 6, leap: false });
  assertNoMarker(page.document, 0, keys);
});

test("DoD2: other values — ticking both, then unticking Leap month, stores a plain entry", async () => {
  const keys = await markerKeys();
  const page = await loadPage({ hash: "#" + encodeList({ gio: [], presets: ["tet"] }) });
  const entry = { name: "Cô Sáu", day: 30, month: 9 };
  await addAfterUnticking(page, entry);
  assert.deepEqual(stored(page).presets, ["tet"]);
  assert.equal(stored(page).gio.length, 1, "the entry is still added");
  assertNotBoth(stored(page).gio[0], { ...entry, leap: false });
  assertNoMarker(page.document, 0, keys);
});

test("DoD2: a non-leap entry added right after a both entry does not inherit the flag", async () => {
  const keys = await markerKeys();
  const page = await loadPage();
  const first = { name: "Thầy", day: 21, month: 3, leap: true, both: true };
  await add(page, first);
  await addAfterUnticking(page, { name: "U", day: 6, month: 10 });
  const out = stored(page);
  assert.equal(out.gio.length, 2);
  assert.deepEqual(out.gio[0], first);
  assertNotBoth(out.gio[1], { name: "U", day: 6, month: 10, leap: false });
  assertMarker(page.document, 0, keys, "en");
  assertNoMarker(page.document, 1, keys);
});

// ================================================================= DoD 3: vi / en
test("DoD3: the language toggle switches the checkbox label en -> vi -> en", async () => {
  const page = await loadPage();
  const toggle = page.document.getElementById("lang-toggle");
  const key = assertBoxLabel(page.document, "en");
  toggle.click();
  await settle();
  assert.equal(assertBoxLabel(page.document, "vi"), key);
  toggle.click();
  await settle();
  assert.equal(assertBoxLabel(page.document, "en"), key);
});

test("DoD3: a Vietnamese visitor sees the label and list marker in Vietnamese, and toggling translates both", async () => {
  const keys = await markerKeys();
  const page = await loadPage({ language: "vi-VN" });
  assertBoxLabel(page.document, "vi");
  await add(page, { name: "Mệ ngoại", day: 15, month: 8, leap: true, both: true });
  assertMarker(page.document, 0, keys, "vi");
  page.document.getElementById("lang-toggle").click();
  await settle();
  assertBoxLabel(page.document, "en");
  assertMarker(page.document, 0, keys, "en");
});

test("DoD3: a stored language choice applies to the label on load, and toggling keeps a ticked box ticked", async () => {
  const page = await loadPage({ language: "en-GB", storage: makeStorage({ "amlich-ics.lang": "vi" }) });
  assertBoxLabel(page.document, "vi");
  await setBox(page.document.getElementById("gio-leap"), true);
  await setBox(bothBox(page.document), true);
  page.document.getElementById("lang-toggle").click();
  await settle();
  assertBoxLabel(page.document, "en");
  assert.equal(bothBox(page.document).checked, true);
});
