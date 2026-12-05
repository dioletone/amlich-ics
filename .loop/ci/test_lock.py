#!/usr/bin/env python3
"""test-lock CI job (docs/loop-architecture.md §3.1). Stdlib only; copied into product repos as .loop/ci/test_lock.py.

Usage: python3 .loop/ci/test_lock.py <base-ref>        (e.g. origin/main; exit 1 = locked tests were touched)

Rules over the commits base..HEAD:
- At most one *lock commit*: message contains the trailer `Loop-Lock: tests`, and it touches only files under the
  acceptance dir plus .loop/locked-tests.txt. It may ADD files/entries; it may not change files already locked on base.
- Every other commit must not touch any locked file (base list ∪ lock-commit list) nor .loop/locked-tests.txt.
- Exception: a commit with the trailer `Loop-Revert: <sha>` whose diff is exactly the inverse of <sha> (same
  patch-id) — the post-merge verifier's auto-revert — may remove locked tests and list entries.
- Every entry's sha256 in .loop/locked-tests.txt must match the file at HEAD.
"""
import hashlib, subprocess, sys
from pathlib import Path

LIST = ".loop/locked-tests.txt"
ACCEPT = "tests/acceptance/"


def git(*a):
    return subprocess.run(["git", *a], text=True, capture_output=True, check=True).stdout


def parse(text):
    out = {}
    for line in (text or "").splitlines():
        if line.strip() and not line.startswith("#"):
            sha, _, path = line.strip().partition("  ")
            out[path.strip()] = sha.strip()
    return out


def listed_at(ref):
    try:
        return parse(git("show", f"{ref}:{LIST}"))
    except subprocess.CalledProcessError:
        return {}


def patch_id(*diff_args):
    d = subprocess.run(["git", "diff", *diff_args], text=True, capture_output=True, check=True).stdout
    r = subprocess.run(["git", "patch-id", "--stable"], input=d, text=True, capture_output=True, check=True).stdout
    return r.split()[0] if r.strip() else None


def exact_revert(c):
    """True when commit c carries `Loop-Revert: <sha>` and undoes exactly <sha>."""
    m = [l.split(":", 1)[1].strip() for l in git("log", "-1", "--format=%B", c).splitlines()
         if l.startswith("Loop-Revert:")]
    if not m:
        return False
    try:
        undo = patch_id(m[0], f"{m[0]}^")        # the inverse of the reverted commit
        return undo is not None and undo == patch_id(f"{c}^", c)
    except subprocess.CalledProcessError:
        return False


def check(base):
    errs = []
    mb = git("merge-base", base, "HEAD").strip()
    base_locked = listed_at(mb)
    commits = git("rev-list", "--reverse", f"{mb}..HEAD").split()
    locks = [c for c in commits if "Loop-Lock: tests" in git("log", "-1", "--format=%B", c)]
    if len(locks) > 1:
        errs.append(f"more than one lock commit: {', '.join(c[:8] for c in locks)}")
    locked = dict(base_locked)
    for c in locks[:1]:
        files = git("diff-tree", "--no-commit-id", "--name-only", "-r", c).split()
        stray = [f for f in files if f != LIST and not f.startswith(ACCEPT)]
        if stray:
            errs.append(f"lock commit {c[:8]} touches non-test files: {', '.join(stray[:5])}")
        changed = [f for f in files if f in base_locked]
        if changed:
            errs.append(f"lock commit {c[:8]} changes tests locked on base: {', '.join(changed[:5])}")
        locked.update(listed_at(c))
    for c in commits:
        if c in locks[:1] or exact_revert(c):
            continue
        files = set(git("diff-tree", "--no-commit-id", "--name-only", "-r", c).split())
        hit = sorted(f for f in files if f in locked or f == LIST)
        if hit:
            errs.append(f"commit {c[:8]} edits locked tests: {', '.join(hit[:5])}")
    for path, sha in listed_at("HEAD").items():
        if not Path(path).exists() and any(exact_revert(c) for c in commits):
            continue
        p = Path(path)
        if not p.exists():
            errs.append(f"locked test deleted: {path}")
        elif hashlib.sha256(p.read_bytes()).hexdigest() != sha:
            errs.append(f"locked test hash mismatch: {path}")
    return errs


if __name__ == "__main__":
    errs = check(sys.argv[1] if len(sys.argv) > 1 else "origin/main")
    for e in errs:
        print("test-lock:", e)
    print("test-lock: ok" if not errs else f"test-lock: FAIL ({len(errs)})")
    sys.exit(1 if errs else 0)
