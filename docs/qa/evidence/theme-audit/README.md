# Theme audit harness

Screenshots every screen of the web export in light and dark (and the five tabs in Urdu RTL and at 320 px), with fixed fixtures, a fixed clock (Sun 27 Dec 2026 14:10, Asia/Karachi) and a fixed location (Karachi). Used for the brand/theme pass (`docs/design/brand-theme-pass.md`).

It serves on 127.0.0.1 only and blocks every non-loopback request at the CDP `Fetch` level, so nothing leaves the machine.

```bash
# 1. build the web export (it inlines EXPO_PUBLIC_* from .env, including an API key: keep it on tmpfs, delete it afterwards)
TMPDIR=/dev/shm npx expo export --platform web --output-dir /dev/shm/audit-web

# 2. shoot (optional 3rd argument: a regex that selects scenario names, e.g. "tab-home|prayer")
AUDIT_ROOT=/dev/shm/audit-web AUDIT_OUT=/dev/shm/audit-shots \
  node docs/qa/evidence/theme-audit/audit.js ./scenarios.js "tab-home"

# 3. clean up: the script exits its own Chrome and server; then
rm -rf /dev/shm/audit-web /dev/shm/audit-shots /dev/shm/theme-audit-chrome*
```

To compare with an older commit, export a worktree of it and shoot both. Make that worktree on the repo's own filesystem and hard-link the dependencies (`cp -al ../Sukoon-App/node_modules node_modules`). A worktree on `/dev/shm` with a symlinked `node_modules` exports a web build that shows "No routes found". The PNGs are evidence for a review, not repo content: do not commit them.

Environment: `AUDIT_ROOT` (export dir), `AUDIT_OUT` (PNG dir), `AUDIT_PORT` (8761), `AUDIT_DBG` (9461), `AUDIT_CHROME_DIR` (Chrome profile, default under /dev/shm). Needs `/usr/bin/google-chrome` and the repo's `ws` package (no puppeteer).

`scenarios.js` lists 79 scenarios (32 screens x 2 themes, 5 tabs x Urdu x 2 themes, 5 tabs at 320 px). Not capturable on web: Firebase-backed lists, audio, compass, bottom sheets. Web-renderer artefacts (Switch colours, RTL switch thumb) are not app bugs; see B1 in the design doc.
