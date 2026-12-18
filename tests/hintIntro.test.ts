import { describe, expect, it } from 'vitest';
import type { StoragePort } from '../src/application/progressPort.ts';
import {
  HINT_READY_BUBBLE_STORAGE_KEY,
  canLaunchLockedDemoSpark,
  createHintReadyBubbleStore,
  nextStarToFallIndex,
  shouldShowHintReadyBubble,
} from '../src/presentation/hud/hintIntro.ts';

function memoryStorage(initial: Record<string, string> = {}): StoragePort & { data: Record<string, string> } {
  const data = { ...initial };
  return {
    data,
    getItem: (key) => (key in data ? data[key] : null),
    setItem: (key, value) => {
      data[key] = value;
    },
  };
}

const throwingStorage: StoragePort = {
  getItem: () => {
    throw new Error('blocked');
  },
  setItem: () => {
    throw new Error('full');
  },
};

describe('hint ready bubble intro', () => {
  it('shows only on the first transition to active, and never twice once marked shown', () => {
    const storage = memoryStorage();
    const store = createHintReadyBubbleStore(storage);

    expect(shouldShowHintReadyBubble({ prevState: 'hidden', nextState: 'idle', tutorialActive: false, store })).toBe(false);
    expect(shouldShowHintReadyBubble({ prevState: 'idle', nextState: 'active', tutorialActive: false, store })).toBe(true);

    store.markShown();
    expect(storage.data[HINT_READY_BUBBLE_STORAGE_KEY]).toBe('1');
    expect(shouldShowHintReadyBubble({ prevState: 'idle', nextState: 'active', tutorialActive: false, store })).toBe(false);
    expect(shouldShowHintReadyBubble({ prevState: 'hidden', nextState: 'active', tutorialActive: false, store })).toBe(false);

    // Persisted across fresh store instances
    const reloaded = createHintReadyBubbleStore(storage);
    expect(shouldShowHintReadyBubble({ prevState: 'idle', nextState: 'active', tutorialActive: false, store: reloaded })).toBe(false);
  });

  it('does not show when already active, while a tutorial is active, or for the free hint', () => {
    const store = createHintReadyBubbleStore(memoryStorage());
    expect(shouldShowHintReadyBubble({ prevState: 'active', nextState: 'active', tutorialActive: false, store })).toBe(false);
    expect(shouldShowHintReadyBubble({ prevState: 'idle', nextState: 'active', tutorialActive: true, store })).toBe(false);
    expect(shouldShowHintReadyBubble({ prevState: 'idle', nextState: 'active', tutorialActive: false, freeHint: true, store })).toBe(false);
  });

  it('treats corrupt storage values as unseen', () => {
    const store = createHintReadyBubbleStore(memoryStorage({ [HINT_READY_BUBBLE_STORAGE_KEY]: 'invalid' }));
    expect(shouldShowHintReadyBubble({ prevState: 'idle', nextState: 'active', tutorialActive: false, store })).toBe(true);
  });

  it('falls back to memory when storage throws', () => {
    const store = createHintReadyBubbleStore(throwingStorage);
    expect(shouldShowHintReadyBubble({ prevState: 'idle', nextState: 'active', tutorialActive: false, store })).toBe(true);
    expect(() => store.markShown()).not.toThrow();
    expect(shouldShowHintReadyBubble({ prevState: 'idle', nextState: 'active', tutorialActive: false, store })).toBe(false);
  });
});

describe('grey-tap locked demo pure helpers', () => {
  it('picks the next star to fall from right (2) to left (0)', () => {
    expect(nextStarToFallIndex(3)).toBe(2);
    expect(nextStarToFallIndex(2)).toBe(1);
    expect(nextStarToFallIndex(1)).toBe(0);
    expect(nextStarToFallIndex(0)).toBeNull();
    expect(nextStarToFallIndex(null)).toBeNull();
  });

  it('allows at most one extra demo spark while one is already in flight', () => {
    expect(canLaunchLockedDemoSpark(0)).toBe(true);
    expect(canLaunchLockedDemoSpark(1)).toBe(true);
    expect(canLaunchLockedDemoSpark(2)).toBe(false);
    expect(canLaunchLockedDemoSpark(3)).toBe(false);
  });
});
