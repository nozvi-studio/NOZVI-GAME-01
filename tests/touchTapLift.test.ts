import { describe, expect, test } from 'vitest';
import { campaignManifest } from '../src/content/manifest.ts';
import { loadLevel } from '../src/content/catalog.ts';
import { createProgressRepository } from '../src/infrastructure/progressRepository.ts';
import { PlayController } from '../src/application/playController.ts';
import { computeLayout, gridToCanvas, pieceHitbox } from '../src/presentation/board/layout.ts';
import { FEEDBACK_TOKENS } from '../src/presentation/designTokens.ts';

const LIFT = FEEDBACK_TOKENS.fingerLift;
const SLOP = FEEDBACK_TOKENS.doubleTap.slopPx;

function setup(levelId: string) {
  const layout = computeLayout(720, 1280);
  const level = loadLevel(levelId, 'harness');
  const data: Record<string, string> = {};
  const repo = createProgressRepository(
    { getItem: (k) => data[k] ?? null, setItem: (k, v) => void (data[k] = v) },
    campaignManifest,
    'oracle-v1'
  );
  const controller = new PlayController(level, repo, true);
  const piece = level.pieces[0];
  const hb = pieceHitbox(piece, { kind: 'tray', turns: 0 }, layout, 0, level.pieces.length);
  const b = layout.boardBounds;
  const bx = b.x + b.width / 2;
  const by = b.y + b.height / 2;
  controller.onPointerDown(hb.x + hb.width / 2, hb.y + hb.height / 2, layout, 0);
  controller.onPointerMove(bx, by, layout);
  controller.onPointerUp(bx, by, layout);
  const placed = controller.getPuzzleState().pieces[piece.id] as { x: number; y: number };
  const half = piece.frameSize / 2;
  const centre = gridToCanvas(placed.x + half, placed.y + half, layout);
  return { layout, level, controller, piece, placed, centre };
}

describe('touch tap on a placed piece (chapter 3)', () => {
  for (const id of ['3-1', '3-5', '3-12']) {
    test(`${id}: tap and release leaves the piece where it was, and a second press still hits it`, () => {
      const { layout, controller, piece, placed, centre } = setup(id);
      expect(controller.onPointerDown(centre.x, centre.y, layout, LIFT)).toBe(true);
      controller.onPointerUp(centre.x, centre.y, layout);
      expect(controller.getPuzzleState().pieces[piece.id]).toEqual(placed);
      expect(controller.pieceAt(centre.x, centre.y, layout)).toBe(piece.id);
    });

    test(`${id}: a jitter inside the slop is still a tap`, () => {
      const { layout, controller, piece, placed, centre } = setup(id);
      controller.onPointerDown(centre.x, centre.y, layout, LIFT);
      controller.onPointerMove(centre.x + SLOP - 2, centre.y, layout);
      controller.onPointerUp(centre.x + SLOP - 2, centre.y, layout);
      const after = controller.getPuzzleState().pieces[piece.id] as { x: number; y: number };
      expect(after.y).toBe(placed.y);
    });

    test(`${id}: a real drag still carries the piece ${LIFT}px above the finger`, () => {
      const { layout, controller, centre } = setup(id);
      controller.onPointerDown(centre.x, centre.y, layout, LIFT);
      controller.onPointerMove(centre.x + 60, centre.y, layout);
      const info = controller.getSnapshot().dragInfo!;
      expect(info.y).toBeCloseTo(centre.y - LIFT, 5);
      expect(info.x).toBeCloseTo(centre.x + 60, 5);
    });
  }

  test('a mouse press never lifts', () => {
    const { layout, controller, centre } = setup('3-1');
    controller.onPointerDown(centre.x, centre.y, layout, 0);
    controller.onPointerMove(centre.x + 60, centre.y, layout);
    expect(controller.getSnapshot().dragInfo!.y).toBeCloseTo(centre.y, 5);
  });
});
