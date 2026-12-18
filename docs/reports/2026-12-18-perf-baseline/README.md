# Performance optimization log

> Lessons distilled into `docs/design/phaser-performance-playbook.md`.

> Running journal of the performance / code-structure optimization work, newest entries at the bottom
> of each section. Plan: `docs/superpowers/plans/2026-12-18-performance-optimization.md`.
> Raw numbers: `raw/`. Screens: `screens/`. Tools: `measure.sh`, `cdp.mjs` (copies; see "How to measure").

## Devices

| Device | SoC | Android | Screen | dpr | Refresh | WebView |
| --- | --- | --- | --- | --- | --- | --- |
| **Redmi 12** (23053RN02A, "fire") — reference low-end | MediaTek Helio G88 (MT6769) | 15 | 1080x2460 @440 dpi | 2.75 (CSS 392x894) | **90 Hz** (also 60/48/36) | 158.0.8127.92 |
| Xiaomi 11T (2107113SG, "vili") — first plugged, not measured | Dimensity 1200 | 14 | 1080x2400 @440 dpi | ~2.75 | 120 Hz | 159 |

Build measured: debug APK from `release/v1.0.0` @ fff5f70 (2026-12-18), web bundle in production mode
(`npm run android:sync` + `gradlew.bat assembleDebug`). R8 change in `android/app/build.gradle` affects
release only, not this build.

## How to measure

1. `adb` is `%LOCALAPPDATA%/Android/Sdk/platform-tools/adb.exe` (not on PATH).
2. Driving the app. `adb shell input` on MIUI/HyperOS (Redmi 12 runs HyperOS 2.0) needs **"USB
   debugging (Security settings)"** in Developer options (Mi account signed in; MIUI may ask for a
   SIM and a countdown). The switch only takes effect after **unplugging/replugging the cable and
   restarting adb** (`adb kill-server`): right after switching it on, `input tap` still failed with
   `INJECT_EVENTS`; after the replug it worked. HyperOS can turn the switch off again after a reboot
   or a long idle, so check with `adb shell input keyevent 0` (harmless) before a run.
   Fallback that MIUI never blocks: drive the WebView through the Chrome DevTools Protocol (debug
   builds expose it): `adb forward tcp:9222 localabstract:webview_devtools_remote_<pid>`, then
   `node cdp.mjs tap <cssX> <cssY>` (CSS px = physical px / 2.75), `swipe`, `eval`, `metrics`,
   `canvases`, `images`.
3. Terms dialog: measuring must not switch on analytics/ads/error reports. Set the privacy state
   directly (`nozvi.privacy.v3`: all purposes false, `decided: true`, `acceptedLegalVersion:
   '2026-11-04'`), wait ~5 s (localStorage flushes lazily; a force-stop right after loses it), then
   `location.reload()`.
4. `bash measure.sh <label> <seconds>`: resets `dumpsys gfxinfo`, waits, then logs frame stats,
   `meminfo`, battery temperature and CPU per process.
5. Caveat: `gfxinfo` measures the app's Android render thread that composites the WebView; it is a
   good proxy for what the player sees but not Phaser's own frame time. Confirm with the in-game
   probe (planned) or a DevTools Performance trace.

## Baseline — Redmi 12, 2026-12-18

| Scenario | Frames / s | Janky | Frame p50 / p90 / p99 | App CPU + WebView GPU proc | Graphics mem | Total PSS | Battery temp |
| --- | --- | --- | --- | --- | --- | --- | --- |
| S0 "Tap to enter" screen, idle 20-30 s | ~55-77 | 15% | 31-32 / 40-42 / 44-77 ms | 135% + 67% | 753-838 MB | 0.93-1.0 GB | 35 → 36 °C |
| S1 Menu idle 30 s | **~41** | **38%** | **53 / 77 / 89 ms** | 111% + 95% | 928 MB | **1.13 GB** | 39 °C |
| S2a Level map idle 20 s | **~15** | 100% | 36 / 44 / 48 ms | 107% + 126% | 973 MB | 1.16 GB | 40 °C |
| S2b Level map scrolling 18 s | ~16 | 100% | 38 / 46 / 53 ms | 105% + 139% | 973 MB | 1.16 GB | 39 °C |
| S3a Play 3-8 idle 30 s | ~47 | 23% | 32 / 46 / 93 ms | 168% + 111% | 872 MB | 1.06 GB | 40 °C |
| S3b Play 3-8 dragging pieces 22 s | ~39 | 33% | 25 / 73 / **113 ms** | 129% + 95% | 883 MB | 1.07 GB | 40 °C |
| S4 Victory 1-1 | todo | | | | | | |
| S5 Cold start | `am start` TotalTime 1.8-2.5 s to first activity frame; to menu: todo | | | | | | |
| S6 5 min play (thermal) | todo | | | | | | |

