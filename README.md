# Âm lịch ICS

Turn giỗ, rằm and Tết into calendar files for Google, Apple or Outlook — built in your browser, no account.

Live: https://dioletone.github.io/amlich-ics/

## How it is built

Built by Claude Code on my harness: a daily loop picks one small issue, writes locked acceptance tests first,
implements it, and merges only when CI (tests, test-lock, diff-size) is green. A post-merge verifier reverts any
merge that turns `main` red. Progress is tracked per feature in [`features.json`](features.json).

## Run it locally

```sh
./init.sh          # checks + local server on http://localhost:8000
node --test "tests/**/*.test.mjs"
```

## License

MIT — see [LICENSE](LICENSE).
