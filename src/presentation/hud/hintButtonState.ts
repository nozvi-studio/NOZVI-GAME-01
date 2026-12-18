import type { Stars } from '../../domain/starRating.ts';

export type HintButtonState = 'hidden' | 'idle' | 'active';

/**
 * Owner rule (2026-12-16): the "?" sits grey in the header from the start of a level, so new players
 * see that hints exist, and lights up once the first time star is lost. Because a hint can only be
 * used after a star is gone, a hinted clear can never earn 3 stars.
 * `stars` is null when the level has no time stars (endless): no hint there for now.
 */
export function hintButtonState(input: {
  adsReady: boolean;
  tutorialActive: boolean;
  showDuringTutorial?: boolean;
  freeHint?: boolean;
  phase: string;
  stars: Stars | null;
}): HintButtonState {
  if (!input.adsReady || (input.tutorialActive && !input.showDuringTutorial) || input.phase !== 'playing' || input.stars === null) {
    return 'hidden';
  }
  if (input.tutorialActive) return 'idle';
  if (input.freeHint) return 'active';
  return input.stars < 3 ? 'active' : 'idle';
}
