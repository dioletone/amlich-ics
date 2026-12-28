import { test } from "node:test";
import assert from "node:assert/strict";
import { encodeList } from "../share.js";

test("copy status is cleared when the list changes", async () => {
  const element = () => ({
    textContent: "", attrs: {}, on: {},
    setAttribute(k, v) { this.attrs[k] = v; },
    removeAttribute(k) { delete this.attrs[k]; },
    addEventListener(t, fn) { this.on[t] = fn; },
    replaceChildren() {}, append() {},
  });
  const els = { "copy-link": element(), "copy-status": element(), "gio-list": element() };
  const status = els["copy-status"];
  const listeners = {};
  const globals = {
    document: {
      documentElement: element(),
      getElementById: (id) => els[id] ?? null,
      createElement: element,
      querySelectorAll: () => (status.attrs["data-i18n"] ? [{ ...status, getAttribute: () => status.attrs["data-i18n"], set textContent(v) { status.textContent = v; } }] : []),
    },
    window: { addEventListener: (t, fn) => (listeners[t] = fn) },
    location: { hash: "#" + encodeList({ gio: [{ name: "A", day: 1, month: 1, leap: false }], presets: [] }), href: "https://example.test/" },
    navigator: { language: "en", clipboard: { writeText: async () => {} } },
  };
  for (const [k, value] of Object.entries(globals)) Object.defineProperty(globalThis, k, { value, configurable: true, writable: true });

  await import("../app.js");
  await els["copy-link"].on.click();
  assert.equal(status.textContent, "Link copied");

  globalThis.location.hash = "";
  listeners.hashchange();
  assert.equal(status.textContent, "");
  assert.equal(els["copy-link"].disabled, true);
});
