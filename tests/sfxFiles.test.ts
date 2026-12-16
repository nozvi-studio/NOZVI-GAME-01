import { existsSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { SFX_KEYS } from '../src/content/audio/index.ts';
import { SFX_FILES } from '../src/content/audio/sfxFiles.ts';
import { AUDIO_TOKENS } from '../src/presentation/designTokens.ts';
import { PIECE_NOTES } from '../src/presentation/feedback/audioCues.ts';

const semis = (a: number, b: number) => 12 * Math.log2(a / b);

describe('sound-effect files', () => {
  test('every key is a real sound and every listed file ships in public/audio/sfx', () => {
    for (const [key, spec] of Object.entries(SFX_FILES)) {
      expect(SFX_KEYS).toContain(key);
      expect(spec!.takes.length).toBeGreaterThan(0);
      for (const t of spec!.takes) expect(existsSync(`public/audio/sfx/${t.file}`)).toBe(true);
    }
  });

  test('every piano note the game asks for is within 5 semitones of a take, and every take is reachable', () => {
    const outroNotes = AUDIO_TOKENS.victoryOutros.flatMap((o) => [...o.phrase, ...o.chord].map(([s]) => s));
    const asked = {
      kalimba: [...PIECE_NOTES, ...PIECE_NOTES.map((s) => s - 12)],
      'kalimba-ring': [...PIECE_NOTES, ...outroNotes],
    } as const;
    for (const [key, notes] of Object.entries(asked)) {
      const spec = SFX_FILES[key as keyof typeof asked]!;
      const used = new Set<number>();
      for (const s of notes) {
        const target = spec.rootHz! * 2 ** (s / 12);
        const best = Math.min(...spec.takes.map((t) => Math.abs(semis(target, t.anchorHz!))));
        expect(best).toBeLessThanOrEqual(5.001);
        spec.takes.forEach((t) => { if (Math.abs(Math.abs(semis(target, t.anchorHz!)) - best) < 1e-6) used.add(t.anchorHz!); });
      }
      for (const t of spec.takes) expect(used.has(t.anchorHz!)).toBe(true);
    }
  });

  test('the map bell plays its takes at their recorded pitch', () => {
    const bell = SFX_FILES.bell!;
    for (const t of bell.takes) expect(Math.abs(semis(bell.rootHz!, t.anchorHz!))).toBeLessThan(0.01);
  });
});
