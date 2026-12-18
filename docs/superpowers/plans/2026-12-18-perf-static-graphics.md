# Static Graphics → baked textures + map culling — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Raise the game frame rate on low-end Android (reference: Redmi 12, Helio G88) — level map from ~15 fps to ≥ 45 fps, menu and play to a steady ~60 — with no visible change.

**Architecture:** Phaser 3 replays every `Graphics` object's command buffer each frame and re-triangulates every filled path with Earcut, even when nothing changed; on the Redmi 12 the main thread is 96–100% busy on every screen, mostly there. Static Graphics are drawn once into textures at device resolution and shown as `Image`s (shared per look, so they also batch); the long level map additionally hides off-screen content in row buckets so only what is on screen is submitted. Rarely-changing Graphics (time bar) redraw only on change.

**Tech Stack:** Phaser 3.90.0, TypeScript 5.7, Vitest 2, Capacitor 8 Android WebView.

**Spec:** `docs/superpowers/plans/2026-12-18-performance-optimization.md` (plan and re-ranking after Phase 0) and the baseline `docs/reports/2026-12-18-perf-baseline/README.md` (numbers, profiles, method).

## Global Constraints

- No visible change: every baked texture must look the same as the Graphics it replaces at device resolution (screenshot before/after on the Redmi 12 for each task touching visuals; the owner sees side-by-sides before merge).
- Textures are drawn at device resolution: `res = scene.cameras.main.zoom` (set by `applyDesignViewport`, = buffer width / 720), image scaled by `1 / res`. A design-size texture would be blurry after the camera zoom.
- Scene changes only through `director.go(...)`; no `scene.start` (sceneStartGate test).
- Engine boundary: new helpers live in `src/presentation/` (they use Phaser game objects); `src/engine/core` stays unchanged.
- Before each task is done: `npm run typecheck`, `npm test`. After each measured task: rebuild the debug APK and measure with `docs/reports/2026-12-18-perf-baseline/` tools (`fps.js` via `cdp.mjs eval`, `cdp.mjs profile 5`), append the numbers to that README's Log.
- Branch `perf/graphics-bake` cut from `release/v1.0.0` after `fix/banner-overlap` is merged. Commits only when the owner asks (Conventional Commits, `perf:` / `fix:` / `test:`).
- Update `STATUS.md` and `CHANGELOG.md` (top of `Unreleased`) at the end of each task group.

## File Structure

| File | Responsibility |
| --- | --- |
| Create `src/presentation/bakeTexture.ts` | `bakeTexture()` (draw a Graphics once into a device-resolution texture, cached by key) and `bakedImage()` (an Image of it at design size). Pure helper `bakedPixelSize()`. |
| Create `src/presentation/galaxy/cullBuckets.ts` | `CullBuckets`: row buckets inside a parent container; `add(obj, top, bottom)`, `update(viewTop, viewBottom)`. Pure helper `bucketVisible()`. |
| Modify `src/presentation/galaxy/galaxyNode.ts` | Node bodies (locked / completed / current) and the current node's pulse rings become baked Images. |
| Modify `src/presentation/scenes/LevelSelectScene.ts` | Completed-node silhouettes baked; links split per segment; nodes, links, chapter pills, endless gates go into cull buckets; update culls on scroll. |
| Modify `src/presentation/menu/DualJewelEmblem.ts` | Chapter I hero drawn once (baked), not cleared and redrawn every frame. |
| Modify `src/presentation/hud/TimeBar.ts` | Redraw the fill only when its pixel width or colour changes. |
| Modify `src/presentation/scenes/MenuScene.ts` | Reset `ambientMotes` on create (leak: grows every visit). |
| Tests | `tests/bakeTexture.test.ts`, `tests/cullBuckets.test.ts`, `tests/timeBarRedraw.test.ts`, `tests/menuAmbientMotes.test.ts` (+ existing suites stay green). |

---

### Task 1: `bakeTexture` helper

**Files:**
- Create: `src/presentation/bakeTexture.ts`
- Test: `tests/bakeTexture.test.ts`

**Interfaces:**
- Produces:
  - `bakedPixelSize(designSize: number, res: number): number` — `Math.ceil(designSize * res)`, at least 1.
  - `bakeTexture(scene: Phaser.Scene, key: string, width: number, height: number, draw: (g: Phaser.GameObjects.Graphics) => void): { key: string; res: number }` — `width`/`height` in design units; `draw` paints in design units with (0,0) at the texture's top-left; creates the texture once (later calls with the same key reuse it).
  - `bakedImage(scene: Phaser.Scene, baked: { key: string; res: number }, x: number, y: number): Phaser.GameObjects.Image` — origin 0.5, scale `1 / res`.

- [ ] **Step 1: Write the failing test**

