import { describe, expect, test, vi } from 'vitest';

vi.mock('phaser', () => ({ default: { Geom: { Point: class { constructor(public x: number, public y: number) {} } } } }));

const { GEAR_TEETH, gearOutline, globeParallelHalfWidth } = await import('../src/presentation/menu/menuButtons.ts');

describe('settings cog', () => {
  test('has teeth: points alternate between the tooth tips and the valleys', () => {
    const pts = gearOutline(1);
    const radii = pts.map((p) => Math.hypot(p.x, p.y));
    expect(pts.length).toBe(GEAR_TEETH * 5);
    expect(Math.max(...radii)).toBeCloseTo(10.5, 5);
    expect(Math.min(...radii)).toBeCloseTo(7.6, 5);
    // 8 flat tooth tops of two points each at the outer radius
    expect(radii.filter((r) => Math.abs(r - 10.5) < 1e-6).length).toBe(GEAR_TEETH * 2);
  });

  test('fits the 24 unit icon box and is centred', () => {
    const pts = gearOutline(1);
    for (const p of pts) expect(Math.hypot(p.x, p.y)).toBeLessThanOrEqual(12);
    const cx = pts.reduce((n, p) => n + p.x, 0) / pts.length;
    const cy = pts.reduce((n, p) => n + p.y, 0) / pts.length;
    expect(Math.abs(cx)).toBeLessThan(1e-9);
    expect(Math.abs(cy)).toBeLessThan(1e-9);
  });
});

describe('language globe', () => {
  test('parallels end on the outline', () => {
    expect(globeParallelHalfWidth(10, 5)).toBeCloseTo(Math.sqrt(75), 9);
    expect(globeParallelHalfWidth(10, 0)).toBe(10);
    expect(globeParallelHalfWidth(10, 12)).toBe(0);
  });
});
