import { describe, expect, test } from 'vitest';
import { arcControl, chargeLevel, circleFillPoints, cubicPoint, quadPoint, randomArc, sparksDue } from '../src/presentation/hud/hintCharge.ts';

describe('chargeLevel', () => {
  test('runs 0 → 1 over the 3-star window (first 15 % of the budget)', () => {
    expect(chargeLevel(0, 10_000)).toBe(0);
    expect(chargeLevel(750, 10_000)).toBeCloseTo(0.5);
    expect(chargeLevel(1500, 10_000)).toBe(1);
    expect(chargeLevel(9000, 10_000)).toBe(1);
  });

  test('a level without a budget counts as fully charged', () => {
    expect(chargeLevel(0, 0)).toBe(1);
  });
});

describe('sparksDue', () => {
  test('one spark each time the clock crosses a multiple of the interval', () => {
    expect(sparksDue(0, 900, 1000)).toBe(0);
    expect(sparksDue(900, 1100, 1000)).toBe(1);
    expect(sparksDue(1999, 2001, 1000)).toBe(1);
  });

  test('a reset (clock going back) or a paused clock emits nothing', () => {
    expect(sparksDue(5000, 0, 1000)).toBe(0);
    expect(sparksDue(1500, 1500, 1000)).toBe(0);
  });

  test('a long frame never floods the screen', () => {
    expect(sparksDue(0, 60_000, 1000)).toBe(1);
  });
});

describe('flight path', () => {
  const a = { x: 0, y: 100 };
  const b = { x: 200, y: 110 };

  test('the control point sits halfway along, lifted above the higher end', () => {
    expect(arcControl(a, b, 40)).toEqual({ x: 100, y: 60 });
  });

  test('quadPoint starts at a, ends at b, and bows towards the control point', () => {
    const c = arcControl(a, b, 40);
    expect(quadPoint(a, c, b, 0)).toEqual(a);
    expect(quadPoint(a, c, b, 1)).toEqual(b);
    expect(quadPoint(a, c, b, 0.5).y).toBeLessThan(100);
  });
});

describe('circleFillPoints', () => {
  test('nothing when empty, the whole disc when full', () => {
    expect(circleFillPoints(30, 0)).toEqual([]);
    const full = circleFillPoints(30, 1, 24);
    const ys = full.map((p) => p.y);
    expect(Math.min(...ys)).toBeCloseTo(-30, 0);
    expect(Math.max(...ys)).toBeCloseTo(30, 0);
  });

  test('half full: everything sits on or below the centre line and inside the circle', () => {
    const pts = circleFillPoints(30, 0.5, 24);
    for (const p of pts) {
      expect(p.y).toBeGreaterThanOrEqual(-1e-9);
      expect(Math.hypot(p.x, p.y)).toBeLessThanOrEqual(30 + 1e-9);
    }
  });
});

describe('random arcs', () => {
  const from = { x: 400, y: 70 };
  const to = { x: 664, y: 56 };

  test('cubicPoint starts at a and ends at b', () => {
    const c1 = { x: 450, y: 0 };
    const c2 = { x: 600, y: 10 };
    expect(cubicPoint(from, c1, c2, to, 0)).toEqual(from);
    expect(cubicPoint(from, c1, c2, to, 1)).toEqual(to);
  });

  test('whatever the dice, both control points stay above the two ends (the spark always arcs up)', () => {
    for (const r of [0, 0.25, 0.5, 0.75, 0.999]) {
      const [c1, c2] = randomArc(from, to, { lift: [40, 90], sway: 0.2 }, () => r);
      expect(c1.y).toBeLessThan(Math.min(from.y, to.y));
      expect(c2.y).toBeLessThan(Math.min(from.y, to.y));
      expect(c1.x).toBeGreaterThan(from.x - 1);
      expect(c2.x).toBeLessThan(to.x + 1);
    }
  });

  test('different dice give different paths', () => {
    const low = randomArc(from, to, { lift: [40, 90], sway: 0.2 }, () => 0.1);
    const high = randomArc(from, to, { lift: [40, 90], sway: 0.2 }, () => 0.9);
    expect(low[0]).not.toEqual(high[0]);
  });
});

describe('flight ceiling', () => {
  test('a high roll is held at minY so the flight stays on screen', () => {
    const [c1, c2] = randomArc({ x: 400, y: 70 }, { x: 664, y: 56 }, { lift: [200, 300], sway: 0, minY: 14 }, () => 0.99);
    expect(c1.y).toBe(14);
    expect(c2.y).toBe(14);
  });
});