```ts
// tests/bakeTexture.test.ts
import { describe, expect, test, vi } from 'vitest';
import { bakedPixelSize, bakeTexture } from '../src/presentation/bakeTexture.ts';

function fakeScene(zoom: number) {
  const created = new Set<string>();
  const graphics = {
    setScale: vi.fn().mockReturnThis(),
    generateTexture: vi.fn((key: string) => created.add(key)),
    destroy: vi.fn(),
  };
  const scene = {
    cameras: { main: { zoom } },
    textures: { exists: (key: string) => created.has(key) },
    make: { graphics: vi.fn(() => graphics) },
  };
  return { scene: scene as unknown as Phaser.Scene, graphics };
}

describe('bakedPixelSize', () => {
  test('rounds up to whole pixels and never returns 0', () => {
    expect(bakedPixelSize(100, 1.497)).toBe(150);
    expect(bakedPixelSize(0.2, 1)).toBe(1);
  });
});

describe('bakeTexture', () => {
  test('draws once at device resolution, then reuses the texture', () => {
    const { scene, graphics } = fakeScene(1.5);
    const draw = vi.fn();
    expect(bakeTexture(scene, 'k', 100, 40, draw)).toEqual({ key: 'k', res: 1.5 });
    expect(graphics.setScale).toHaveBeenCalledWith(1.5);
    expect(graphics.generateTexture).toHaveBeenCalledWith('k', 150, 60);
    expect(graphics.destroy).toHaveBeenCalled();
    bakeTexture(scene, 'k', 100, 40, draw);
    expect(draw).toHaveBeenCalledTimes(1);
  });

  test('zoom missing or below 1 falls back to 1', () => {
    const { scene, graphics } = fakeScene(0);
    bakeTexture(scene, 'z', 10, 10, () => {});
    expect(graphics.generateTexture).toHaveBeenCalledWith('z', 10, 10);
  });
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `npx vitest run tests/bakeTexture.test.ts`
Expected: FAIL — cannot resolve `../src/presentation/bakeTexture.ts`.

- [ ] **Step 3: Implement**

```ts
// src/presentation/bakeTexture.ts
import type Phaser from 'phaser';

/**
 * Phaser 3 re-triangulates every filled Graphics path on every frame (Earcut), even when nothing changed:
 * on a Redmi 12 that kept the main thread 96–100% busy. Static shapes are drawn once into a texture here.
 * The texture is drawn at device resolution (the camera zoom set by applyDesignViewport) so it stays sharp,
 * and shown at design size by scaling the Image by 1/res.
 */
export function bakedPixelSize(designSize: number, res: number): number {
  return Math.max(1, Math.ceil(designSize * res));
}

export function bakeTexture(
  scene: Phaser.Scene,
  key: string,
  width: number,
  height: number,
  draw: (g: Phaser.GameObjects.Graphics) => void
): { key: string; res: number } {
  const zoom = scene.cameras.main.zoom;
  const res = Number.isFinite(zoom) && zoom >= 1 ? zoom : 1;
  if (!scene.textures.exists(key)) {
    const g = scene.make.graphics({ x: 0, y: 0 }, false);
    // generateTexture renders through the Graphics' own transform, so scaling the object scales the drawing.
    g.setScale(res);
    draw(g);
    g.generateTexture(key, bakedPixelSize(width, res), bakedPixelSize(height, res));
    g.destroy();
  }
  return { key, res };
}

export function bakedImage(
  scene: Phaser.Scene,
  baked: { key: string; res: number },
  x: number,
  y: number
): Phaser.GameObjects.Image {
  return scene.add.image(x, y, baked.key).setOrigin(0.5).setScale(1 / baked.res);
}
```

- [ ] **Step 4: Run the test**

Run: `npx vitest run tests/bakeTexture.test.ts`
Expected: PASS (3 tests).

- [ ] **Step 5: Device check of the scaling assumption**

`Graphics.generateTexture` (node_modules/phaser/src/gameobjects/graphics/Graphics.js:1489) sets the target camera scroll to the object position and renders with the object's transform. Confirm on the device before building on it: in the debug APK console (`node cdp.mjs eval`) nothing is exposed, so instead temporarily bake one node in Task 2 and compare its edge sharpness with a screenshot. If the scale is ignored (texture comes out at design size), change the helper to draw with coordinates multiplied by `res` (pass `res` into `draw`) and keep the same public signature plus a `res` argument to `draw`.

- [ ] **Step 6: Commit (when the owner asks)**

```bash
git add src/presentation/bakeTexture.ts tests/bakeTexture.test.ts
git commit -m "perf: helper to bake static Graphics into device-resolution textures"
```

---

### Task 2: Baked level-map nodes

**Files:**
- Modify: `src/presentation/galaxy/galaxyNode.ts` (whole `createGalaxyNodeBody`, `glow`, `drawPadlock`, `startPulse`)
- Test: `tests/galaxyNodeBake.test.ts`

**Interfaces:**
- Consumes: `bakeTexture`, `bakedImage` (Task 1).
- Produces: `createGalaxyNodeBody(scene, state, accent): Phaser.GameObjects.GameObject[]` — same signature; returns Images instead of Graphics. New exported pure helpers `nodeBodyKey(state: GalaxyNodeState, accent: number): string` and `NODE_TEXTURE_SIZE: number` (design units, square, centred on the node).

Why: every node draws 4 glow diamonds + body + stroke (+ padlock arc) into its own Graphics, re-triangulated every frame for every node on the map. Bodies only vary by (state, accent): with 3 chapter accents there are at most 9 textures, shared by all nodes, which also lets them batch.

- [ ] **Step 1: Write the failing test**

```ts
// tests/galaxyNodeBake.test.ts
import { describe, expect, test } from 'vitest';
import { NODE_HALF, NODE_SCALE, NODE_TEXTURE_SIZE, nodeBodyKey } from '../src/presentation/galaxy/galaxyNode.ts';

