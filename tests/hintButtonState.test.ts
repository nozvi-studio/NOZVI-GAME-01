import { describe, expect, test } from 'vitest';
import { hintButtonState } from '../src/presentation/hud/hintButtonState.ts';

const base = { adsReady: true, tutorialActive: false, phase: 'playing' as const, stars: 3 as const };

describe('hint button state', () => {
  test('grey from the start of a level, so players see a hint exists', () => {
    expect(hintButtonState(base)).toBe('idle');
  });

  test('lights up as soon as the first star is lost, and stays lit at 1 and 0 stars', () => {
    expect(hintButtonState({ ...base, stars: 2 })).toBe('active');
    expect(hintButtonState({ ...base, stars: 1 })).toBe('active');
    expect(hintButtonState({ ...base, stars: 0 })).toBe('active');
  });

  test('a reset brings the stars back, so the button goes back to grey', () => {
    expect(hintButtonState({ ...base, stars: 3 })).toBe('idle');
  });

  test('hidden without ads, during the tutorial, after the win, and with no time stars (endless)', () => {
    expect(hintButtonState({ ...base, adsReady: false })).toBe('hidden');
    expect(hintButtonState({ ...base, tutorialActive: true })).toBe('hidden');
    expect(hintButtonState({ ...base, phase: 'won' })).toBe('hidden');
    expect(hintButtonState({ ...base, stars: null })).toBe('hidden');
  });
});
