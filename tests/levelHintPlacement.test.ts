import { describe, expect, test } from 'vitest';
import { GRID_HEIGHT, GRID_WIDTH } from '../src/domain/model.ts';
import { computeLayout } from '../src/presentation/board/layout.ts';
import { levelHintCentreY, targetRowSpan, HINT_EDGE_GAP } from '../src/presentation/hud/levelHintPlacement.ts';
import { loadLevel } from '../src/content/catalog.ts';

function maskWithRows(top: number, bottom: number): Uint8Array {
  const mask = new Uint8Array(GRID_WIDTH * GRID_HEIGHT);
  for (let y = top; y <= bottom; y++) mask[y * GRID_WIDTH + 60] = 1;
  return mask;
}

const span = (centre: number, height: number) => ({ top: centre - height / 2, bottom: centre + height / 2 });

describe('targetRowSpan', () => {
  test('is the canvas band of the first and last filled rows', () => {
    const layout = computeLayout(720, 1280);
    expect(targetRowSpan(maskWithRows(40, 99), layout)).toEqual({
      top: layout.boardBounds.y + 40 * 5,
      bottom: layout.boardBounds.y + 100 * 5,
    });
  });

  test('is null for an empty mask', () => {
    expect(targetRowSpan(new Uint8Array(GRID_WIDTH * GRID_HEIGHT), computeLayout(720, 1280))).toBeNull();
  });
});

describe('levelHintCentreY', () => {
  test('a tall screen keeps the label in the gap between board and tray', () => {
    const layout = computeLayout(720, 1560);
    const y = levelHintCentreY(layout, 76, targetRowSpan(maskWithRows(40, 99), layout));
    const box = span(y, 76);
    expect(box.top).toBeGreaterThanOrEqual(layout.boardBounds.y + layout.boardBounds.height);
    expect(box.bottom).toBeLessThanOrEqual(layout.trayBounds.y);
  });

  test('a 9:16 screen moves the label into the board, above the tray and below the target', () => {
    const layout = computeLayout(720, 1280);
    const target = targetRowSpan(maskWithRows(40, 99), layout)!;
    const box = span(levelHintCentreY(layout, 76, target), 76);
    expect(box.bottom).toBeLessThanOrEqual(layout.trayBounds.y - HINT_EDGE_GAP);
    expect(box.bottom).toBeLessThanOrEqual(layout.boardBounds.y + layout.boardBounds.height);
    expect(box.top).toBeGreaterThanOrEqual(target.bottom);
  });

  test('a target that reaches the board bottom sends the label above it, below the badge', () => {
    const layout = computeLayout(720, 1280);
    const target = targetRowSpan(maskWithRows(70, 159), layout)!;
    const box = span(levelHintCentreY(layout, 76, target), 76);
    expect(box.bottom).toBeLessThanOrEqual(target.top);
    expect(box.top).toBeGreaterThanOrEqual(layout.targetBadgeY + 80 * layout.targetBadgeScale);
  });

  test('a target filling the board still keeps the label off the tray', () => {
    const layout = computeLayout(720, 1280);
    const box = span(levelHintCentreY(layout, 76, targetRowSpan(maskWithRows(0, 159), layout)), 76);
    expect(box.bottom).toBeLessThanOrEqual(layout.trayBounds.y - HINT_EDGE_GAP);
  });

  test.each(['3-1', '3-8'])('level %s at 9:16 clears both the tray and its target', (id) => {
    const layout = computeLayout(720, 1280);
    const target = targetRowSpan(loadLevel(id, 'harness').targetMask, layout)!;
    const box = span(levelHintCentreY(layout, 76, target), 76);
    expect(box.bottom).toBeLessThanOrEqual(layout.trayBounds.y);
    expect(box.top >= target.bottom || box.bottom <= target.top).toBe(true);
  });
});