JS-side texture inventory (via CDP `queryObjects`):

| Screen | Canvases | Canvas RGBA | Images | Image RGBA |
| --- | --- | --- | --- | --- |
| S0 Tap to enter | 22 (largest: game canvas 1078x2459, two 1024x2048, three 720x~1642, two 720x1280) | 48 MB | 6 (three 1024x1024 blobs = galaxy SVG rasters) | 12 MB |
| S1 Menu | 84 | 74 MB | 6 | 12 MB |
| S2 Level map | 172-210 | 121-137 MB | 26 | 56 MB |
| S3 Play 3-8 | 79 | 60 MB | — | — |

Game-side frame rate (`fps.js`: `requestAnimationFrame` intervals over 5 s, the number Phaser actually
gets; the WebView ticks at 60 Hz here, 16.7 ms):

| Screen | rAF fps | interval p50 / p90 / p99 / max |
| --- | --- | --- |
| Menu idle | 46 | 16.7 / 33.3 / 49.9 / 50 ms |
| Level map, 15 s after entering (themes still loading) | **9.4** | 82 / 200 / 392 / 392 ms |
| Level map, 40 s after entering (steady) | **14.6** | 67 / 83 / 117 / 117 ms |
| Play 3-8 idle | 45 | 16.7 / 33.3 / 50 / 50 ms |

CPU profile of the level map at rest (`node cdp.mjs profile 5`, 0.5 ms sampling): main thread **100%
busy, ~0% idle**. Top self time, mapped back to the minified Phaser chunk:
`GraphicsWebGLRenderer` ~14%, **Earcut** (`isEarHashed`, `sortLinked`, `earcutLinked`) ~25%,
Container renderer ~9%, `batchQuad`/`batchLine`/`batchFillPath` ~17%, GC ~3%, `bufferData` ~2%.

## Findings so far

1. **Idle screens are not idle.** A static screen costs ~2 CPU cores (app + WebView GPU process) and
   renders continuously; the display runs at 90 Hz and Phaser has no `fps.limit`. Matches agy
   finding 1/3 and plan H1/H3. Battery temperature climbed 4 °C in ~3 minutes of mostly idle screens.
2. **The menu misses every frame budget** (p50 53 ms ≈ 19 fps) on the low-end device.
3. **Graphics memory ~0.75-0.93 GB**, but JS-visible textures are only ~60-86 MB. The rest is
   driver / framebuffer / compositor memory (render targets at physical resolution, RenderTextures,
   WebView buffers). Unknown split: needs a probe (renderer texture list, RenderTexture sizes) and a
   comparison with the render resolution lowered. Android `lowmemorykiller` killed other processes
   during startup.
4. **Font `Unbounded` 500/800 fails to load on device** (`[FONT] không nạp được ... DOMException`
   in logcat): the intro/loading title falls back or is late. Bug, not perf; check `src/boot.css` /
   the `.ttf` faces (agy also flagged these as 730 KB `.ttf` files).
5. Code facts confirmed by the lead (agy perf report): `BoardRenderer.syncStaticOverlays` builds
   `JSON.stringify(pieces)` every frame (`src/presentation/board/BoardRenderer.ts:569`);
   `PlayScene.update` calls `controller.getSnapshot()` three times per frame
   (`src/presentation/scenes/PlayScene.ts:517-520`); `TimeBar.update` clears and redraws rounded
   rects every frame (`src/presentation/hud/TimeBar.ts:71-92`); galaxy SVGs load without a size
   (`src/presentation/galaxy/GalaxyArtwork.ts:42`); boot waits for `Cormorant Garamond` faces
   (`src/main.ts:132-133`; still declared in `style.css`, usage in canvas to confirm).
   Corrected: agy's "LoadingScene setText every frame" is not a cost: Phaser `Text.setText` returns
   early when the text is unchanged.
