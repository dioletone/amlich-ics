// Acceptance tests for issue #5 — vi/en language toggle (F-07, partial).
// No DOM library is available (no dependencies), so these tests load index.html into a
// small in-memory DOM, run the page's own <script>s against it with a fake navigator and
// localStorage, and check what a visitor would see.
import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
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
let winListeners = {};
let bust = 0;
const GLOBALS = ["window", "self", "document", "navigator", "localStorage", "location", "Event", "CustomEvent", "HTMLElement", "Element", "Node", "requestAnimationFrame", "addEventListener", "removeEventListener", "dispatchEvent", "matchMedia"];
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

function installGlobals({ language, languages, storage, document }) {
  if (!saved) saved = Object.fromEntries(GLOBALS.map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
  winListeners = {};
  const nav = { language, languages: languages ?? [language], userAgent: "node-acceptance" };
  const def = (k, v) => Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true });
  def("window", globalThis); def("self", globalThis);
  def("document", document); def("navigator", nav); def("localStorage", storage);
  def("location", { href: INDEX_URL.href, hash: "", search: "", pathname: "/index.html", origin: "null" });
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
async function loadPage({ language = "en-US", languages, storage = makeStorage() } = {}) {
  const document = new Document(readIndex());
  installGlobals({ language, languages, storage, document });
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
  return { document, storage };
}

function findToggle(document) {
  const buttons = document.querySelectorAll("button, [role=button]");
  assert.ok(buttons.length > 0, "the page must have a language toggle button");
  if (buttons.length === 1) return buttons[0];
  const hit = buttons.find((b) =>
    /lang|i18n|ngôn ngữ|ngon-ngu/i.test([b.id, b.className, ...b.attributes.map((a) => `${a.name}=${a.value}`)].join(" ")) ||
    /^\s*(en|vi|english|tiếng việt|vn)\b/i.test(b.textContent));
  assert.ok(hit, "could not identify the language toggle button among several buttons");
  return hit;
}

const norm = (s) => s.replace(/\s+/g, " ").trim();
function assertShows(document, strings, lang) {
  assert.equal(document.documentElement.getAttribute("lang"), lang, `<html lang> should be "${lang}"`);
  const tagged = document.querySelectorAll("[data-i18n]");
  assert.ok(tagged.length > 0, "page must have data-i18n elements");
  for (const el of tagged) {
    const key = el.getAttribute("data-i18n");
    assert.equal(norm(el.textContent), norm(strings[lang][key]), `[data-i18n="${key}"] should show the ${lang} string`);
  }
}
const heading = (d) => d.querySelector("main h1") ?? d.querySelector("h1");
const intro = (d) => d.querySelector("main p");

// ================================================================= DoD 1: dictionary
test("DoD1: i18n.js exports strings with vi and en entries whose key sets are identical", async () => {
  const strings = await loadStrings();
  const vi = Object.keys(strings.vi).sort();
  const en = Object.keys(strings.en).sort();
  assert.ok(vi.length > 0, "vi must define at least one string");
  assert.deepEqual(vi, en, "vi and en must have identical key sets");
});

test("DoD1: every data-i18n key in index.html is defined in both languages, and no value is empty", async () => {
  const strings = await loadStrings();
  const keys = i18nKeysInHtml(readIndex());
  assert.ok(keys.length >= 2, "index.html must tag at least the heading and intro with data-i18n");
  for (const key of keys) {
    assert.ok(key.trim(), "data-i18n keys must not be blank");
    for (const lang of ["vi", "en"]) {
      assert.ok(Object.hasOwn(strings[lang], key), `strings.${lang} is missing key "${key}"`);
      assert.equal(typeof strings[lang][key], "string", `strings.${lang}["${key}"] must be a string`);
      assert.ok(strings[lang][key].trim().length > 0, `strings.${lang}["${key}"] must not be empty`);
    }
  }
  for (const lang of ["vi", "en"])
    for (const [k, v] of Object.entries(strings[lang]))
      assert.ok(typeof v === "string" && v.trim().length > 0, `strings.${lang}["${k}"] must be a non-empty string`);
});

