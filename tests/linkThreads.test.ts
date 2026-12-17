import { describe, expect, test } from 'vitest';
import {
  bezierPoint,
  curveDots,
  linkPairs,
  mysticFlicker,
  pairActive,
  ropeRest,
  stepFade,
  stepRope,
  threadSpark,
} from '../src/presentation/board/linkThreads.ts';

/** A drives B and C; C drives D; E has no link. */
const level = {
  pieces: [
    { id: 'A', drives: ['B', 'C'] },
    { id: 'B' },
    { id: 'C', drives: ['D'] },
    { id: 'D' },
    { id: 'E' },
  ],
} as unknown as Parameters<typeof linkPairs>[0];

describe('linkPairs / pairActive', () => {
  test('lists every driver → driven pair once', () => {
    expect(linkPairs(level)).toEqual([
      { from: 'A', to: 'B' },
      { from: 'A', to: 'C' },
      { from: 'C', to: 'D' },
    ]);
  });

  test('links to missing pieces or to itself are ignored', () => {
    const broken = { pieces: [{ id: 'A', drives: ['Z', 'A', 'B'] }, { id: 'B' }] } as unknown as Parameters<typeof linkPairs>[0];
    expect(linkPairs(broken)).toEqual([{ from: 'A', to: 'B' }]);
  });

  test('hidden by default; shown while either piece of the pair is selected, never after a win', () => {
    const pair = { from: 'C', to: 'D' };
    expect(pairActive(pair, null, 'playing')).toBe(false);
    expect(pairActive(pair, 'E', 'playing')).toBe(false);
    expect(pairActive(pair, 'C', 'playing')).toBe(true);
    expect(pairActive(pair, 'D', 'playing')).toBe(true);
    expect(pairActive(pair, 'C', 'won')).toBe(false);
  });
});

describe('stepFade', () => {
  test('rises over inMs and falls over outMs, clamped to 0..1', () => {
    const opts = { inMs: 400, outMs: 800 };
    expect(stepFade(0, true, 200, opts)).toBeCloseTo(0.5);
    expect(stepFade(0.9, true, 200, opts)).toBe(1);
    expect(stepFade(1, false, 400, opts)).toBeCloseTo(0.5);
    expect(stepFade(0.1, false, 400, opts)).toBe(0);
  });
});

describe('mysticFlicker', () => {
  test('stays between floor and 1 and is not constant', () => {
    const values = new Set<number>();
    for (let t = 0; t < 6000; t += 37) {
      const v = mysticFlicker(t, 0.3, 0.4);
      expect(v).toBeGreaterThanOrEqual(0.4 - 1e-9);
      expect(v).toBeLessThanOrEqual(1 + 1e-9);
      values.add(Math.round(v * 100));
    }
    expect(values.size).toBeGreaterThan(10);
  });
});

describe('rope', () => {
  const a = { x: 0, y: 0 };
  const b = { x: 100, y: 0 };

  test('at rest the middle hangs below the straight line, by sag × length, within the clamp', () => {
    const rest = ropeRest(a, b, { sag: 0.15, minSag: 4, maxSag: 30 });
    expect(rest.x).toBeCloseTo(50);
    expect(rest.y).toBeCloseTo(15);
    expect(ropeRest(a, { x: 1000, y: 0 }, { sag: 0.15, minSag: 4, maxSag: 30 }).y).toBeCloseTo(30);
  });

  test('the spring settles on the rest point without overshooting forever', () => {
    let rope = { x: 50, y: -40, vx: 0, vy: 0 };
    const target = { x: 50, y: 15 };
    for (let i = 0; i < 300; i++) rope = stepRope(rope, target, 16, { stiffness: 60, damping: 9 });
    expect(rope.x).toBeCloseTo(50, 1);
    expect(rope.y).toBeCloseTo(15, 1);
    expect(Math.abs(rope.vy)).toBeLessThan(0.5);
  });

  test('a long frame does not blow the spring up', () => {
    const rope = stepRope({ x: 0, y: 0, vx: 0, vy: 0 }, { x: 100, y: 0 }, 2000, { stiffness: 60, damping: 9 });
    expect(Math.abs(rope.x)).toBeLessThan(200);
  });
});

describe('curve', () => {
  test('bezierPoint runs from start (0) through the control pull to end (1)', () => {
    const c = { x: 50, y: 40 };
    expect(bezierPoint({ x: 0, y: 0 }, c, { x: 100, y: 0 }, 0)).toEqual({ x: 0, y: 0 });
    expect(bezierPoint({ x: 0, y: 0 }, c, { x: 100, y: 0 }, 1)).toEqual({ x: 100, y: 0 });
    expect(bezierPoint({ x: 0, y: 0 }, c, { x: 100, y: 0 }, 0.5)).toEqual({ x: 50, y: 20 });
  });

  test('curveDots spaces dots evenly along a straight curve, leaving the trimmed ends clear', () => {
    const dots = curveDots({ x: 0, y: 0 }, { x: 50, y: 0 }, { x: 100, y: 0 }, { trimStart: 10, trimEnd: 10, spacing: 20 });
    expect(dots.map((d) => Math.round(d.x))).toEqual([10, 30, 50, 70, 90]);
  });

  test('too short a curve gives no dots', () => {
    expect(curveDots({ x: 0, y: 0 }, { x: 7, y: 0 }, { x: 15, y: 0 }, { trimStart: 10, trimEnd: 10, spacing: 5 })).toEqual([]);
  });
});

describe('threadSpark', () => {
  const cycle = { cycleMs: 1000, travel: 0.5 };

  test('runs from the driver end (0) to the driven end (1), then rests out of sight', () => {
    expect(threadSpark(0, cycle, 0)).toBeCloseTo(0);
    expect(threadSpark(250, cycle, 0)).toBeCloseTo(0.5);
    expect(threadSpark(600, cycle, 0)).toBeNull();
    expect(threadSpark(1250, cycle, 0)).toBeCloseTo(0.5);
  });

  test('an offset staggers threads', () => {
    expect(threadSpark(0, cycle, 0.25)).toBeCloseTo(0.5);
  });
});
