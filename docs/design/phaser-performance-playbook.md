# Phaser performance playbook (Nozvi / Mirror, verified on device)

> What we learned optimizing this Phaser 3.90 + Capacitor game for low-end Android, kept as a reference for
> future optimization work on this game or any Phaser game. Every item is marked **Verified** (measured
> on a real phone, before/after numbers), **Code-verified** (checked in Phaser source or our code, not
> measured on its own) or **Research only** (from the agy research, not yet confirmed here).
>
> Raw data, scripts and screenshots: `docs/reports/2026-12-18-perf-baseline/`. Plans:
> `docs/superpowers/plans/2026-12-18-performance-optimization.md` (strategy) and
> `docs/superpowers/plans/2026-12-18-perf-static-graphics.md` (round 1 tasks). Research:
> `agy-performance-research.md`, `agy-structure-research.md` in the report folder.
> First written 2026-12-18. Append new findings; do not rewrite old numbers.

## 1. Reference device and why it matters

- **Redmi 12** (Xiaomi 23053RN02A, MediaTek Helio G88, HyperOS 2.0 / Android 15, 1080x2460, dpr 2.75,
  90 Hz panel, Android System WebView 158). A cheap phone exposes what a desktop or a flagship hides:
  the same build ran at 14.6 fps on its level map.
- The WebView delivered `requestAnimationFrame` at 60 Hz even on the 90 Hz panel, so "60 fps" is the
  ceiling to aim for.
- **Thermal throttling is real within minutes**: 5 minutes of continuous play took the CPU to 57.9 °C,
  Android thermal status 2 (MODERATE), and play fell from 58 to ~41 fps. Measure fresh *and* warm.

## 2. How to measure (method that worked)

Tools live in `docs/reports/2026-12-18-perf-baseline/` (copy them to a scratch folder to run).

1. **Build a debug APK** (`npm run android:sync`, then `gradlew.bat assembleDebug` in `android/`); debug
   builds expose the WebView to Chrome DevTools. `adb` is `%LOCALAPPDATA%/Android/Sdk/platform-tools/adb.exe`.
2. **Connect DevTools**: `adb forward tcp:9222 localabstract:webview_devtools_remote_<pid>`
   (`adb shell pidof com.nozvi.mirror`). Re-forward after every app restart (the pid changes).
3. **Game frame rate** (`fps.js` via `node cdp.mjs eval "$(cat fps.js)"`): counts rAF intervals for 5 s and
   gives fps + p50/p90/p99/max frame time. This is the number the player feels. `dumpsys gfxinfo` measures
   the Android render thread that composites the WebView (and other WebViews such as ad banners), so use it
   only as a secondary signal.
4. **Where the time goes**: `node cdp.mjs profile 5` (CPU sampling profiler, top self time). Map minified
   Phaser function names back by reading the bundle at the reported line:column (see §4.1).
5. **Paint/raster vs JS** (for HTML/CSS screens): `trace.mjs` records a Chrome trace of the first 3.5 s
   after a reload and sums durations per event and thread (GPU raster vs main-thread style/layout).
6. **Page-start probes**: `intro.mjs` injects a frame/long-task probe with
   `Page.addScriptToEvaluateOnNewDocument` before reloading, so the first seconds of a page are measured.
7. **Leaks**: `gc.mjs` forces garbage collection and prints DOM node count and JS heap; `cdp.mjs canvases` /
   `cdp.mjs images` list live canvases/images (Phaser Text and CanvasTextures are canvases). Repeat a scene
   round trip N times: numbers that keep growing after GC are a leak; numbers that plateau are a cache.
8. **System**: `measure.sh <label> <seconds>` (gfxinfo, meminfo, battery temperature, CPU per process);
   `adb shell dumpsys thermalservice` for thermal status; `adb shell am start -W` for cold start.
9. **Video**: `adb shell screenrecord` (set `MSYS_NO_PATHCONV=1` in Git Bash or `/sdcard` gets rewritten).
   Playback speed of screenrecord files is approximate; judge smoothness on the phone.

Practical pitfalls met while measuring (Verified):
- MIUI/HyperOS blocks `adb shell input` until Developer options → **"USB debugging (Security settings)"** is
  on **and** the cable is replugged (`adb kill-server` alone was not enough). CDP `Input.dispatchTouchEvent`
  works without it.
