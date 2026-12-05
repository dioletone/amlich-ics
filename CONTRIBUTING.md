# Contributing

Most changes here come from an automated daily build loop. Issues are only picked up when they are written by the
repository owner and pass the issue linter (Value, Size XS|S, Given/When/Then, Do-NOT, Feature id).

- PR titles are Conventional Commits (`feat: …`, `fix: …`).
- Tests under `tests/acceptance/` listed in `.loop/locked-tests.txt` are locked: no PR may edit them.
- A PR changes at most 300 lines in at most 8 files outside tests; larger work is split.
- Changes to `.github/`, `.loop/` or other gate files are reviewed by a human.