6. **The level map is CPU-bound on static `Graphics`** (~15 fps at rest). Phaser 3 replays a Graphics
   object's command buffer every frame and runs Earcut on every filled path each time, even when
   nothing changed. The map scene and galaxy modules hold ~26 Graphics objects
   (`LevelSelectScene.ts` 15, `chapterEndlessGate.ts` 8, `galaxyNode.ts` 2, `ChapterTitleCard.ts` 1)
   with ~34 fill/stroke call sites. Baking static Graphics to textures (as was done for the parallax
   stars) is the top candidate; it applies to menu, HUD and board too (plan H4).
7. **Play: dragging stutters** (p99 113 ms). Profiled (3-8): main thread 96% busy at rest, 98%
   dragging. Same signature as the map: `GraphicsWebGLRenderer` + Earcut + `batchLine` /
   `batchFillPath` dominate both; game code (`JSON.stringify(pieces)`, snapshots) does not reach the
   top 15; GC ~4%. So the agy GC/allocation items are real but small next to Graphics redraw.
   **Conclusion: Graphics re-triangulated every frame is the main cost on every screen measured.**
8. **Test banner ad covered the bottom HUD row in play** (reset/rotate and the "N/3 pieces matched"
   bar). Cause found later: a leftover native banner after a page reload on the map, not the normal
   flow; also the map's end scrolled under the banner. Both fixed on `fix/banner-overlap` (see Log).
   S3 numbers above were taken with that banner on screen (one extra ad WebView).
9. Code structure (agy structure report, lead-verified): `src/application/drag.ts:17-24` and
   `playController.ts:14-15` import from `src/presentation/` (layer rule broken, no test guards it);
   `MenuScene.ambientMotes` (`MenuScene.ts:73`, pushed at `:910`) is never reset when the scene
   restarts, so each menu visit adds motes and `update` (`:849`) keeps iterating the old, destroyed
   ones — a leak that makes the menu slower on every return (to confirm on device with repeat visits);
   `createProgressRepository` is built in 6 places.

## Research

- `agy-performance-research.md`: agy, 2026-12-18, 24 sources it fetched. Lead check: Phaser source
  quotes match `node_modules/phaser` 3.90.0; docs.phaser.io Text page quote found; Android Slow
  Rendering page loads (200). Not every URL re-fetched by the lead.
- `agy-structure-research.md`: agy, 2026-12-18 (needed two resumes: plan approval, then a 15 min
  timeout). 16 sources; Discourse search was rate-limited. Lead check: layer leak, `ambientMotes`
  leak and repository instances confirmed in code; the language-change timer stacking is plausible
  but not yet traced.

## Log

- 2026-12-18 — Read the project for performance; draft plan written; two agy research briefs sent
  (performance, code structure). Debug APK built. Xiaomi 11T plugged then swapped for Redmi 12.
  Install needed MIUI "Install via USB"; input injection still blocked, so the CDP driver was written.
  Baseline S0/S1 measured. Terms accepted with every optional purpose off (no analytics/ads/Sentry
  from test runs).
- 2026-12-18 — Baseline S2 (map) and S3 (play 3-8, opened with `?scene=play&level=3-8&skipSplash=1`,
  which works in release builds). Added rAF fps probe and CPU profiler to `cdp.mjs`. Map profile
  points at Graphics + Earcut. Play profile (idle + drag) shows the same.
- 2026-12-18 — Banner check (owner asked to fix it first). In the normal flow the banner shows only on
  the map and hides in play; the overlap over the play HUD came from a page reload while on the map
  (the native banner outlives the page). Fixed on `fix/banner-overlap`: leftover banner removed on
  driver init, map scroll range minus the banner height (screens `banner-*.png`). `adb input` started
  working after the Security-settings switch plus a cable replug.
- Still to measure: S4 victory, S5 cold start to menu, S6 5-minute
  thermal run, drag profile, menu revisit (motes leak).

## Round 1 result so far (branch `perf/graphics-bake`, Redmi 12)

| Screen | Baseline | After round 1 |
| --- | --- | --- |
| Level map at rest | 14.6 fps, main thread 100% busy | **55.4 fps**, 79% busy |
| Level map scrolling | ~16 fps | **49.2 fps** |
| Level map with 18 levels done | — | 35.4 fps after T3 (before culling), p99 66 → 33 ms |
| Menu (Chapter I) | 45–46 fps | ~42 fps (measured on the build with the oversized hero; re-measure) |
| Play 3-8 at rest | 45 fps (57 without the stray banner) | 48 fps (unchanged by round 1) |
| Cold start (`am start -W`) | 1.8–2.5 s | 2.0 s |

