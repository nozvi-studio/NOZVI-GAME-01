import type { Patch } from '../../../engine/core/audio-synth/patch.ts';
import { MUSIC_ROOT_HZ } from '../root.ts';

/**
 * Victory chord: one soft major chord (root, third, fifth, octave: the same
 * pentatonic steps 0, 4, 7, 12 the in-level notes use) that swells in together
 * and fades away. It is a single sound, not a run of notes.
 *
 * The earlier victory was a rising line of kalimba notes that all rang on for
 * three seconds and piled up, so it got louder and brighter towards the end and
 * read as a row of pings. Now the four voices enter within 90 ms of each other
 * (just enough to bloom rather than click), the attack is a rounded 140 ms swell,
 * the chord sits around the root (293 to 587 Hz) with a lowpass keeping the top
 * warm, and every voice fades with the same shape, so the sound peaks at the
 * start and only gets quieter.
 */
const STEP = (semitones: number) => MUSIC_ROOT_HZ * 2 ** (semitones / 12);

const voice = (semitones: number, startMs: number, gain: number) =>
  ({
    startMs,
    source: {
      kind: 'fm' as const,
      carrierHz: STEP(semitones),
      ratio: 2,
      index: 0.5,
      indexEnv: { attackMs: 0, decayMs: 400, curve: 'exp' as const },
    },
    filter: { kind: 'lowpass' as const, hz: 2200, q: 0.7 },
    env: { attackMs: 140, decayMs: 2300, curve: 'exp' as const },
    gain,
  });

export const stingerWin: Patch = {
  durationMs: 3000,
  seed: 108,
  layers: [voice(0, 0, 1), voice(4, 30, 0.7), voice(7, 60, 0.7), voice(12, 90, 0.6)],
  normalize: { peak: 0.4 },
};