describe('baked node bodies', () => {
  test('one texture per state and accent', () => {
    expect(nodeBodyKey('locked', 0x5ad1e0)).toBe('galaxy-node:locked:5ad1e0');
    expect(nodeBodyKey('locked', 0x5ad1e0)).toBe(nodeBodyKey('locked', 0x5ad1e0));
    expect(nodeBodyKey('completed', 0x5ad1e0)).not.toBe(nodeBodyKey('current', 0x5ad1e0));
  });

  test('the texture holds the widest layer: glow (half + 20) plus half the thickest stroke', () => {
    expect(NODE_TEXTURE_SIZE).toBeGreaterThanOrEqual(2 * (NODE_HALF + 20 + 2 * NODE_SCALE));
  });
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `npx vitest run tests/galaxyNodeBake.test.ts`
Expected: FAIL — `nodeBodyKey` / `NODE_TEXTURE_SIZE` not exported.

- [ ] **Step 3: Implement**

In `galaxyNode.ts`, add after `NODE_LABEL_Y`:

```ts
/** Square texture side (design units) holding a node body: glow reaches NODE_HALF + 20, strokes add half their width. */
export const NODE_TEXTURE_SIZE = Math.ceil(2 * (NODE_HALF + 20 + 2 * K)) + 2;
/** Pulse ring of the current node: radius 34 mockup px plus its stroke. */
const RING_TEXTURE_SIZE = Math.ceil(2 * (34 * K + 2.5 * K)) + 2;

export function nodeBodyKey(state: GalaxyNodeState, accent: number): string {
  return `galaxy-node:${state}:${accent.toString(16).padStart(6, '0')}`;
}
```

Change `glow` and `drawPadlock` to take a centre offset so they draw around `(c, c)` instead of `(0, 0)`:

```ts
function diamond(half: number, c = 0): Phaser.Geom.Point[] {
  return [
    new Phaser.Geom.Point(c, c - half),
    new Phaser.Geom.Point(c + half, c),
    new Phaser.Geom.Point(c, c + half),
    new Phaser.Geom.Point(c - half, c),
  ];
}

function glow(g: Phaser.GameObjects.Graphics, color: number, strength: number, c: number): void {
  for (let i = 4; i >= 1; i--) {
    g.fillStyle(color, strength * (0.2 - i * 0.035));
    g.fillPoints(diamond(NODE_HALF + i * 5, c), true);
  }
}

function drawPadlock(g: Phaser.GameObjects.Graphics, c: number): void {
  g.fillStyle(LOCK_ICON, 1);
  g.fillRoundedRect(c - 6 * K, c - 1 * K, 12 * K, 9 * K, 2 * K);
  g.lineStyle(2 * K, LOCK_ICON, 1);
  g.beginPath();
  g.moveTo(c - 3.5 * K, c - 1 * K);
  g.lineTo(c - 3.5 * K, c - 4 * K);
  g.arc(c, c - 4 * K, 3.5 * K, Math.PI, Math.PI * 2, false);
  g.lineTo(c + 3.5 * K, c - 1 * K);
  g.strokePath();
}
```

Replace `createGalaxyNodeBody` with:

```ts
function drawBody(g: Phaser.GameObjects.Graphics, state: GalaxyNodeState, accent: number): void {
  const c = NODE_TEXTURE_SIZE / 2;
  if (state === 'locked') {
    g.fillStyle(LOCK_FILL, 0.85);
    g.fillPoints(diamond(NODE_HALF, c), true);
    g.lineStyle(2.5 * K, accent, 0.55);
    g.strokePoints(diamond(NODE_HALF, c), true);
    drawPadlock(g, c);
    return;
  }
  if (state === 'completed') {
    glow(g, accent, 1, c);
    g.fillStyle(GOLD, 1);
    g.fillPoints(diamond(NODE_HALF, c), true);
    g.lineStyle(3.5 * K, accent, 1);
    g.strokePoints(diamond(NODE_HALF, c), true);
    g.fillStyle(0xffffff, 0.28);
    g.fillTriangle(c, c - 22 * K, c + 18 * K, c - 4 * K, c - 18 * K, c - 4 * K);
    return;
  }
  glow(g, accent, 1.6, c);
  g.fillStyle(CREAM, 1);
  g.fillPoints(diamond(NODE_HALF, c), true);
  g.lineStyle(4 * K, 0xffffff, 1);
  g.strokePoints(diamond(NODE_HALF, c), true);
  g.fillStyle(INK, 1);
  g.fillTriangle(c - 6 * K, c - 9 * K, c + 9 * K, c, c - 6 * K, c + 9 * K);
}

function startPulse(scene: Phaser.Scene, ring: Phaser.GameObjects.Image, delay: number): void {
  const rest = ring.scaleX; // 1 / res: the image is a device-resolution texture
  ring.setScale(rest * 0.7);
  scene.tweens.add({
    targets: ring,
    scale: rest * 1.8,
    alpha: { from: 1, to: 0 },
    duration: 1800,
    delay,
    repeat: -1,
    ease: 'Sine.easeOut',
  });
}

/**
 * Builds the diamond body for one state and returns the layers to add, bottom
 * first. `completed` leaves the centre free for the player's silhouette.
 * Each look is baked once and shared by every node that has it.
 */
export function createGalaxyNodeBody(
  scene: Phaser.Scene,
  state: GalaxyNodeState,
  accent: number
): Phaser.GameObjects.GameObject[] {
  const layers: Phaser.GameObjects.GameObject[] = [];
  if (state === 'current') {
    // Two staggered pulse rings behind the body.
    for (const [color, width, delay] of [[accent, 2.5, 0], [0xffffff, 2, 900]] as const) {
      const key = `galaxy-node-ring:${color.toString(16)}:${width}`;
      const baked = bakeTexture(scene, key, RING_TEXTURE_SIZE, RING_TEXTURE_SIZE, (g) => {
        g.lineStyle(width * K, color, 1);
        g.strokeCircle(RING_TEXTURE_SIZE / 2, RING_TEXTURE_SIZE / 2, 34 * K);
      });
      const ring = bakedImage(scene, baked, 0, 0);
      layers.push(ring);
      if (!isReducedMotion()) startPulse(scene, ring, delay);
      else ring.setAlpha(0.5).setScale(ring.scaleX * 1.1);
    }
  }
  const baked = bakeTexture(scene, nodeBodyKey(state, accent), NODE_TEXTURE_SIZE, NODE_TEXTURE_SIZE, (g) =>
    drawBody(g, state, accent)
  );
  layers.push(bakedImage(scene, baked, 0, 0));
  return layers;
}
```

Add the import at the top: `import { bakedImage, bakeTexture } from '../bakeTexture.ts';`

- [ ] **Step 4: Check callers still compile**

Run: `npm run typecheck`
Expected: no errors. If a caller relied on the body being a `Graphics` (e.g. calls `.clear()`), `grep -n "createGalaxyNodeBody" -r src` and adapt it to an `Image`.

- [ ] **Step 5: Run tests**

Run: `npx vitest run tests/galaxyNodeBake.test.ts` then `npm test`
Expected: PASS; full suite green.

- [ ] **Step 6: Device check**

Rebuild (`npm run android:sync`, `cd android && gradlew.bat assembleDebug`), install, open the map; screenshot next to `docs/reports/2026-12-18-perf-baseline/screens/map.png` — node edges as sharp, glow the same. Measure map fps (`node cdp.mjs eval "$(cat fps.js)"` 40 s after entering) and log it.

- [ ] **Step 7: Commit (when asked)**

```bash
git add src/presentation/galaxy/galaxyNode.ts tests/galaxyNodeBake.test.ts
git commit -m "perf: bake level-map node bodies into shared textures"
```

---

### Task 3: Baked completed-node silhouettes

**Files:**
- Modify: `src/presentation/scenes/LevelSelectScene.ts:~626-640` (the `silhouette` Graphics in the completed-node branch)
- Test: `tests/silhouetteBake.test.ts`

**Interfaces:**
- Consumes: `bakeTexture`, `bakedImage` (Task 1); `drawTargetSilhouette(g, level, fit, colors)` (existing, `src/presentation/board/targetSilhouette.ts`).
- Produces: pure `silhouetteKey(levelId: string, mode: string): string` exported from `targetSilhouette.ts`.

Why: each completed node draws the player's solved shape (many polygons) into its own Graphics, re-triangulated every frame; a player with 50 levels done pays this 50 times per frame. The test phone had 0 completed levels, so the gain shows only with progress — seed progress on the device for the measurement (Step 5).

- [ ] **Step 1: Failing test**

```ts
// tests/silhouetteBake.test.ts
import { describe, expect, test } from 'vitest';
import { silhouetteKey } from '../src/presentation/board/targetSilhouette.ts';

describe('silhouetteKey', () => {
  test('one texture per level and mode', () => {
    expect(silhouetteKey('1-3', 'campaign')).toBe('node-silhouette:campaign:1-3');
    expect(silhouetteKey('1-3', 'harness')).not.toBe(silhouetteKey('1-3', 'campaign'));
  });
});
```

- [ ] **Step 2: Run** — `npx vitest run tests/silhouetteBake.test.ts` → FAIL (not exported).

- [ ] **Step 3: Implement**

In `targetSilhouette.ts` add:

```ts
export function silhouetteKey(levelId: string, mode: string): string {
  return `node-silhouette:${mode}:${levelId}`;
}
```

Read `drawTargetSilhouette` first and note the box it draws into (it is centred on (0,0) and fits `NODE_SILHOUETTE_FIT`). In `LevelSelectScene`, replace the completed branch's Graphics with:

```ts
      if (node.state === 'completed') {
        try {
          const level = loadLevel(node.id, this.mode);
          const size = NODE_SILHOUETTE_FIT * 2 + 4;
          const baked = bakeTexture(this, silhouetteKey(node.id, this.mode), size, size, (g) => {
            g.translateCanvas(size / 2, size / 2); // see note below
            drawTargetSilhouette(g, level, NODE_SILHOUETTE_FIT, {
              filled: COLOR_NUMBERS.navyBackdrop,
              hollow: COLOR_NUMBERS.amberSolid,
            });
          });
          nodeContainer.add(bakedImage(this, baked, 0, 0));
        } catch {
          // Level JSON missing or unavailable in this mode: the node still reads as completed from its gold body.
        }
        nodeContainer.add(caption('#FFFFFF'));
```

Note: `Graphics` has `translateCanvas(x, y)` (a recorded command) — use it so `drawTargetSilhouette` can keep drawing around (0,0). If `NODE_SILHOUETTE_FIT` is not a half-extent (read its definition), size the texture from the real extent instead. Add imports for `bakeTexture`, `bakedImage`, `silhouetteKey`.

- [ ] **Step 4: Run** — `npm run typecheck && npm test` → green.

- [ ] **Step 5: Device check with progress**

Seed progress so chapter I is complete: on the device run `node cdp.mjs eval` with the progress format from `src/infrastructure/progressRepository.ts` (read the key and shape there; write 10 levels completed with 3 stars, wait 5 s, `location.reload()`). Measure map fps before (on the commit before this task) and after; screenshot a completed node and compare with the Graphics version.

- [ ] **Step 6: Commit (when asked)**

```bash
git add src/presentation/board/targetSilhouette.ts src/presentation/scenes/LevelSelectScene.ts tests/silhouetteBake.test.ts
git commit -m "perf: bake completed-node silhouettes on the level map"
```

---

### Task 4: Cull buckets for the level map

**Files:**
- Create: `src/presentation/galaxy/cullBuckets.ts`
- Modify: `src/presentation/scenes/LevelSelectScene.ts` (node containers, link layer, chapter pills, endless gates; `update()`)
- Test: `tests/cullBuckets.test.ts`

**Interfaces:**
- Produces:
  - `bucketVisible(bounds: { top: number; bottom: number }, viewTop: number, viewBottom: number, margin: number): boolean`
  - `class CullBuckets { constructor(scene: Phaser.Scene, parent: Phaser.GameObjects.Container, rowHeight?: number); add(obj: Phaser.GameObjects.GameObject, top: number, bottom: number): void; update(viewTop: number, viewBottom: number): void; destroy(): void }` — `top`/`bottom` in the parent's (map) coordinates; buckets are child containers of `parent`, so an object's own `visible` is never touched (reveal/intro code keeps control of it).

Why: the whole campaign map (5 chapter bands, thousands of link dots, every node and pill) is submitted every frame although one screen shows ~1/6 of it. Phaser does not cull inside Containers.

- [ ] **Step 1: Failing test**

```ts
// tests/cullBuckets.test.ts
import { describe, expect, test } from 'vitest';
import { bucketVisible } from '../src/presentation/galaxy/cullBuckets.ts';

describe('bucketVisible', () => {
  const view = { top: 1000, bottom: 1640 };
  test('inside, overlapping and within the margin are visible', () => {
    expect(bucketVisible({ top: 1100, bottom: 1200 }, view.top, view.bottom, 200)).toBe(true);
    expect(bucketVisible({ top: 600, bottom: 1010 }, view.top, view.bottom, 200)).toBe(true);
    expect(bucketVisible({ top: 1800, bottom: 1900 }, view.top, view.bottom, 200)).toBe(true);
  });
  test('beyond the margin is hidden', () => {
    expect(bucketVisible({ top: 0, bottom: 700 }, view.top, view.bottom, 200)).toBe(false);
    expect(bucketVisible({ top: 1900, bottom: 2400 }, view.top, view.bottom, 200)).toBe(false);
  });
  test('an empty bucket (top > bottom) is hidden', () => {
    expect(bucketVisible({ top: Infinity, bottom: -Infinity }, view.top, view.bottom, 200)).toBe(false);
  });
});
```

- [ ] **Step 2: Run** — FAIL (module missing).

- [ ] **Step 3: Implement**

```ts
// src/presentation/galaxy/cullBuckets.ts
import type Phaser from 'phaser';

/** Extra height kept drawn above and below the screen so fast flings never show a gap. */
export const CULL_MARGIN = 320;

export function bucketVisible(
  bounds: { top: number; bottom: number },
  viewTop: number,
  viewBottom: number,
  margin: number
): boolean {
  if (bounds.top > bounds.bottom) return false;
  return bounds.bottom >= viewTop - margin && bounds.top <= viewBottom + margin;
}

type Bucket = { container: Phaser.GameObjects.Container; top: number; bottom: number };

/**
 * Hides map content that is far off screen. Phaser submits every child of a Container each frame, so the
 * whole campaign map was drawn although one screen shows a sixth of it. Objects go into row buckets
 * (child containers of `parent`, keeping their draw order within one layer); a bucket is shown only when
 * its rows are near the view. Objects' own `visible` stays untouched.
 */
export class CullBuckets {
  private readonly buckets = new Map<number, Bucket>();
  private lastTop = Number.NaN;
  private lastBottom = Number.NaN;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly parent: Phaser.GameObjects.Container,
    private readonly rowHeight = 512
  ) {}

  add(obj: Phaser.GameObjects.GameObject, top: number, bottom: number): void {
    const index = Math.floor((top + bottom) / 2 / this.rowHeight);
    let bucket = this.buckets.get(index);
    if (!bucket) {
      bucket = { container: this.scene.add.container(0, 0), top: Infinity, bottom: -Infinity };
      this.parent.add(bucket.container);
      this.buckets.set(index, bucket);
    }
    bucket.container.add(obj);
    bucket.top = Math.min(bucket.top, top);
    bucket.bottom = Math.max(bucket.bottom, bottom);
    this.lastTop = Number.NaN; // force the next update
  }

  update(viewTop: number, viewBottom: number): void {
    if (Math.abs(viewTop - this.lastTop) < 8 && Math.abs(viewBottom - this.lastBottom) < 8) return;
    this.lastTop = viewTop;
    this.lastBottom = viewBottom;
    for (const bucket of this.buckets.values()) {
      bucket.container.setVisible(bucketVisible(bucket, viewTop, viewBottom, CULL_MARGIN));
    }
  }

  destroy(): void {
    this.buckets.clear();
  }
}
```

- [ ] **Step 4: Run** — `npx vitest run tests/cullBuckets.test.ts` → PASS.

- [ ] **Step 5: Wire into `LevelSelectScene`**

1. Fields: `private nodeCull?: CullBuckets; private linkCull?: CullBuckets; private bandCull?: CullBuckets;` and reset them where the scene's other arrays are reset in `create` (next to `this.linkParts = []`, ~line 392).
2. Links (~line 463): keep `linkLayer` as the layer container (it stays in `linkParts` for the reveal pose). Create `this.linkCull = new CullBuckets(this, linkLayer)`. For each link `i`: create its own `const g = this.add.graphics()` for the walked stroke (instead of the shared `linesGraphics`) and its own `const dots = this.add.container(0, 0)` for the dot images; add both with `this.linkCull.add(obj, Math.min(p1.y, p2.y) - 20, Math.max(p1.y, p2.y) + 20)`.
3. Chapter pills (~line 518, `chContainer`) and endless gates (~line 789): these are added to `mapContainer` and pushed to `linkParts`. Create `this.bandCull = new CullBuckets(this, bandLayer)` where `bandLayer = this.add.container(0, 0)` is added to `mapContainer` at the same point in the build order, and `bandLayer` is pushed to `linkParts` once instead of each pill. Pills: bounds `band.bannerY ± 60`; gates: their y ± 120.
4. Nodes: find where each `nodeContainer` is added to `mapContainer` (read the node loop around line 560–700); create `nodeLayer` the same way, `this.nodeCull = new CullBuckets(this, nodeLayer)`, and add each node with `node.y ± 140` (bubble + caption + pulse ring reach). Keep `nodeViews` pointing at the node containers (tap handling uses them).
5. `update()`: after the scroll is applied, add
   ```ts
   const viewTop = -this.mapContainer.y;
   const viewBottom = viewTop + designViewBounds(this).height;
   this.nodeCull?.update(viewTop, viewBottom);
   this.linkCull?.update(viewTop, viewBottom);
   this.bandCull?.update(viewTop, viewBottom);
   ```
6. Any code that iterates `mapContainer.list` expecting nodes directly: `grep -n "mapContainer\.\(list\|getAll\|each\)" src/presentation/scenes/LevelSelectScene.ts` and adapt.

- [ ] **Step 6: Run** — `npm run typecheck && npm test` → green (map-related suites: `tests/levelSelect*.test.ts`, `tests/mapReveal.test.ts`).

- [ ] **Step 7: Device check**

Map screenshots at top, middle, bottom of the revealed map compared with the baseline; fling scroll fast top→bottom (`adb shell input swipe 540 2000 540 300 80` ×6) and watch for pop-in. Measure map fps (idle and scrolling) and profile; log both.

- [ ] **Step 8: Commit (when asked)**

```bash
git add src/presentation/galaxy/cullBuckets.ts src/presentation/scenes/LevelSelectScene.ts tests/cullBuckets.test.ts
git commit -m "perf: cull off-screen level-map rows"
```

---

### Task 5: Menu — Chapter I hero drawn once

**Files:**
- Modify: `src/presentation/menu/DualJewelEmblem.ts` (`update`, `draw`, `drawChapterOneHero`)
- Test: `tests/dualJewelEmblemHero.test.ts`

**Interfaces:**
- Consumes: `bakeTexture`, `bakedImage` (Task 1).
- Produces: no new public API; `DualJewelEmblem.update()` no longer clears/redraws when `heroAccent` is set.

Why: `update()` calls `draw()` every frame, which clears `emblemGraphics` and redraws ~20 filled shapes of the static Chapter I hero (`drawChapterOneHero`).

- [ ] **Step 1: Failing test** — with the existing fake scene helper (`tests/helpers/fakeScene.ts`), build a `DualJewelEmblem` with a hero accent, call `update(16)` three times, and assert the emblem Graphics' `clear` was called at most once (it is called every frame today). Read `tests/helpers/fakeScene.ts` for how Graphics calls are recorded and how other emblem tests construct it (`grep -rn "DualJewelEmblem" tests`).

```ts
// tests/dualJewelEmblemHero.test.ts — shape; adapt construction to the fake scene helper
import { describe, expect, test } from 'vitest';
import { createFakeScene } from './helpers/fakeScene.ts';
import { DualJewelEmblem } from '../src/presentation/menu/DualJewelEmblem.ts';

describe('Chapter I hero', () => {
  test('is not cleared and redrawn every frame', () => {
    const scene = createFakeScene();
    const emblem = new DualJewelEmblem(scene as never, 360, 640, { heroAccent: 0x5ad1e0 } as never);
    const before = scene.calls.filter((c: string) => c === 'graphics.clear').length;
    emblem.update(16);
    emblem.update(16);
    emblem.update(16);
    const after = scene.calls.filter((c: string) => c === 'graphics.clear').length;
    expect(after - before).toBeLessThanOrEqual(1);
  });
});
```

- [ ] **Step 2: Run** — FAIL (clear called every update).

- [ ] **Step 3: Implement** — in `draw()`, when `this.heroAccent !== undefined`: on the first call bake the hero with `bakeTexture(scene, \`menu-hero:${accent.toString(16)}\`, 260, 260, (g) => { /* drawChapterOneHero with centre (130,130) via g.translateCanvas(130, 130) */ })`, add `bakedImage(...)` to the emblem container in place of `emblemGraphics`, hide `emblemGraphics`, set a `heroBaked` flag, and `return` without clearing on later frames. Size 260 = hero radius 118 + stroke, ×2.

- [ ] **Step 4: Run** — `npx vitest run tests/dualJewelEmblemHero.test.ts && npm test` → green.

- [ ] **Step 5: Device check** — menu screenshot vs `screens/menu.png`; menu fps and profile; log.

- [ ] **Step 6: Commit (when asked)** — `perf: draw the menu's Chapter I hero once`.

---

### Task 6: Time bar redraws only on change

**Files:**
- Modify: `src/presentation/hud/TimeBar.ts:71-95` (`update`)
- Test: `tests/timeBarRedraw.test.ts`

**Interfaces:**
- Produces: pure `export function fillDrawKey(fillWidthPx: number, color: number): string` in `TimeBar.ts` — `${Math.round(fillWidthPx)}:${color}`.

- [ ] **Step 1: Failing test**

```ts
// tests/timeBarRedraw.test.ts
import { describe, expect, test } from 'vitest';
import { fillDrawKey } from '../src/presentation/hud/TimeBar.ts';

describe('fillDrawKey', () => {
  test('sub-pixel progress keeps the same key, a new pixel or colour changes it', () => {
    expect(fillDrawKey(200.2, 0xffc857)).toBe(fillDrawKey(199.9, 0xffc857));
    expect(fillDrawKey(201, 0xffc857)).not.toBe(fillDrawKey(200, 0xffc857));
    expect(fillDrawKey(200, 0xff0000)).not.toBe(fillDrawKey(200, 0xffc857));
  });
});
```

- [ ] **Step 2: Run** — FAIL (not exported).

- [ ] **Step 3: Implement**

```ts
export function fillDrawKey(fillWidthPx: number, color: number): string {
  return `${Math.round(fillWidthPx)}:${color}`;
}
```

Add a field `private lastFillKey = '';` and in `update()` compute `fillW` (0 when `model.fill <= 0`) before clearing; wrap the `this.fill.clear()` … gloss-band drawing in:

```ts
    const key = fillDrawKey(model.fill > 0 ? Math.max(inner, (width - 6) * model.fill) : 0, model.color);
    if (key !== this.lastFillKey) {
      this.lastFillKey = key;
      this.fill.clear();
      // …existing fill + gloss drawing, unchanged…
    }
```

Leave the star drop/restore loop after it, unchanged. (The bar is ~600 design units wide and drains over ~60–120 s, so it now redraws a few times per second instead of 60.)

- [ ] **Step 4: Run** — `npx vitest run tests/timeBarRedraw.test.ts && npm test` → green (`tests/timeBar*.test.ts` included).

- [ ] **Step 5: Commit (when asked)** — `perf: redraw the time bar only when its width or colour changes`.

---

### Task 7: Menu ambient motes leak

**Files:**
- Modify: `src/presentation/scenes/MenuScene.ts` (`create`, field at line 73)
- Test: `tests/menuAmbientMotes.test.ts`

Why (structure report, lead-verified): `ambientMotes` is a class field initialised once; Phaser reuses the scene instance, `create` pushes new motes on every visit (`:910`) and `update` (`:849`) keeps iterating the destroyed ones from earlier visits, so the menu gets slower each time the player returns.

- [ ] **Step 1: Failing test** — with the fake scene helper, run `create()` twice on one `MenuScene` instance (read how `tests/menuScene*.test.ts` builds it: `grep -rln "MenuScene" tests`) and assert the motes array length after the second `create` equals the length after the first. Access the private field with `(scene as unknown as { ambientMotes: unknown[] }).ambientMotes`.

- [ ] **Step 2: Run** — FAIL (length doubles).

- [ ] **Step 3: Implement** — first line of `create()` state resets: `this.ambientMotes = [];` (next to the other per-visit resets). Check the two looping `time.addEvent` timers in `buildCasualMirrorLogo` (`:551-562`): if that method can run twice in one visit (language change rebuilds the logo — trace it), keep the `TimerEvent`s in fields and `remove(false)` them before rebuilding.

- [ ] **Step 4: Run** — `npm test` → green.

- [ ] **Step 5: Device check** — menu → map → menu ×5, then menu fps; it must match the first visit (log both).

- [ ] **Step 6: Commit (when asked)** — `fix: reset the menu's ambient motes on each visit`.

---

### Task 8: Re-measure, decide the next round

- [ ] Full baseline again on the Redmi 12 (S0–S3 of the README table, same method), plus S4 victory, S5 cold start, S6 5-minute thermal run that were not taken yet.
- [ ] Profile menu, map, play; list what is now on top.
- [ ] Write the results and a recommendation for the next round into the README (candidates kept from the first plan: fps cap / idle throttling, `BoardRenderer` overlay and ring redraws, masks, galaxy SVG raster size, ~0.9 GB graphics memory, render resolution — the last one needs the owner's eye).
- [ ] Update `STATUS.md`, `CHANGELOG.md`.

## Measuring targets (Redmi 12, debug APK)

| Screen | Baseline | Target after Task 8 |
| --- | --- | --- |
| Level map at rest | 14–15 fps, main thread 100% busy | ≥ 45 fps |
| Level map with chapter I complete | not measured | ≥ 40 fps |
| Menu at rest | 45–46 fps | ≥ 55 fps |
| Play 3-8 at rest / dragging | 57 fps / p99 113 ms (with an extra ad WebView) | ≥ 55 fps / p99 ≤ 50 ms |
