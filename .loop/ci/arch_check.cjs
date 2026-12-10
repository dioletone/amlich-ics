#!/usr/bin/env node
// Module boundary check (harness slice L14). No npm dependencies; Node >= 18.
// Reads .loop/arch-rules.json ({modules:[{id, paths:[globs], mutation?, threshold?}], forbidden:[{from, to}]}), parses
// every JS/TS source file statically (ES `import ... from './x.js'`, `export ... from`, `import('./x.js')`,
// `require('./x.js')`) and fails (exit 1) when a file of module A imports a file of module B and {from:A, to:B} is forbidden.
//
//   node .loop/ci/arch_check.cjs [--root DIR] [--rules FILE]      check (exit 0 ok, 1 violation, 2 bad rules)
//   node .loop/ci/arch_check.cjs --stryker-config                 print a Stryker config for the mutation modules (exit 3 when none)
//   node .loop/ci/arch_check.cjs --compact-report FILE            print "MUTATION_REPORT_JSON=<one line>" from a Stryker JSON report
// This file and arch-rules.json live under .loop/ and are gate files: the builder cannot edit them.
"use strict";
const fs = require("fs");
const path = require("path");

const SRC = /\.(?:[cm]?js|ts|tsx|jsx)$/;
const SKIP = new Set(["node_modules", ".git", ".loop", "coverage", "reports", ".stryker-tmp"]);
const EXTS = [".js", ".mjs", ".cjs", ".ts", ".tsx", ".jsx", ".json"];

function globToRegExp(glob) {
  let re = "";
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i];
    if (c === "*") {
      if (glob[i + 1] === "*") {
        if (glob[i + 2] === "/") { re += "(?:.*/)?"; i += 2; } else { re += ".*"; i += 1; }
      } else re += "[^/]*";
    } else if (c === "?") re += "[^/]";
    else re += c.replace(/[.+^${}()|[\]\\]/g, "\\$&");
  }
  return new RegExp("^" + re + "$");
}

function loadRules(file) {
  const rules = JSON.parse(fs.readFileSync(file, "utf8"));
  if (!rules || !Array.isArray(rules.modules)) throw new Error("arch-rules.json: 'modules' must be an array");
  const ids = new Set();
  for (const m of rules.modules) {
    if (!m.id || !Array.isArray(m.paths) || !m.paths.length) throw new Error(`arch-rules.json: module ${m.id} needs paths`);
    ids.add(m.id);
    m.res = m.paths.map(globToRegExp);
  }
  rules.forbidden = rules.forbidden || [];
  for (const f of rules.forbidden) {
    if (!ids.has(f.from) || !ids.has(f.to)) throw new Error(`arch-rules.json: forbidden rule ${f.from} -> ${f.to} names an unknown module`);
  }
  return rules;
}

const moduleOf = (rules, rel) => rules.modules.find((m) => m.res.some((r) => r.test(rel)));

// Blank out comments (keeping newlines and offsets); mark string-literal contents so keywords inside strings are ignored.
function scan(src) {
  const code = src.split("");
  const inStr = new Array(src.length).fill(false);
  let i = 0;
  while (i < src.length) {
    const c = src[i], n = src[i + 1];
    if (c === "/" && n === "/") {
      while (i < src.length && src[i] !== "\n") code[i++] = " ";
    } else if (c === "/" && n === "*") {
      while (i < src.length && !(src[i] === "*" && src[i + 1] === "/")) { if (src[i] !== "\n") code[i] = " "; i++; }
      if (i < src.length) { code[i] = " "; code[i + 1] = " "; i += 2; }
    } else if (c === '"' || c === "'" || c === "`") {
      i++;
      while (i < src.length && src[i] !== c) {
        if (src[i] === "\\") { inStr[i] = true; i++; }
        if (c !== "`" && src[i] === "\n") break;
        inStr[i] = true; i++;
      }
      i++;
    } else i++;
  }
  return { code: code.join(""), inStr };
}

