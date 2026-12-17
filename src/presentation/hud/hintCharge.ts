import { STAR_PERCENTS } from '../../domain/starRating.ts';

/**
 * The hint button charges while the first time star drains (owner, 2026-12-17): small sparks leave the
 * draining edge of the time bar and fly into the grey "?", which fills like a vessel of light; when the
 * first star falls, the star itself flies in and the button lights up fully. Pure helpers only; drawing
 * lives in `HintButton` and `HintSparks`.
 */

export type Pt = Readonly<{ x: number; y: number }>;

/** How charged the button is: 0 at the start of the level, 1 when the first star (3-star window) is lost. */
export function chargeLevel(elapsedMs: number, budgetMs: number): number {
  const windowMs = (budgetMs * STAR_PERCENTS[0]) / 100;
  if (windowMs <= 0) return 1;
  return Math.min(1, Math.max(0, elapsedMs / windowMs));
}

/**
 * How many sparks to launch this frame: one each time the clock crosses a multiple of `intervalMs`.
 * Nothing when the clock is paused or goes back (Reset), and at most one per frame so a long frame or a
 * tab coming back never floods the header.
 */
export function sparksDue(prevMs: number, nowMs: number, intervalMs: number): number {
  if (intervalMs <= 0 || nowMs <= prevMs) return 0;
  return Math.floor(nowMs / intervalMs) > Math.floor(prevMs / intervalMs) ? 1 : 0;
}

/** Control point of a spark's arc: halfway along, `lift` above the higher of the two ends. */
export function arcControl(a: Pt, b: Pt, lift: number): Pt {
  return { x: (a.x + b.x) / 2, y: Math.min(a.y, b.y) - lift };
}

/** Point on the quadratic curve a → b pulled by `c`, at t in 0..1. */
export function quadPoint(a: Pt, c: Pt, b: Pt, t: number): Pt {
  const u = 1 - t;
  return { x: u * u * a.x + 2 * u * t * c.x + t * t * b.x, y: u * u * a.y + 2 * u * t * c.y + t * t * b.y };
}

/**
 * Outline (centred on the button) of the part of a circle of radius `r` filled up to `level` (0..1) from
 * the bottom: the chord at the fill line, then the arc round the bottom. Empty array when empty.
 */
export function circleFillPoints(r: number, level: number, steps = 32): Pt[] {
  const f = Math.min(1, Math.max(0, level));
  if (f <= 0) return [];
  const lineY = r - 2 * r * f; // y grows downwards; the fill covers y >= lineY
  const half = Math.acos(Math.max(-1, Math.min(1, lineY / r))); // angle from straight down to the chord ends
  const pts: Pt[] = [];
  for (let i = 0; i <= steps; i++) {
    // From the chord's left end, round the bottom, to its right end.
    const a = Math.PI / 2 + half - (2 * half * i) / steps;
    pts.push({ x: r * Math.cos(a), y: r * Math.sin(a) });
  }
  return pts;
}

/** Point on the cubic curve a → b pulled by `c1` then `c2`, at t in 0..1. */
export function cubicPoint(a: Pt, c1: Pt, c2: Pt, b: Pt, t: number): Pt {
  const u = 1 - t;
  const w0 = u * u * u;
  const w1 = 3 * u * u * t;
  const w2 = 3 * u * t * t;
  const w3 = t * t * t;
  return { x: w0 * a.x + w1 * c1.x + w2 * c2.x + w3 * b.x, y: w0 * a.y + w1 * c1.y + w2 * c2.y + w3 * b.y };
}

/**
 * Control points of a slightly different arc for every flight (owner, 2026-12-17: a little randomness).
 * Each control point is lifted by its own roll in `lift` above the higher end and slid along by up to
 * `sway` × the span, so paths bow, lean or curl a little, but always rise and never overshoot the ends.
 * `rand` returns 0..1 (Math.random in play, fixed in tests).
 */
export function randomArc(
  from: Pt,
  to: Pt,
  opts: Readonly<{ lift: readonly [number, number]; sway: number; minY?: number }>,
  rand: () => number
): [Pt, Pt] {
  const top = Math.min(from.y, to.y);
  // Never lift a control above `minY`, so a high roll cannot carry the flight off the top of the screen.
  const ceil = (y: number) => Math.max(opts.minY ?? -Infinity, y);
  const span = to.x - from.x;
  const roll = (min: number, max: number) => min + (max - min) * rand();
  const lift = () => roll(opts.lift[0], opts.lift[1]);
  const slide = () => roll(-opts.sway, opts.sway) * Math.abs(span);
  const c1 = { x: from.x + span * 0.3 + slide(), y: top - lift() };
  const c2 = { x: to.x - span * 0.3 + slide(), y: top - lift() };
  // Keep the controls between the ends so the spark never swings back past where it started or ends.
  const lo = Math.min(from.x, to.x);
  const hi = Math.max(from.x, to.x);
  return [
    { x: Math.min(hi, Math.max(lo, c1.x)), y: ceil(c1.y) },
    { x: Math.min(hi, Math.max(lo, c2.x)), y: ceil(c2.y) },
  ];
}
