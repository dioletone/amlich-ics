#!/usr/bin/env python3
"""diff-size CI job (docs/loop-architecture.md §2, P0 #4). Stdlib only; copied into product repos as .loop/ci/.

Usage: python3 .loop/ci/diff_size.py <base-ref> [--max-lines 300] [--max-files 8]
Counts added+deleted lines and files OUTSIDE tests (tests/, test/, *.test.*, *.spec.*, .loop/locked-tests.txt),
lockfiles and the product documents under docs/product/ (docs only; the builder cannot write there, see loop.py GUARDED). Exit 1 when either limit is exceeded. Prints one JSON line {lines, files, ok}.
"""
import argparse, json, posixpath, re, subprocess, sys

TESTS = re.compile(r"(^|/)(tests?|__tests__)/|\.(test|spec)\.[^/]+$|^\.loop/locked-tests\.txt$")
LOCKFILES = re.compile(r"(^|/)(package-lock\.json|pnpm-lock\.yaml|yarn\.lock|poetry\.lock|uv\.lock|Cargo\.lock)$")

DOCS_PRODUCT = "docs/product/"   # exact directory prefix of the normalized path: `docs/productX/a.md` is NOT exempt


def is_product_doc(path):
    return (posixpath.normpath(path) == path and path.startswith(DOCS_PRODUCT) and len(path) > len(DOCS_PRODUCT))


def measure(base):
    mb = subprocess.run(["git", "merge-base", base, "HEAD"], text=True, capture_output=True, check=True).stdout.strip()
    out = subprocess.run(["git", "diff", "--numstat", f"{mb}..HEAD"], text=True, capture_output=True, check=True).stdout
    lines, files = 0, []
    for row in out.splitlines():
        a, d, path = (row.split("\t") + ["", ""])[:3]
        path = path.split(" => ")[-1].rstrip("}")
        if TESTS.search(path) or LOCKFILES.search(path) or is_product_doc(path):
            continue
        files.append(path)
        lines += (int(a) if a.isdigit() else 0) + (int(d) if d.isdigit() else 0)
    return lines, files


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("base", nargs="?", default="origin/main")
    ap.add_argument("--max-lines", type=int, default=300)
    ap.add_argument("--max-files", type=int, default=8)
    a = ap.parse_args()
    lines, files = measure(a.base)
    ok = lines <= a.max_lines and len(files) <= a.max_files
    print(json.dumps({"lines": lines, "files": len(files), "max_lines": a.max_lines, "max_files": a.max_files, "ok": ok}))
    if not ok:
        print(f"diff-size: FAIL — {lines} changed lines / {len(files)} files outside tests "
              f"(limits {a.max_lines} / {a.max_files}). Split the issue.")
    sys.exit(0 if ok else 1)
