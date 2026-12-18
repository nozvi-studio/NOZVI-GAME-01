import { describe, expect, test, vi } from 'vitest';
import { createFakeScene } from './helpers/fakeScene.ts';
import { CHAPTER_ONE_HERO_SCALE, DualJewelEmblem, HERO_TEXTURE_SIZE } from '../src/presentation/menu/DualJewelEmblem.ts';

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

describe('Chapter I hero size', () => {
  test('scaling what graphics() returns keeps the baked hero at design size on a zoomed screen', () => {
    const { scene, calls, objects } = createFakeScene();
    (scene as unknown as { cameras: { main: { zoom: number } } }).cameras.main.zoom = 2;
    const emblem = new DualJewelEmblem(scene, 360, 640, 0x5ad1e0);
    const hero = emblem.graphics().find((o) => (o as unknown as { __kind: string }).__kind === 'container')!;
    const s = 1.8;
    hero.setScale(s);
    const heroId = (hero as unknown as { __id: number }).__id;
    const containerScale = calls.filter((c) => c.owner === heroId && c.method === 'setScale').at(-1)!.args[0] as number;
    const image = objects.find((o) => o.__kind === 'image')!;
    const imageScale = calls.find((c) => c.owner === image.__id && c.method === 'setScale')!.args[0] as number;
    // Oversampled at the hero's rest scale: texture px = design * res * rest, image scale = 1 / (res * rest).
    expect(containerScale * imageScale).toBeCloseTo(s / (2 * CHAPTER_ONE_HERO_SCALE));
    const gen = calls.find((c) => c.method === 'generateTexture')!;
    expect(gen.args[1] as number).toBeGreaterThanOrEqual(Math.ceil(HERO_TEXTURE_SIZE * 2 * CHAPTER_ONE_HERO_SCALE) - 1);
  });
});