- `adb shell svc power stayon usb` keeps the screen on while plugged (undo: `stayon false`); a locked screen
  shows black in `screencap`.
- Writing `localStorage` through CDP and then force-stopping the app loses the write (Chromium flushes
  lazily): wait ~5 s and use `location.reload()` instead.
- Launch params that work in release builds: `?scene=play&level=3-8&skipSplash=1`, `?scene=menu`,
  `?scene=levelSelect`. Seed progress by editing `nozvi.progress.v1` (see `progressRepository.ts`).
- Do not accept analytics/ads consent during test runs: set `nozvi.privacy.v3` with every purpose false,
  `decided: true`, `acceptedLegalVersion` = current `LEGAL_VERSION`.

## 3. Baseline and results

| Screen (Redmi 12) | Baseline | After round 1 + intro fix |
| --- | --- | --- |
| Level map at rest | **14.6 fps**, main thread 100% busy | 43–55 fps (warm/cool, chapter I/II area), 79–84% busy |
| Level map scrolling | ~16 fps | 49 fps |
| Play 3-8 at rest / dragging | 45 fps (p99 drag 113 ms) | 58 fps / 49 fps |
| Menu at rest | 45–46 fps | 44–47 fps (not addressed yet) |
| Alpaca HTML intro | 22–34 fps, GPU raster 1.9 s in 3.5 s | 42–52 fps, GPU 0.9 s |
| Cold start (`am start -W`) | 1.8–2.5 s | 1.8–2.4 s (not addressed yet) |
| Graphics memory (`meminfo` Graphics) | 0.75–0.97 GB | not addressed yet |

## 4. Findings and techniques

### 4.1 Phaser `Graphics` is the main CPU cost — Verified

- Phaser 3 keeps a `Graphics` object as a command buffer and **replays it every frame**; every filled path
  (`fillPoints`, `fillCircle`, `fillRoundedRect`, …) is **re-triangulated with Earcut every frame**, even
  when nothing changed. Strokes go through `batchLine`.
- Profile signature (minified 3.90 bundle): `GraphicsWebGLRenderer` (`i` at the Graphics renderer line),
  Earcut internals (`isEarHashed`, `sortLinked`, `earcutLinked` = short names `r`, `u`, `c` in one line),
  `batchFillPath`, `batchLine`. On the map these were ~55% of the main thread.
- Graphics are drawn even when off screen inside a Container (no culling).

**Technique A — bake static shapes into textures** (`src/presentation/bakeTexture.ts`):
- Draw once into a texture with `Graphics.generateTexture`, show it as an `Image`, share one texture per
  look (e.g. node body per state × accent), which also lets Phaser batch the images.
- **Bake at device resolution**: this game renders the buffer at physical pixels and zooms the camera
  (`applyDesignViewport`), so a design-size texture would be blurry. Scale the temporary Graphics by
  `res = camera.zoom` before drawing (`generateTexture` honours the object's transform — Code-verified in
  `Graphics.js` / `GraphicsCanvasRenderer.js` and confirmed sharp on the phone), generate `w*res × h*res`
  pixels, and show the Image at scale `1/res`. `translateCanvas(x, y)` inside the scaled Graphics
  translates in design units.
- **Put the resolution in the cache key** (`key@res`): a texture baked at one zoom must not be reused at
  another.
- **Oversample shapes displayed above design size**: the menu hero is shown at 720/390 ≈ 1.85× its design
  units; baking at `res` only made it soft. `bakeTexture(..., { scale })` bakes at `res × scale`.
- **Pitfall (found by review, confirmed on the phone)**: an Image created by `bakedImage` carries a base
  scale of `1/res`. Any code that later writes an **absolute** scale on it (`setScale(s)`, a tween to
  `scale: s`) makes it `res` times too big (the menu hero showed ~1.5× on the Redmi 12). Either only
  multiply the current scale, or wrap the Image in a scale-1 Container and let callers scale the
  Container (what `DualJewelEmblem` does now).
- Baked textures stay in the global TextureManager for the session; keep the set bounded (few looks,
  ~level count for silhouettes) and say so in a comment.
