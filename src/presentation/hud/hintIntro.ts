import type { StoragePort } from '../../application/progressPort.ts';
import type { Stars } from '../../domain/starRating.ts';
import type { HintButtonState } from './hintButtonState.ts';

export const HINT_READY_BUBBLE_STORAGE_KEY = 'nozvi.hintReadyBubble.v1';

export interface HintReadyBubbleStore {
  isShown(): boolean;
  markShown(): void;
}

/** One-time flag for the hint-ready speech bubble; storage errors fall back to memory. */
export function createHintReadyBubbleStore(storage: StoragePort): HintReadyBubbleStore {
  let shown = false;
  return {
    isShown() {
      if (shown) return true;
      try {
        shown = storage.getItem(HINT_READY_BUBBLE_STORAGE_KEY) === '1';
      } catch {
        // Unreadable storage: treat as not yet shown.
      }
      return shown;
    },
    markShown() {
      shown = true;
      try {
        storage.setItem(HINT_READY_BUBBLE_STORAGE_KEY, '1');
      } catch {
        // Memory-only: lasts for this session.
      }
    },
  };
}

/** Pure decision: show the one-time ready bubble only on the first star-driven activation outside a tutorial. */
export function shouldShowHintReadyBubble(input: {
  prevState: HintButtonState;
  nextState: HintButtonState;
  tutorialActive: boolean;
  freeHint?: boolean;
  store: HintReadyBubbleStore;
}): boolean {
  return (
    input.nextState === 'active' &&
    input.prevState !== 'active' &&
    !input.tutorialActive &&
    !input.freeHint &&
    !input.store.isShown()
  );
}

/** Index (0 = left, 1 = middle, 2 = right) of the next star that will fall on the time bar, or null if none remain. */
export function nextStarToFallIndex(stars: Stars | null): number | null {
  if (stars === null || stars <= 0) return null;
  return stars - 1;
}

/** Grey-tap demo spark throttle: allow at most one extra spark while one is already in flight. */
export function canLaunchLockedDemoSpark(inFlightCount: number, maxInFlight = 2): boolean {
  return inFlightCount < maxInFlight;
}
