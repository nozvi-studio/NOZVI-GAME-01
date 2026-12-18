# Owner feedback 2026-12-19 — verification (no fix yet)

Owner asked to verify before fixing. All three points are confirmed.

## 1. Settings button looks like a brightness icon — confirmed
- `drawGear` (`src/presentation/menu/menuButtons.ts:~87`), used by `MenuScene.ts:~207`, draws a 3.2-unit ring plus eight short detached rays: the standard "sun / brightness" glyph, not a cog (screenshot `settings-icon.png`, Redmi 12). The comment calls it "the mockup's gear", so the mockup itself used this glyph.
- `TextureFactory` also builds an `icon_gear` canvas texture (`TextureFactory.ts:~357`) that nothing uses.
- Fix direction: a real cog (toothed ring around a hole), same size and colour; check the other gear uses (Pause / Settings rows) for consistency.

## 2. Triangles of different sizes look alike in the tray — confirmed
- Tray pieces are scaled by `trayRelativeSize = sqrt(frameSize / largestFrameSize)` (`src/presentation/board/layout.ts:~302`, used by `BoardRenderer.ts:~579` and `pieceMotion.ts:~140`), a deliberate choice so small pieces are not tiny. It compresses differences: 48 vs 64 on the board (−25%) shows as −13% in the tray; 32 vs 48 (−33%) as −18%.
- 20 of 58 levels mix sizes of the same shape (e.g. 1-3 triangle 64/32/16, 1-5 32/48/64, 2-19 and 2-24 64/48, 2-1 96/48, 2-13 circle 96/32). Screenshot `tray-1-5-and-2-19.png` (headless Chrome at Redmi 12 size).
- Owner's idea: a size label under each tray piece (e.g. "2x2", "3x3"). Pieces are measured in cells (`frameSize`, 8 cells = one board grid step), so a label could read the frame size in grid steps (16 → 2, 24 → 3, 32 → 4, 48 → 6, 64 → 8). Alternative or complement: a less compressed size ratio (e.g. exponent 0.75 instead of 0.5).

## 3. Dropped pieces often land off by one step — confirmed
- All 58 levels use `placement: 'free'`: a drop snaps to the nearest 8-cell grid intersection (`nearestGridOrigin`, `src/domain/freePlacement.ts`). Intersections are 40 design units apart (~22 CSS px on the Redmi 12), so a drop more than half a step (~11 CSS px, ~3 mm) from the exact spot snaps to the neighbour.
- Simulation with the game's own `freeSnapOrigin` on all 241 pieces of the sample solutions (`snapsim.mts`), drop centre spread uniformly in a disc of radius r around the exact spot:

  | r (CSS px, Redmi 12) | lands exactly |
  | --- | --- |
  | 8 (~2 mm) | 100% |
  | 11 (~3 mm) | 95% |
  | 14 (~3.7 mm) | 75% |
  | 18 (~4.8 mm) | 49% |
  | 24 (~6.4 mm) | 25% |

- The engine already supports target magnetism: `freeSnapOrigin` snaps to the piece's sample-solution origin within `targetSnapRadiusSq` (default constant 48 ≈ 7 cells, "TSN-04"), but **no level sets it**, so it never runs. Fix direction: turn it on (per level or by default) and tune the radius on the phone; design question for the owner: how much help is fair (it also makes a wrong-but-close placement jump onto the answer).
- Not the cause: the touch lift (80 px) is applied the same way to the preview and the drop (`engageLift`, `updateDrag`, `finishDrag` share `pointerOffset`).

## Decisions and fixes (2026-12-19)
- 1: fixed on `fix/menu-icons` (toothed cog). Also found while looking: the language globe (🌐 emoji in a Phaser Text) was clipped at the top on Android; replaced by line art. `menu-icons-before-after.png` (top: before on the Redmi 12, bottom: after in headless Chrome at Redmi 12 size).
- 2: owner has not decided the label format yet; on hold.
- 3: owner keeps the current snapping for now and will ask QA; on hold.
