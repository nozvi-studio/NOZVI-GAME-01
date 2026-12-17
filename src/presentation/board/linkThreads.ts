import type { Level } from '../../domain/model.ts';

/**
 * Linked-rotation threads (chapter 3): a thin silk thread from a driver's mark to each piece it turns.
 * Owner, 2026-12-17: thin (clutter risk), hidden until the player touches a linked piece, then it fades
 * in with an uneven glimmer for a mysterious feel, hangs with a little slack and sways like a real thread
 * (a damped spring at its middle), and a small spark runs from the driver to the driven piece.
 * Pure helpers only; drawing lives in `BoardRenderer.syncLinkThreads`.
 */

export type Point = Readonly<{ x: number; y: number }>;

/** One driver → driven pair of the linked rotation. */
export type LinkPair = Readonly<{ from: string; to: string }>;

/** Every driver → driven pair of the level, in piece order; links to missing pieces or to itself are skipped. */
export function linkPairs(level: Pick<Level, 'pieces'>): LinkPair[] {
  const ids = new Set(level.pieces.map((p) => p.id));
  const pairs: LinkPair[] = [];
  for (const piece of level.pieces) {
    for (const to of piece.drives ?? []) {
      if (to !== piece.id && ids.has(to)) pairs.push({ from: piece.id, to });
    }
  }
  return pairs;
}

/** A thread shows only while either of its two pieces is selected, and never once the level is won. */
export function pairActive(pair: LinkPair, selectedId: string | null, phase: 'playing' | 'won'): boolean {
  return phase !== 'won' && selectedId !== null && (selectedId === pair.from || selectedId === pair.to);
}

/** Moves a 0..1 visibility towards shown or hidden: a full fade takes `inMs` in and `outMs` out. */
export function stepFade(current: number, shown: boolean, dtMs: number, opts: Readonly<{ inMs: number; outMs: number }>): number {
  const span = shown ? opts.inMs : opts.outMs;
  const step = span > 0 ? dtMs / span : 1;
  return Math.min(1, Math.max(0, current + (shown ? step : -step)));
}

/**
 * Uneven glimmer between `floor` and 1: two slow waves with unrelated periods, so the thread brightens
 * and fades without a steady beat. `seed` (0..1) keeps neighbouring threads out of step.
 */
export function mysticFlicker(tMs: number, seed: number, floor: number): number {
  const v = 0.5 + 0.25 * Math.sin(tMs / 730 + seed * 6.283) + 0.25 * Math.sin(tMs / 290 + seed * 17.0);
  return floor + (1 - floor) * v;
}

/** Spring state of a thread's middle point. */
export type Rope = { x: number; y: number; vx: number; vy: number };

/** Where a thread's middle hangs at rest: halfway along, dropped by `sag` × length (clamped), like slack silk. */
export function ropeRest(a: Point, b: Point, opts: Readonly<{ sag: number; minSag: number; maxSag: number }>): Point {
  const length = Math.hypot(b.x - a.x, b.y - a.y);
  const drop = Math.min(opts.maxSag, Math.max(opts.minSag, length * opts.sag));
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 + drop };
}

const MAX_SPRING_STEP_MS = 50;

/** One damped-spring step of the thread's middle towards `target` (semi-implicit Euler, frame time capped). */
export function stepRope(rope: Rope, target: Point, dtMs: number, opts: Readonly<{ stiffness: number; damping: number }>): Rope {
  const dt = Math.min(dtMs, MAX_SPRING_STEP_MS) / 1000;
  const vx = rope.vx + (opts.stiffness * (target.x - rope.x) - opts.damping * rope.vx) * dt;
  const vy = rope.vy + (opts.stiffness * (target.y - rope.y) - opts.damping * rope.vy) * dt;
  return { x: rope.x + vx * dt, y: rope.y + vy * dt, vx, vy };
}

/** Point on the quadratic Bézier from `a` (t = 0) to `b` (t = 1) pulled by `control`. */
export function bezierPoint(a: Point, control: Point, b: Point, t: number): Point {
  const u = 1 - t;
  return {
    x: u * u * a.x + 2 * u * t * control.x + t * t * b.x,
    y: u * u * a.y + 2 * u * t * control.y + t * t * b.y,
  };
}

/** The control point that makes the curve pass through `middle` at t = 0.5. */
export function controlThrough(a: Point, middle: Point, b: Point): Point {
  return { x: 2 * middle.x - (a.x + b.x) / 2, y: 2 * middle.y - (a.y + b.y) / 2 };
}

const CURVE_SAMPLES = 32;

/** Arc-length lookup along a quadratic curve: total length, and the point at a given distance. */
export function curveSampler(a: Point, control: Point, b: Point): { length: number; at: (distance: number) => Point } {
  const points: Point[] = [];
  const lengths: number[] = [0];
  for (let i = 0; i <= CURVE_SAMPLES; i++) points.push(bezierPoint(a, control, b, i / CURVE_SAMPLES));
  for (let i = 1; i <= CURVE_SAMPLES; i++) {
    lengths.push(lengths[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y));
  }
  const length = lengths[CURVE_SAMPLES];
  const at = (distance: number): Point => {
    const d = Math.min(length, Math.max(0, distance));
    let i = 1;
    while (i < CURVE_SAMPLES && lengths[i] < d) i++;
    const span = lengths[i] - lengths[i - 1];
    const f = span > 0 ? (d - lengths[i - 1]) / span : 0;
    return { x: points[i - 1].x + (points[i].x - points[i - 1].x) * f, y: points[i - 1].y + (points[i].y - points[i - 1].y) * f };
  };
  return { length, at };
}

/** Evenly spaced dots along the curve, leaving `trimStart`/`trimEnd` clear so the thread stops at the marks. */
export function curveDots(
  a: Point,
  control: Point,
  b: Point,
  opts: Readonly<{ trimStart: number; trimEnd: number; spacing: number }>
): Point[] {
  const curve = curveSampler(a, control, b);
  const end = curve.length - opts.trimEnd;
  if (end <= opts.trimStart || opts.spacing <= 0) return [];
  const dots: Point[] = [];
  for (let d = opts.trimStart; d <= end + 1e-6; d += opts.spacing) dots.push(curve.at(d));
  return dots;
}

/**
 * Where the travelling spark is along a thread, 0 at the driver's mark and 1 at the driven piece, or
 * null while it rests between runs (`travel` of each `cycleMs` running). `offset` staggers threads.
 */
export function threadSpark(tMs: number, opts: Readonly<{ cycleMs: number; travel: number }>, offset: number): number | null {
  if (opts.cycleMs <= 0 || opts.travel <= 0) return null;
  const phase = (((tMs / opts.cycleMs + offset) % 1) + 1) % 1;
  return phase < opts.travel ? phase / opts.travel : null;
}

/** A stable 0..1 number per pair, so sparks and glimmers of different threads stay out of step. */
export function pairSeed(pair: LinkPair): number {
  return ((pair.from + '>' + pair.to).split('').reduce((sum, c) => sum + c.charCodeAt(0), 0) * 0.137) % 1;
}
