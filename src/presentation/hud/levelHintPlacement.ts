import { GRID_HEIGHT, GRID_WIDTH } from '../../domain/model.ts';
import { targetBadgeBottom, type LayoutMetrics } from '../board/layout.ts';

/** Clear space kept between the label and the board edge, tray, badge or target. */
export const HINT_EDGE_GAP = 8;

export type Band = { top: number; bottom: number };

/** Canvas band covered by the target silhouette (first to last filled row), or null if the mask is empty. */
export function targetRowSpan(targetMask: Uint8Array, layout: LayoutMetrics): Band | null {
  let first = -1;
  let last = -1;
  for (let y = 0; y < GRID_HEIGHT; y++) {
    const row = targetMask.subarray(y * GRID_WIDTH, (y + 1) * GRID_WIDTH);
    if (row.some((cell) => cell !== 0)) {
      if (first < 0) first = y;
      last = y;
    }
  }
  if (first < 0) return null;
  const top = layout.boardBounds.y;
  return { top: top + first * layout.cellPixel, bottom: top + (last + 1) * layout.cellPixel };
}

/**
 * Where the level-start hint label sits (its centre y). It must never cover the tray: the tray
 * holds the pieces and marks the hint explains. On a tall screen the label sits in the gap
 * between board and tray; on a 9:16 screen that gap is only 16 units, so the label moves into
 * the board, into the empty band below the target (or above it, under the target badge).
 */
export function levelHintCentreY(layout: LayoutMetrics, labelHeight: number, target: Band | null): number {
  const half = labelHeight / 2;
  const boardBottom = layout.boardBounds.y + layout.boardBounds.height;
  const gap = layout.trayBounds.y - boardBottom;
  if (gap >= labelHeight + 2 * HINT_EDGE_GAP) return boardBottom + gap / 2;

  const lowest = Math.min(boardBottom, layout.trayBounds.y - HINT_EDGE_GAP) - HINT_EDGE_GAP - half;
  if (!target || lowest - half >= target.bottom + HINT_EDGE_GAP) return lowest;

  const highest = Math.max(layout.boardBounds.y, targetBadgeBottom(layout)) + HINT_EDGE_GAP + half;
  if (highest + half <= target.top - HINT_EDGE_GAP) return highest;

  // The target fills the board: covering part of it beats hiding the tray.
  return lowest;
}