Round 1 tasks: bake helper, baked map nodes, baked completed-node silhouettes, map row culling, menu hero drawn once, time bar redraws only on change, menu motes/timer leaks. Device re-check still owed for the menu hero size, time bar and menu revisits (phone unplugged).

## Not optimized yet (round 2 candidates, ranked)

1. **Play screen (48 fps, 97% busy)** — top of the profile: `GraphicsWebGLRenderer`, Earcut, `updateProjectionMatrix` (framebuffer switches from GeometryMasks / RenderTextures). Sources: `BoardRenderer` clears and refills `ringGraphics`, `fxGraphics`, `holeShape`, `deepHoleShape`, `deepFillGraphics`, `glowGraphics` every frame (`BoardRenderer.ts` ~294, ~403-423, ~835-882); GeometryMask per piece (`~889-900`, one mask on a parent container would cut stencil flushes from N to 1); link threads redraw while a linked piece is selected; `JSON.stringify(pieces)` every frame (`~569`, replace with a revision counter); `controller.getSnapshot()` three times per frame (`PlayScene.update`).
2. **Menu (~42 fps, 98% busy)** — the Chapter I hero was not the main cost; profile top is `batchLine` + Graphics + Earcut: logo sheen Graphics, emblem ring / sparkle Graphics (and the XOR emblem path for later chapters still redraws every frame), ripples. Find each per-frame Graphics and bake or redraw on change.
3. **Idle rendering / battery** — the game renders every frame even when nothing moves (≈2 CPU cores on a static screen, +4 °C in a few minutes). Throttle or sleep the loop when idle (no input, no running tween/animation), or cap with `fps.limit`; pause off-screen infinite tweens and galaxy-art `UPDATE` listeners on the map (culling hides them but they still update).
4. **Memory (~0.9 GB graphics vs ~0.2 GB JS-visible textures)** — find what holds it (full-screen RenderTextures at physical resolution, framebuffers, galaxy SVGs rasterised at 1024 px ≈ 59 MB → rasterise at display size; evict map textures when leaving the map). Add `webglcontextlost` / `contextrestored` breadcrumbs.
5. **Cold start** — `boot.ts` waits for the 3.5 s intro before importing `main.ts` (start the import at once); `waitForFonts` includes `Cormorant Garamond` (check if still used); the two `Unbounded` faces fail to load on the device (`DOMException`, bug) and are 730 KB `.ttf`; synth `renderAll` runs at boot although recorded files replace it; 53 WAV files decoded in parallel (WAV → OGG/AAC once ffmpeg is available).
6. **Render config** — no `render` / `fps` config in `main.ts` (try `antialias: false` at native resolution, `powerPreference`); render resolution (dpr capped at 3 → physical 1080 px wide) is the last lever and needs the owner's eye.
7. **Leaks / lifecycle** — letter and sheen tweens (`repeat: -1`) on the old logo after a language rebuild (`MenuScene` ~545-549); `LevelSelectScene.chapterAtmosphereFx` never reset across visits; one `onShutdown()` in `PlayScene` + `FeedbackDirector.destroy()` (structure report).
8. **Code structure** (agy report, `agy-structure-research.md`) — `application/drag.ts` and `playController.ts` import from `presentation` (move board-space maths out, add an import-boundary test); one progress repository via a registry accessor instead of 6 instances; split `BoardRenderer`, `LevelSelectScene`, `PlayScene`, `MenuScene`, `Hud`; UI texture atlas for `TextureFactory`.
9. **Small deferred items from round 1 reviews** — listed in the SDD ledger (`.superpowers/sdd/2026-12-18-perf-static-graphics/progress.md`, `minor (deferred)` lines; triaged by the final review).

## Task 8 — device verification of round 1 (2026-12-18, Redmi 12, final branch build)