- Results: map 14.6 → 30.4 fps from baking node bodies alone; completed-node silhouettes cut the map's
  p99 frame from 66 to 33 ms with 18 levels done.

**Technique B — cull long scrolling content** (`src/presentation/galaxy/cullBuckets.ts`):
- Put objects into row buckets (child Containers at (0,0) of their layer) and toggle the **bucket's**
  `visible` from the scroll position with a margin (320 design units here). Never toggle objects' own
  `visible`: reveal/intro code owns it. Keep draw order by bucketing per layer and adding in the original
  order (a connector added after its gate drew on top of it — caught in review).
- Hidden buckets also stop input (Phaser checks parent visibility). Throttle updates (only when the view
  moved ≥ 8 units).
- Result: map 35 → 55 fps at rest, 49 fps while flinging, no pop-in.

**Technique C — redraw only on change**: the play time bar cleared and redrew rounded rects every frame;
keying the redraw on `round(width px) + colour` cut it to a few redraws per second. Play 3-8 at rest went
48 → 58 fps in the same build (time bar plus fewer competing costs).

### 4.2 Lifecycle leaks: Scene instances are reused — Verified

- Phaser reuses the same Scene instance on every visit: **class fields initialised at declaration are not
  reset when `create()` runs again**. `MenuScene.ambientMotes` grew every visit and `update()` kept walking
  destroyed images; reset per-visit arrays at the start of the code that fills them.
- Scene `time.addEvent` timers and tweens are cleared on scene shutdown, **not** when part of a scene is
  rebuilt in place (the menu's language change rebuilt the logo and stacked two more looping timers each
  time). Keep handles and remove them before rebuilding.
- Verification method: N round trips + forced GC; DOM nodes and canvases must plateau (they did: 2705 →
  2715 nodes, 219 canvases = cached map textures, not a leak).
- Still open: the old logo's letter/sheen `repeat: -1` tweens keep running after a language rebuild.

### 4.3 HTML/CSS screens in the WebView (boot intro) — Verified

- The cost was **GPU raster**, not JS: animations the compositor cannot simply move force re-rasterising
  at full device resolution every frame. Offenders found: `transform` animated on elements **inside an
  SVG**, `letter-spacing` (layout!) and `filter: blur` on an element without its own layer, elements
  scaled from 0.2 to 5.5 (re-raster at each scale), `clip-path` pieces without their own layer.
- Fixes that kept the look: one SVG element per animated piece and animate the element (HTML transform);
  `will-change: transform, opacity` on animated pieces; draw rings at their final size and scale up from a
  small scale; animate width-like effects with `scaleX` instead of `letter-spacing`.
- Long JS work (importing the game, building Phaser: 0.8 s + 1.55 s, later ~1.2 s) freezes whatever is
  on screen. Pause infinite loops (`animation-play-state` per animation, e.g. `running, paused`) so the
  freeze shows a still frame; never pause one-shot entrance animations.
- CSS `url()` with a `./` path inside a CSS file that Vite bundles into `assets/` resolves under
  `assets/` and 404s in the built app (the Unbounded font failed this way). Use a root path
  (`/fonts/...`): Vite rewrites it against `base`.

### 4.4 Native ad banner over the WebView — Verified

- The AdMob banner is a native view drawn over the WebView: the page cannot see it. Reserve its height
  in layouts (anchored adaptive height = 50 dp per 320 dp of width, 50–90 dp, ≤ 15% of screen height; 61
  dp on the Redmi 12) and follow `bannerAdSizeChanged` for the real value.
- The native plugin outlives the page: after a WebView reload a banner stayed on screen while the new
  driver thought there was none. Remove any leftover banner when the driver starts.
- When scenes share one native resource, count requests per scene: the director starts the next scene
  before stopping the old one, so a single on/off flag lets the late "off" win.
- DOM overlays (legal viewer) must reserve the banner height too (`--ad-banner-height`).

### 4.6 Emoji and icons drawn as Phaser Text get clipped on Android — Verified

- Phaser sizes a Text's canvas from font metrics (it measures "|MÉqgy"); Android's colour emoji are taller,
  so the top of the glyph is cut off. Seen on the Redmi 12: the menu's 🌐 lost its top arc.
