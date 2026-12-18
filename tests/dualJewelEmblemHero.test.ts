import { describe, expect, test, vi } from 'vitest';
import { createFakeScene } from './helpers/fakeScene.ts';
import { DualJewelEmblem } from '../src/presentation/menu/DualJewelEmblem.ts';

const clears = (calls: { method: string; kind: string }[]) =>
  calls.filter((c) => c.kind === 'graphics' && c.method === 'clear').length;

vi.mock('phaser', () => ({ default: { Geom: { Point: class {} } } }));

describe('Chapter I hero', () => {
  test('is baked once and not cleared or redrawn every frame', () => {
    const { scene, calls } = createFakeScene();
    const emblem = new DualJewelEmblem(scene, 360, 640, 0x5ad1e0);
    const before = clears(calls);
    const fills = calls.filter((c) => c.method === 'fillPoints').length;
    for (let i = 0; i < 3; i++) emblem.update(16);
    expect(clears(calls) - before).toBe(0);
    expect(calls.filter((c) => c.method === 'fillPoints').length).toBe(fills);
    expect(calls.some((c) => c.method === 'generateTexture')).toBe(true);
  });

  test('the XOR emblem without an accent still redraws each frame', () => {
    const { scene, calls } = createFakeScene();
    const emblem = new DualJewelEmblem(scene, 360, 640);
    emblem.update(16);
    emblem.update(16);
    expect(clears(calls)).toBeGreaterThanOrEqual(4);
  });
});