test("DoD1: heading and intro are tagged, Vietnamese strings are NFC and actually Vietnamese", async () => {
  const strings = await loadStrings();
  const document = new Document(readIndex());
  for (const el of [heading(document), intro(document)]) {
    assert.ok(el, "heading and intro must exist in <main>");
    assert.ok(el.getAttribute("data-i18n"), `<${el.localName}> must carry a data-i18n key`);
  }
  const introKey = intro(document).getAttribute("data-i18n");
  assert.notEqual(norm(strings.vi[introKey]), norm(strings.en[introKey]), "vi intro must differ from en intro");
  assert.match(strings.vi[introKey], /[ăâđêôơưàáạảãèéẹẻẽìíịỉĩòóọỏõùúụủũỳýỵỷỹ]/i, "vi intro should contain Vietnamese diacritics");
  for (const lang of ["vi", "en"])
    for (const [k, v] of Object.entries(strings[lang]))
      assert.equal(v, v.normalize("NFC"), `strings.${lang}["${k}"] must be NFC-normalized`);
});

test("Do-NOT: <title> and <main> stay, no external fonts or scripts are loaded", () => {
  const html = readIndex();
  assert.match(html, /<title>[^<]+<\/title>/);
  assert.match(html, /<main[\s>]/);
  assert.doesNotMatch(html, /<script[^>]+src\s*=\s*["']?(https?:)?\/\//i, "no external scripts");
  assert.doesNotMatch(html, /<link[^>]+href\s*=\s*["']?(https?:)?\/\//i, "no external stylesheets/fonts");
  assert.doesNotMatch(html, /@import|fonts\.googleapis|fonts\.gstatic/i, "no external fonts");
  assert.match(html, /<script[^>]*>/i, "the page must include a script that applies translations");
});

// ================================================================= DoD 2: vi browser
test('DoD2: browser language "vi-VN" -> heading and intro in Vietnamese, <html lang="vi">', async () => {
  const strings = await loadStrings();
  const { document } = await loadPage({ language: "vi-VN", languages: ["vi-VN", "vi", "en-US"] });
  assert.equal(norm(heading(document).textContent), norm(strings.vi[heading(document).getAttribute("data-i18n")]));
  assert.equal(norm(intro(document).textContent), norm(strings.vi[intro(document).getAttribute("data-i18n")]));
  assertShows(document, strings, "vi");
});

test('DoD2: bare browser language "vi" -> whole page in Vietnamese, <html lang="vi">', async () => {
  const strings = await loadStrings();
  const { document } = await loadPage({ language: "vi", languages: ["vi"] });
  assertShows(document, strings, "vi");
  assert.notEqual(norm(intro(document).textContent), norm(strings.en[intro(document).getAttribute("data-i18n")]));
});

// ================================================================= DoD 3: toggle + persistence
test("DoD3: clicking the toggle on a Vietnamese page switches strings and lang to English", async () => {
  const strings = await loadStrings();
  const { document } = await loadPage({ language: "vi-VN" });
  assertShows(document, strings, "vi");
  findToggle(document).click();
  await tick();
  assertShows(document, strings, "en");
});

test("DoD3: the choice is kept in localStorage and wins over the browser language on the next visit", async () => {
  const strings = await loadStrings();
  const storage = makeStorage();
  const first = await loadPage({ language: "vi-VN", storage });
  findToggle(first.document).click();
  await tick();
  assert.ok(storage.length > 0, "the language choice must be written to localStorage");
  const second = await loadPage({ language: "vi-VN", storage });
  assertShows(second.document, strings, "en");
});

test("DoD3: toggling twice returns to Vietnamese and that choice persists too (vi-VN browser, then en-GB browser)", async () => {
  const strings = await loadStrings();
  const storage = makeStorage();
  const first = await loadPage({ language: "vi-VN", storage });
  const btn = findToggle(first.document);
  btn.click(); await tick();
  assertShows(first.document, strings, "en");
  findToggle(first.document).click(); await tick();
  assertShows(first.document, strings, "vi");
  // Next visit from a browser set to British English: the stored Vietnamese choice is kept.
  const second = await loadPage({ language: "en-GB", languages: ["en-GB"], storage });
  assertShows(second.document, strings, "vi");
  findToggle(second.document).click(); await tick();
  assertShows(second.document, strings, "en");
});
