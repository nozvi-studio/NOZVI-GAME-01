import type { HapticsPort, ImpactLevel, NotifyKind } from '../../engine/core/platform/haptics.ts';
import type { FeedbackEvent } from './feedbackEvents.ts';

export type HapticCue = { kind: 'impact'; style: ImpactLevel } | { kind: 'notify'; type: NotifyKind };

/** `won` không có ở đây: chuỗi thắng rung `success` ở mốc 900 ms */
export const HAPTIC_CUES: Partial<Record<FeedbackEvent['type'], HapticCue>> = {
  lift: { kind: 'impact', style: 'light' },
  snap: { kind: 'impact', style: 'medium' },
  'settle-temporary': { kind: 'impact', style: 'light' },
  rotate: { kind: 'impact', style: 'light' },
  'rotate-blocked': { kind: 'notify', type: 'warning' },
  reset: { kind: 'impact', style: 'light' },
};

/** The cue for one event: a snap that misses its target is only a light touch, like its short sound. */
export function hapticCueFor(event: FeedbackEvent): HapticCue | undefined {
  if (event.type === 'snap' && !event.onTarget) return { kind: 'impact', style: 'light' };
  return HAPTIC_CUES[event.type];
}

export function playCue(port: HapticsPort, cue: HapticCue | undefined): void {
  if (!cue) return;
  if (cue.kind === 'impact') port.impact(cue.style);
  else port.notify(cue.type);
}
