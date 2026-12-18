import { describe, expect, test } from 'vitest';
import { BANNER_CLEARANCE, computeLayout, layoutWithBanner } from '../src/presentation/board/layout.ts';

const NO_SAFE = { top: 0, bottom: 0 };
/** Redmi 12: 392x894 CSS px -> 720 x ~1642 design units; a 61 dp banner is ~112 design units. */
const TALL_HEIGHT = 1642;
const BANNER = 112;

const barBottom = (l: ReturnType<typeof computeLayout>): number => l.bottomBarBounds.y + l.bottomBarBounds.height;

describe('layoutWithBanner', () => {
  test('tall screen: tray and buttons end above the banner plus the clearance', () => {
    const { layout, banner } = layoutWithBanner(720, TALL_HEIGHT, NO_SAFE, BANNER);
    expect(banner).toBe(true);
    expect(barBottom(layout)).toBeLessThanOrEqual(TALL_HEIGHT - BANNER - BANNER_CLEARANCE);
    // The board does not shrink and does not overlap the tray.
    expect(layout.boardBounds.height).toBe(800);
    expect(layout.trayBounds.y).toBeGreaterThan(layout.boardBounds.y + layout.boardBounds.height);
  });

  test('9:16 screen has no room under the board: no banner, layout unchanged', () => {
    const { layout, banner } = layoutWithBanner(720, 1280, NO_SAFE, BANNER);
    expect(banner).toBe(false);
    expect(layout).toEqual(computeLayout(720, 1280, NO_SAFE));
  });

  test('no banner height: plain layout', () => {
    const { layout, banner } = layoutWithBanner(720, TALL_HEIGHT, NO_SAFE, 0);
    expect(banner).toBe(false);
    expect(layout).toEqual(computeLayout(720, TALL_HEIGHT, NO_SAFE));
  });

  test('the banner covers the bottom safe area, so the larger of the two is reserved, not their sum', () => {
    const withInset = layoutWithBanner(720, TALL_HEIGHT, { top: 0, bottom: 40 }, BANNER).layout;
    const without = layoutWithBanner(720, TALL_HEIGHT, NO_SAFE, BANNER).layout;
    expect(withInset.bottomBarBounds.y).toBe(without.bottomBarBounds.y);
    expect(withInset.trayBounds.y).toBe(without.trayBounds.y);
  });
});