const PATTERNS = [
  /\bimport\s*(?:[\w*${}\s,]*?\s*from\s*)?(["'])([^"'\n]+)\1/g,        // import x from 'y' / import 'y'
  /\bexport\s*(?:\*|\{[^}]*\})(?:\s*as\s+\w+)?\s*from\s*(["'])([^"'\n]+)\1/g, // export ... from 'y'
  /\bimport\s*\(\s*(["'])([^"'\n]+)\1\s*\)/g,                           // import('y')
  /\brequire\s*\(\s*(["'])([^"'\n]+)\1\s*\)/g,                          // require('y')
];

function importsOf(src) {
  const { code, inStr } = scan(src);
  const out = [];
  for (const re of PATTERNS) {
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(code))) {
      if (inStr[m.index]) continue;
      const line = src.slice(0, m.index).split("\n").length;
      out.push({ spec: m[2], line });
    }
  }
  return out;
}

function resolveSpec(root, fromRel, spec) {
  if (!spec.startsWith(".")) return null; // bare specifier: a package, not a module of ours
  const base = path.resolve(root, path.dirname(fromRel), spec);
  const cands = [base, ...EXTS.map((e) => base + e), ...EXTS.map((e) => path.join(base, "index" + e))];
  const hit = cands.find((p) => fs.existsSync(p) && fs.statSync(p).isFile());
  return path.relative(root, hit || base).split(path.sep).join("/");
}

function walk(root, dir = root, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.isDirectory()) { if (!SKIP.has(e.name)) walk(root, path.join(dir, e.name), out); }
    else if (SRC.test(e.name)) out.push(path.relative(root, path.join(dir, e.name)).split(path.sep).join("/"));
  }
  return out.sort();
}

function check(root, rules) {
  const bad = [];
  let files = 0, imports = 0;
  for (const rel of walk(root)) {
    const from = moduleOf(rules, rel);
    if (!from) continue;
    files++;
    for (const imp of importsOf(fs.readFileSync(path.join(root, rel), "utf8"))) {
      const target = resolveSpec(root, rel, imp.spec);
      if (!target) continue;
      imports++;
      const to = moduleOf(rules, target);
      if (to && to.id !== from.id && rules.forbidden.some((f) => f.from === from.id && f.to === to.id)) {
        bad.push(`${rel}:${imp.line} imports '${imp.spec}' (${target}): ${from.id} must not depend on ${to.id}`);
      }
    }
  }
  return { bad, files, imports };
}

function strykerConfig(root, rules) {
  const mods = rules.modules.filter((m) => m.mutation === true);
  if (!mods.length) return null;
  let cmd = 'node --test "tests/**/*.test.mjs"';
  try { cmd = JSON.parse(fs.readFileSync(path.join(root, ".loop/config.json"), "utf8")).test_cmd || cmd; } catch (_) { /* default */ }
  return {
    testRunner: "command",
    commandRunner: { command: cmd },
    mutate: [...new Set(mods.flatMap((m) => m.paths))],
    coverageAnalysis: "off",
    reporters: ["clear-text", "json"],
    jsonReporter: { fileName: "reports/mutation/mutation.json" },
    tempDirName: ".stryker-tmp",
    thresholds: { high: 90, low: 70, break: null },
  };
}

// One log line the harness (mutation_report.py) reads back: killed mutants are only counted, the rest are listed.
function compactReport(file) {
  const rep = JSON.parse(fs.readFileSync(file, "utf8"));
  const files = {};
  for (const [name, f] of Object.entries(rep.files || {})) {
    const keep = [];
    let killed = 0;
    for (const m of f.mutants || []) {
      if (m.status === "Killed" || m.status === "Timeout") killed++;
      else keep.push({ id: m.id, mutatorName: m.mutatorName, status: m.status, line: m.location && m.location.start.line });
    }
    files[name] = { killed, mutants: keep };
  }
  return "MUTATION_REPORT_JSON=" + JSON.stringify({ files });
}

function main(argv) {
  const arg = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d; };
  if (argv.includes("--compact-report")) { console.log(compactReport(arg("--compact-report"))); return 0; }
  const root = path.resolve(arg("--root", process.cwd()));
  const rulesFile = path.resolve(arg("--rules", path.join(root, ".loop/arch-rules.json")));
  if (!fs.existsSync(rulesFile)) { console.log(`arch_check: no ${path.relative(root, rulesFile)}; nothing to check`); return argv.includes("--stryker-config") ? 3 : 0; }
  let rules;
  try { rules = loadRules(rulesFile); } catch (e) { console.error("arch_check: " + e.message); return 2; }
  if (argv.includes("--stryker-config")) {
    const cfg = strykerConfig(root, rules);
    if (!cfg) { console.error("arch_check: no module has mutation: true"); return 3; }
    console.log(JSON.stringify(cfg, null, 2));
    return 0;
  }
  const { bad, files, imports } = check(root, rules);
  if (bad.length) {
    console.error("arch_check: FORBIDDEN import(s), see the Architecture map in AGENTS.md:");
    for (const b of bad) console.error("  " + b);
    return 1;
  }
  console.log(`arch_check: ok (${files} module files, ${imports} relative imports, ${rules.forbidden.length} forbidden rules)`);
  return 0;
}

process.exitCode = main(process.argv.slice(2));