| Check | Result |
| --- | --- |
| Menu Chapter I hero size and sharpness | Same size and position as before, sharp (`screens/after-r1-menu-hero.png`) |
| Time bar | Drains and drops stars as before (`after-r1-timebar-start.png`, `after-r1-timebar-25s.png`) |
| Menu revisits (menu → map → menu ×5, then ×3 more) | Menu fps 44 → 47, no slowdown; after GC DOM nodes 2705 → 2715 and 219 canvases both rounds: stable, i.e. cached map textures, not a leak |
| Cold start (`am start -W`, 3 runs) | 2.4 / 1.8 / 1.8 s (unchanged; round 1 did not touch startup) |
| Play 3-8 at rest / dragging | **58 fps** (was 48) / 49 fps |
| Menu at rest | 44–47 fps (was 45; still a round 2 item) |
| Level map, chapter I area (fresh progress, phone warm) | 43–45 fps (baseline 14.6 at the same place); 84% busy (was 100%) |
| Level map, chapter II area (18 levels seeded, cooler phone, Task 4 check) | 55 fps |
| 5-minute play soak (continuous drags) | CPU 57.9 °C, Android thermal status 2 (MODERATE); play fps falls to **~41** while hot. Battery 40 → 41 °C |

Takeaways for round 2:
- Thermal throttling is real on this phone within minutes of play: idle throttling / not rendering when nothing moves (round 2 item 3) moves up, right after the play screen work.
- Map chapter I still redraws Graphics each frame (current-node ripple `addCurrentNodePulse`, walked-link strokes, header), plus Container overhead.

## Alpaca intro lag (HTML/CSS in `index.html` + `src/boot.css`, measured 2026-12-18, Redmi 12)

Owner saw the "Alpaca Solutions" intro stutter. Measured with a frame probe injected before the page loads (`intro.mjs`) and a Chrome trace of the first 3.5 s (`trace.mjs`):

- The intro runs at **22–34 fps** (frame p50 21–33 ms), with a ~300 ms freeze in the first second.
- No long JS task during the animation; the cost is **GPU raster**: in 3.5 s the GPU thread spends ~1.9 s busy (`RendererRasterWorker` 1.3 s, 485 raster passes, 230 new shared images = layers re-created), the main thread ~0.84 s in `BeginMainFrame` (style/layout/paint, 114 frames). The content is re-rasterised almost every frame at full resolution (1080x2460).
- Why it re-rasterises: animations that the compositor cannot just move — the 8 logo polygons animate `transform` *inside* an SVG (`.f`, repaint each frame); 20 `clip-path` triangles (`.shard`, `.fl`) with no `will-change`; "SOLUTIONS" animates `letter-spacing` + `filter: blur` (`@keyframes track`: layout + paint every frame); the two rings scale 0.2 → 5.5 (re-raster at each new scale); the whole stage sits under a `scale(--boot-scale)` transform.
- At the end of the intro two long tasks of **0.8 s and 1.55 s** (loading `main.ts` / Phaser / building the game) freeze the screen while the intro is still visible (the 250 ms fade cannot play).
- The `Unbounded` faces declared in `boot.css` (`.ttf`) report `error`; another copy loads, so the wordmark may swap font during the intro.

Fix options (no visible change unless noted): `will-change: transform, opacity` on animated pieces; draw each logo polygon as its own small element (or pre-rendered image) so its fly-in is a composited transform; animate "SOLUTIONS" with `transform`/`opacity` instead of `letter-spacing` + blur (looks slightly different: needs the owner's eye); rings drawn at full size and scaled down→up from a small scale with `will-change`; stop the infinite `bob`/`drift` loops and hold a still final frame before the game starts loading so the long tasks do not show as a freeze; fix the `Unbounded` `@font-face` source.

### Alpaca intro after the fix (branch `perf/intro-smooth`, dc5a2db + 5ae9672)

| | Before | After |
| --- | --- | --- |
| Intro frame rate (rAF, per second of the intro) | 22 / 29 / 34 / 26 fps, p50 21–33 ms | 42–52 fps, p50 16.7 ms |
| GPU thread busy in the first 3.5 s | ~1.9 s (485 raster passes) | ~0.9 s |
| Unbounded font | `error` (URL broken after build) | loaded |
| Freeze when the game loads | 0.8 s + 1.55 s, loops still running | ~1.2 s on a still frame (loops paused) |

Changes: logo pieces in their own SVG elements (composited HTML transforms), "SOLUTIONS" animates scaleX/opacity/blur on its own layer instead of letter-spacing, rings drawn at full size and scaled up, `will-change` on animated pieces, `intro-still` pauses only the infinite `bob`/`drift` loops before the game loads, font URL fixed. Side-by-side recording: `video/intro-before-vs-after.mp4` (not committed, 2.7 MB). Still left: a ~150–250 ms hitch in the first second (page start) and the ~1.2 s game load (round 2 "cold start").
