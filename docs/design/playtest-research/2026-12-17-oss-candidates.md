# Open-source candidates for Nozvi (2026-12-17)

Research by a Claude subagent (read-only), checked by the lead. Every repo was looked up with `gh api repos/<owner>/<name>` on 2026-12-17 (stars, licence, last push). The lead re-checked the bundle and level-data figures below.

## Codebase facts that set the priorities (lead-verified)

- `dist/assets/main-*.js` is 3.5 MB, plus `phaser-*.js` at 1.48 MB.
- `src/content/levels/` holds 15 MB of JSON for 58 levels (about 260 KB each), imported statically by `src/content/catalog.ts`. In `2-13.json` (150 KB), `pieces[].cells` takes 112 KB and `targetCells` 37 KB: grid bitmaps stored as JSON number arrays.
- The board rules work on a cell grid (`src/domain/mask.ts`, `Uint8Array`), so polygon boolean libraries are not needed for the rules.
- Audio: three music `.m4a` files of about 3.6 to 4.0 MB each; 39 effect `.wav` files, 1.25 MB in total.

## Ranked candidates (MIT, Apache, ISC or BSL only)

| # | Candidate | Licence | Fit | Effort | Tech or GDD |
|---|---|---|---|---|---|
| 1 | btd/rollup-plugin-visualizer | MIT | dev only, `vite.config.ts`: shows what fills the 3.5 MB chunk | XS | TECH |
| 2 | Compact or lazy level data (no library) | n/a | `content:author` output step, `catalog.ts`: encode cells as bitsets or RLE, or derive them from `shapeKind`/`frameSize`; load each chapter with `import()` | S–M | TECH |
| 3 | microsoft/playwright | Apache-2.0 | `e2e/`: replay solver solutions for every level and assert a win; screenshot tests; `_android` can attach to the WebView | M | TECH |
| 4 | mapbox/pixelmatch (+ reg-viz/reg-suit) | ISC / MIT | pixel diffs for board and HUD renders | S | TECH |
| 5 | Re-encode music to Opus/OGG with the system ffmpeg (build time only) | n/a | `scripts/audio/`; music could drop from about 11 MB to 4–6 MB | S | TECH (owner listens before sign-off) |
| 6 | pmndrs/detect-gpu | MIT | `src/engine/core/platform/`: quality tiers for parallax and particles (bundle its benchmark data, no CDN) | S–M | TECH (the tiers are GDD) |
| 7 | mrdoob/stats.js | MIT | dev-only FPS overlay | XS | TECH |
| 8 | BabylonJS/Spector.js | MIT | dev-only WebGL draw-call inspection | XS | TECH |
| 9 | cocopon/tweakpane | MIT | live tuning of `FEEDBACK_TOKENS`/`VICTORY_TOKENS` in dev | S | TECH (the values are GDD) |
| 10 | rexrainbow/phaser3-rex-notes | MIT | pick single plugins only (shake, flash, UI) | S each | Mixed |
| 11 | capacitor-community/native-audio | MIT | only if WebView sound lag is measured on a low-end phone | M–L | TECH |
| 12 | `@capacitor/splash-screen` | MIT | hold the native splash until the boot gate is ready | S | TECH |
| 13 | countertype/clipper2-ts | BSL-1.0 | only for drawing merged outlines; upstream Clipper2 is archived | M | TECH |

## Rejected

- ffmpeg-static (GPL-3.0); ffmpeg.wasm (LGPL/GPL core); the Common Lisp tangram solver (GPL-3.0).
- Other tangram solvers: no licence or abandoned. tangram-ga: continuous polygons, last push 2019.
- polygon-clipping, martinez, polyclip-ts: not needed on a grid. clipper-lib: no licence. Clipper2-WASM: extra weight.
- phaser3-juice-plugin: abandoned since 2020. free-tex-packer and squoosh: only 4 PNGs in the game.
- phaserjs/custom-build: stale and fragile; revisit after #2. audiosprite: stale.
- Colour-blind libraries: licences unclear; write a palette by hand instead.

## Not verified

- Opus/OGG support in the Android WebView (needs a device test).
- Playwright `_android` with this Capacitor 8 setup.
- No open-source repo was found for difficulty estimation or hints in shape puzzles; `src/content/difficulty.ts` is already ahead of what was found.