- Emoji also look different on every phone (and flags render as two letters on Windows), so a screenshot
  on a desktop browser does not show the problem — check emoji on an Android device.
- Fixes used: draw small UI icons as shapes and bake them (`drawGlobe`, `drawGear` + `bakeTexture`); keep
  emoji that are content (flags, ⚠️) but give their Text symmetric top/bottom padding
  (`ui/emojiPadding.ts`, ~30% of the font size) so a centred origin stays put.
- While at it, check that an icon reads as what it does: the old settings "gear" (ring + detached rays)
  read as a brightness/sun icon; a cog needs teeth.

### 4.5 Smaller code-level findings — Code-verified

- `Text.setText` returns early when the text is unchanged: calling it every frame is not a cost (agy's
  report claimed otherwise; corrected).
- `BoardRenderer.syncStaticOverlays` builds `JSON.stringify(pieces)` every frame and `PlayScene.update`
  calls `controller.getSnapshot()` three times per frame; real, but did not show in the top of the
  profile — fix after the Graphics work, not before.
- `GeometryMask` flushes the batch and clears the stencil per masked object
  (`GeometryMask.js` `preRenderWebGL`); one mask on a parent Container instead of one per piece is the
  cheaper shape. `updateProjectionMatrix` near the top of the play profile points the same way.
- An `ADD` blend image between normal images splits the batch (seen earlier in this project with the
  piece sheen).

## 5. Research items not yet verified here (from `agy-performance-research.md`)

Research only — measure before relying on them:
- `fps: { limit }` / idle throttling to save battery and heat (made more urgent by §1's thermal result).
- `render: { antialias: false, powerPreference }` at native resolution.
- Capping dpr (render resolution) — trades sharpness; needs the owner's eye.
- Rasterising galaxy SVGs at display size (they are 1024 px; ~59 MB of textures) and evicting map
  textures when leaving the map; WebGL context-loss handling.
- WAV → compressed audio, deferring synth renders and font waits at boot.

## 6. Checklist for the next Phaser optimization

1. Measure on the low-end phone first (fps.js + profile), fresh and after 5 minutes of play.
2. If Graphics/Earcut tops the profile: find every Graphics redrawn per frame (`.clear()` in `update` or
   tweens on Graphics) and every static Graphics; bake (device resolution, res in the key, oversample if
   shown enlarged), cull long content, or redraw on change.
3. After baking, grep every consumer that sets absolute scale on the new Images (§4.1 pitfall).
4. Check scene re-entry: fields initialised at declaration, timers/tweens on rebuilt objects (§4.2).
5. For HTML/CSS: only transform/opacity (filter on own layer) animations; trace GPU raster time (§4.3).
6. Screenshot before/after on the phone for every visual-touching change; keep numbers in the report.
7. Record what you changed here and in the report's Log.

## 7. Where the changes are

- Round 1 (merged into `release/v1.0.0` at 51b8501): `src/presentation/bakeTexture.ts`,
  `galaxy/galaxyNode.ts`, `galaxy/cullBuckets.ts`, `scenes/LevelSelectScene.ts`,
  `menu/DualJewelEmblem.ts`, `hud/TimeBar.ts`, `scenes/MenuScene.ts`; tests `bakeTexture`, `galaxyNodeBake`,
  `silhouetteBake`, `cullBuckets`, `dualJewelEmblemHero`, `timeBarRedraw`, `menuAmbientMotes`.
- Intro (merged at bdd5809): `index.html`, `src/boot.css`, `src/boot.ts`, `tests/bootEntry.test.ts`.
- Menu icons and emoji padding (merged at af6f5df, 2c190e1): `menu/menuButtons.ts` (`drawGear`, `drawGlobe`),
  `scenes/MenuScene.ts`, `ui/emojiPadding.ts`, three dialogs.
- Banner (merged at 9f4cf8c): `engine/core/platform/admobDriver.ts`, `platformServices.ts`,
  `platformPort.ts`, `board/layout.ts` (`layoutWithBanner`), scenes, `legal/legal.css`.
- Round 2 list: `docs/reports/2026-12-18-perf-baseline/README.md` → "Not optimized yet".
