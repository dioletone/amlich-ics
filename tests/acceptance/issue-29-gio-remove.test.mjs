// Acceptance tests for issue #29 — remove a giỗ from the list (F-08).
// The page harness (tiny in-memory DOM) is the same as issue-20's: index.html and its scripts run
// against it, so only observable behaviour is checked: what #gio-list shows, which buttons it has,
// what location.hash becomes and which strings change.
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
const { encodeList, decodeList } = await import(new URL("share.js", ROOT).href);
const { strings } = await import(new URL("i18n.js", ROOT).href);
const bare = (h) => String(h ?? "").replace(/^#/, "");
const norm = (s) => s.replace(/\s+/g, " ").trim();
const settle = () => new Promise((r) => setTimeout(r, 10));
const g = (name, day, month, leap = false) => ({ name, day, month, leap });
const open = (gio, presets = [], opts = {}) => loadPage({ ...opts, hash: "#" + encodeList({ gio, presets }) });
const items = (document) => document.getElementById("gio-list").querySelectorAll("li");

function removeButton(li) {
  const buttons = li.querySelectorAll("button");
  assert.equal(buttons.length, 1, `each #gio-list item needs exactly one remove button: "${norm(li.textContent)}"`);
  return buttons[0];
}

async function removeAt(document, index) {
  const li = items(document)[index];
  assert.ok(li, `there is no list item at position ${index}`);
  removeButton(li).click();
  await settle();
}

/** #gio-list shows exactly these entries, in this order, and the hash encodes them with these presets. */
function assertState(page, gio, presets) {
  const shown = items(page.document);
  assert.equal(shown.length, gio.length, "number of list items");
  gio.forEach((e, i) => {
    const text = norm(shown[i].textContent);
    assert.ok(text.includes(`${e.name} — ${e.day}/${e.month}`), `item ${i} should be ${e.name} ${e.day}/${e.month}, got "${text}"`);
  });
  assert.equal(bare(page.location.hash), encodeList({ gio, presets }), "location.hash");
}

const THREE = [g("Ông nội", 15, 7), g("Bà nội", 2, 11, true), g("Cụ Tám", 30, 12)];

// ================================================================= DoD 1: remove one of several
test("DoD1: removing the second of three keeps the other two in order, with preset tet", async () => {
  const page = await open(THREE, ["tet"]);
  await removeAt(page.document, 1);
  assertState(page, [THREE[0], THREE[2]], ["tet"]);
});

test("DoD1: other values — removing the first, then the last, of four entries keeps every preset", async () => {
  const gio = [g("Dì Út", 9, 4), g("Chú Ba", 1, 1, true), g("Cô Sáu", 18, 8), g("Bác Hai", 12, 6, true)];
  const presets = ["ram", "tet"];
  const page = await open(gio, presets);
  await removeAt(page.document, 0);
  assertState(page, gio.slice(1), presets);
  await removeAt(page.document, 2);
  assertState(page, gio.slice(1, 3), presets);
});

test("DoD1: of two identical entries, only the clicked one is removed", async () => {
  const a = g("Anh Cả", 7, 2);
  const b = g("Chị Hai", 4, 9);
  const page = await open([a, b, a], ["vulan-test"]);
  await removeAt(page.document, 2);
  assertState(page, [a, b], ["vulan-test"]);
});

test("DoD1: reopening the updated link shows the same remaining list", async () => {
  const first = await open(THREE, ["tet"]);
  await removeAt(first.document, 0);
  const second = await loadPage({ hash: first.location.hash });
  assertState(second, THREE.slice(1), ["tet"]);
});

test("DoD1: an entry added through the form can be removed, and adding still works afterwards", async () => {
  const page = await open([THREE[0]], ["tet"]);
  const form = page.document.getElementById("gio-form");
  const submit = async (e) => {
    page.document.getElementById("gio-name").value = e.name;
    page.document.getElementById("gio-day").value = String(e.day);
    page.document.getElementById("gio-month").value = String(e.month);
    page.document.getElementById("gio-leap").checked = e.leap;
    form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    await settle();
  };
  const typo = g("Mẹẹ", 14, 5);
  const fixed = g("Mẹ", 14, 5);
  await submit(typo);
  await removeAt(page.document, 1);
  assertState(page, [THREE[0]], ["tet"]);
  await submit(fixed);
  assertState(page, [THREE[0], fixed], ["tet"]);
  items(page.document).forEach(removeButton);
});

// ================================================================= DoD 2: remove the only entry
test("DoD2: removing the single entry empties the list and the hash encodes an empty gio list", async () => {
  const page = await open([g("Ông nội", 15, 7)]);
  await removeAt(page.document, 0);
  assertState(page, [], []);
  assert.deepEqual(decodeList(bare(page.location.hash)), { gio: [], presets: [] });
  assert.equal(page.document.getElementById("download-ics").disabled, true, "nothing left to download");
});

test("DoD2: other values — removing the only leap entry keeps the presets and the download enabled", async () => {
  const page = await open([g("Lê Văn Bình", 29, 6, true)], ["tet", "ram"]);
  await removeAt(page.document, 0);
  assertState(page, [], ["tet", "ram"]);
  assert.equal(page.document.getElementById("download-ics").disabled, false);
});

test("DoD2: removing every entry one by one ends with an empty list that stays empty on reload", async () => {
  const page = await open(THREE);
  for (let left = THREE.length; left > 0; left--) await removeAt(page.document, 0);
  assertState(page, [], []);
  const again = await loadPage({ hash: page.location.hash });
  assertState(again, [], []);
});

// ================================================================= DoD 3: hostile names stay text
function assertTextOnly(document, names) {
  const list = document.getElementById("gio-list");
  const shown = items(document);
  assert.equal(shown.length, names.length);
  names.forEach((name, i) => {
    assert.ok(shown[i].textContent.includes(name), `name must appear verbatim as text: ${name}`);
    removeButton(shown[i]);
  });
  for (const el of list.querySelectorAll("*")) {
    assert.ok(["li", "button", "span"].includes(el.localName), `injected element <${el.localName}>`);
    const handlers = el.attributes.filter((a) => /^on/i.test(a.name));
    assert.deepEqual(handlers, [], `on* attribute on <${el.localName}>`);
  }
  assert.equal(document.querySelectorAll("img, iframe, svg").length, 0);
  assert.equal(document.querySelectorAll("script").length, 1, "no script added");
}

test("DoD3: a markup name is rendered as text beside its remove button", async () => {
  const name = "<img src=x onerror=alert(1)>";
  const page = await open([g(name, 5, 5)]);
  assertTextOnly(page.document, [name]);
});

test("DoD3: other hostile names (attribute breakout, fake button, script) stay text and remain removable", async () => {
  const names = [
    `" onmouseover="alert(1)`,
    `'><button onclick="steal()">Remove</button>`,
    `</li></ul><script>alert("x")</script><svg onload=alert(2)>`,
  ];
  const gio = names.map((n, i) => g(n, i + 3, i + 8));
  const page = await open(gio, ["tet"]);
  assertTextOnly(page.document, names);
  await removeAt(page.document, 1);
  assertTextOnly(page.document, [names[0], names[2]]);
  assert.equal(bare(page.location.hash), encodeList({ gio: [gio[0], gio[2]], presets: ["tet"] }));
});

// ================================================================= DoD 4: language toggle
/** Every remove button carries a data-i18n key (on itself or a child) and shows that string in `lang`. */
function assertLabels(document, lang, count) {
  const shown = items(document);
  assert.equal(shown.length, count);
  return shown.map((li) => {
    const button = removeButton(li);
    const labelled = button.hasAttribute("data-i18n") ? button : button.querySelector("[data-i18n]");
    assert.ok(labelled, "remove button label needs a data-i18n key");
    const key = labelled.getAttribute("data-i18n");
    for (const l of ["vi", "en"]) {
      assert.equal(typeof strings[l][key], "string", `strings.${l}.${key}`);
      assert.ok(strings[l][key].trim(), `strings.${l}.${key} is empty`);
      assert.equal(strings[l][key], strings[l][key].normalize("NFC"));
    }
    assert.notEqual(strings.vi[key], strings.en[key], "label differs between vi and en");
    assert.equal(norm(labelled.textContent), norm(strings[lang][key]), `remove label in ${lang}`);
    return key;
  });
}

test("DoD4: the language toggle switches every remove button label en -> vi -> en", async () => {
  const page = await open(THREE, ["tet"]);
  const toggle = page.document.getElementById("lang-toggle");
  assertLabels(page.document, "en", 3);
  toggle.click();
  await settle();
  assertLabels(page.document, "vi", 3);
  toggle.click();
  await settle();
  assertLabels(page.document, "en", 3);
  assertState(page, THREE, ["tet"]);
});

test("DoD4: a Vietnamese visitor sees Vietnamese labels on load and after removing an entry", async () => {
  const page = await open([g("Thầy", 21, 3), g("U", 6, 10, true)], [], { language: "vi-VN" });
  assertLabels(page.document, "vi", 2);
  await removeAt(page.document, 0);
  assertLabels(page.document, "vi", 1);
  page.document.getElementById("lang-toggle").click();
  await settle();
  assertLabels(page.document, "en", 1);
});
