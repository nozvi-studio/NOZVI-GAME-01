# Performance and code-structure optimization plan (DRAFT)

> Status: draft, 2026-12-18. Priorities are hypotheses until Phase 0 numbers and the two agy reports
> (performance, code structure) are in. Each hypothesis below is kept or dropped on device evidence.

## Goal

Smooth play and lower battery/heat on a mid-range Android phone, with no visible change the owner has
not approved, and code that is easier to change. Reference device: Xiaomi 11T (vili), Android 14,
1080x2400, dpr ~2.75, Android System WebView 159.

## Rules

- Measure first. No optimization merges without a before/after number from the reference device.
- One hypothesis per commit, on a `perf/` branch cut from `release/v1.0.0`; behaviour unchanged.
- Tech fixes are pre-approved. Anything the player can see or hear (resolution, density, motion,
  sound) goes to the owner with a side-by-side first.
- Before done: `npm run typecheck`, `npm test`, `content:validate` if levels touched; update
  `STATUS.md` and `CHANGELOG.md`.

## Phase 0 — Baseline (debug APK on the reference device)

Scenarios, each run 3 times after a cold start:

| ID | Scenario | Why |
| --- | --- | --- |
| S1 | Menu idle 30 s | idle cost: background sky, motes, infinite tweens |
| S2 | Level map: scroll a whole chapter | galaxy art, parallax, meteors |
| S3 | Play 3-8 idle 30 s, then drag/rotate pieces 30 s | board, masks, link threads, time bar |
| S4 | Win 1-1 (victory sequence) | dust, outro audio, card |
| S5 | Cold start to menu | WebView init, JS parse, fonts, audio decode |
| S6 | 5 min of continuous play | thermal throttling, memory growth |

Metrics and tools:

- `adb shell dumpsys gfxinfo com.nozvi.mirror` (reset before each run): janky-frame %, p50/p90/p99
  frame time. Note: WebView frames may need `framestats` or Chrome remote DevTools to be complete.
- Chrome remote DevTools (`chrome://inspect`) Performance panel: main-thread JS per frame, GC events,
  long tasks; Memory: JS heap.
- `dumpsys meminfo com.nozvi.mirror`: total PSS, Graphics/GL.
- `dumpsys thermalservice` and `dumpsys battery` (temperature, current) at start and end of S6.
- In-game dev overlay (to build, behind a dev launch param): fps, draw calls / batches per frame,
  live game objects, active tweens, texture memory estimate.
- S5: timestamp marks at boot, fonts ready, Phaser ready, audio bank ready, menu first frame.

Output: `docs/reports/2026-12-18-perf-baseline/` (numbers, script, screenshots).

## Phase 0 result (Redmi 12, 2026-12-18) — re-ranking

Full numbers in `docs/reports/2026-12-18-perf-baseline/README.md`. Game fps: menu 46, play 45,
**level map 15**; main thread 96–100% busy on every screen; the CPU profile is dominated by
`Graphics` re-render + Earcut. New order:

1. **H4 first** (static/rarely-changing Graphics → baked textures or redraw-only-on-change), map
   first, then play (board/HUD), then menu. Measure after each batch.
2. **H1 + H3** (fps cap / idle throttling, render config): cheap; mostly saves battery and heat.
3. Lifecycle leak in `MenuScene.ambientMotes` (structure report) — small fix, check repeat visits.
4. H5/H6/H7 only if the profile still shows them after H4.
5. H2 (render resolution) only if GPU-bound after the CPU work; needs the owner's eye.
6. Memory: ~0.9 GB graphics vs ~0.2 GB JS-visible textures — investigate separately (H8/H5 texture
   sizes, RenderTargets).

Implementation plan for round 1 (H4 + menu leak): `docs/superpowers/plans/2026-12-18-perf-static-graphics.md`.

## Phase 1 — Performance hypotheses (original ranking, kept for reference)

| # | Hypothesis | Evidence in code | Change to try | Visible? |
| --- | --- | --- | --- | --- |
| H1 | Game renders 60 fps even when nothing moves (menu, map at rest, idle board) | `BackgroundScene.update` always runs; many `repeat: -1` tweens (galaxy/*, menu, loading) | Idle throttling: lower fps or skip render when no tween/input/animation is active; pause infinite tweens off-screen | No (if done right) |
| H2 | Fill rate: buffer = physical pixels (~2.6 M px on the 11T) | `viewport.ts` `MAX_DPR = 3`, `main.ts` Scale.NONE | Cap the render dpr lower (e.g. 2) or adapt on measured frame time | Yes: owner compares sharpness |
| H3 | No `render` config tuned | `main.ts` Phaser.Game config | `powerPreference`, `antialias` (native-res buffer may not need it), `batchSize`, `fps.target/limit` | No |
| H4 | Graphics redrawn every frame | `hud/TimeBar.ts:71` clears and redraws rounded rects + gloss bands every frame; link threads, hint sparks, victory dust | Bake shapes once; scale/crop images instead; redraw only on change | No |
| H5 | GeometryMask costs stencil flushes | `board/BoardRenderer.ts` ~211-214, 889-898, 1032; `transitions/playChoreography.ts:61` | Bake masked results, use BitmapMask, or avoid masks during drags | No |
| H6 | Batch breaks (ADD blend, Text textures, texture swaps) | 7 `setBlendMode` sites, `Phaser.Text` in HUD | Group same-blend objects; atlas runtime textures; cache static text | No |
| H7 | Per-frame allocations cause GC jank | `update()` in Play/Menu/LevelSelect/Loading/Background scenes | Reuse objects/arrays in hot paths | No |
| H8 | Cold start | font wait up to 3 s, synth `renderAll` at boot, WAV decode, SVG rasterization | Defer synth render, compress audio (OGG/AAC), pre-raster galaxy art to WebP | Maybe (audio quality check) |
| H9 | Hidden scenes still update/render | scene stack under the director | Sleep scenes that are fully covered | No |

Already in place (keep): parallax stars baked, lazy galaxy art + one-time map intro, piece sheen baked
lazily, level data compacted, Phaser in its own chunk, `game.loop.sleep()` on app background
(`main.ts` ~344).

## Phase 2 — Code structure (after the agy structure report)

Report: `docs/reports/2026-12-18-perf-baseline/agy-structure-research.md`. Ranked by value/effort:
(1) lifecycle leaks — reset `ambientMotes` / `chapterAtmosphereFx` on create, remove the looping logo
timers before a rebuild; (2) one `onShutdown()` in `PlayScene` + `FeedbackDirector.destroy()`;
(3) move board-space math out of `presentation` so `application` stops importing it, and add an
import-boundary test for `domain`/`application`; (4) one progress repository via a registry
accessor; (5) split the big scenes (below); (6) UI texture atlas and evicting scene-scoped textures.

Original placeholders:

- Split the largest files (`BoardRenderer` 1211, `LevelSelectScene` 1209, `PlayScene` 1156,
  `MenuScene` 937, `Hud` 811) into components/systems with clear ownership.
- One lifecycle helper for listeners, tweens, timers and textures tied to a scene's SHUTDOWN.
- Texture pipeline: runtime `TextureFactory` / `PieceTextureCache` vs build-time atlas.
- Refactors go on their own `refactor/` branch, never mixed with perf commits, protected by tests.

## Open decisions for the owner

- H2 render resolution: how much sharpness can be traded for smoothness and battery.
- Low-end tier: lower star density / motion on weak devices (noted in `STATUS.md`).
- H8 audio format change (needs a listen).
