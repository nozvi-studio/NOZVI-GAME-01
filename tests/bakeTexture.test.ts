import { describe, expect, test, vi } from 'vitest';
import { bakedKey, bakedPixelSize, bakeTexture } from '../src/presentation/bakeTexture.ts';

function fakeScene(zoom: number) {
  const created = new Set<string>();
  const graphics = {
    setScale: vi.fn().mockReturnThis(),
    generateTexture: vi.fn((key: string) => created.add(key)),
    destroy: vi.fn(),
  };
  const camera = { zoom };
  const scene = {
    cameras: { main: camera },
    textures: { exists: (key: string) => created.has(key) },
    make: { graphics: vi.fn(() => graphics) },
  };
  return { scene: scene as unknown as Phaser.Scene, graphics, camera };
}

describe('bakedPixelSize', () => {
  test('rounds up to whole pixels and never returns 0', () => {
    expect(bakedPixelSize(100, 1.497)).toBe(150);
    expect(bakedPixelSize(0.2, 1)).toBe(1);
  });
});

describe('bakeTexture', () => {
  test('draws once at device resolution, then reuses the texture', () => {
    const { scene, graphics } = fakeScene(1.5);
    const draw = vi.fn();
    expect(bakeTexture(scene, 'k', 100, 40, draw)).toEqual({ key: 'k@1.500', res: 1.5 });
    expect(graphics.setScale).toHaveBeenCalledWith(1.5);
    expect(graphics.generateTexture).toHaveBeenCalledWith('k@1.500', 150, 60);
    expect(graphics.destroy).toHaveBeenCalled();
    bakeTexture(scene, 'k', 100, 40, draw);
    expect(draw).toHaveBeenCalledTimes(1);
  });

  test('zoom missing or below 1 falls back to 1', () => {
    const { scene, graphics } = fakeScene(0);
    const baked = bakeTexture(scene, 'z', 10, 10, () => {});
    expect(baked.res).toBe(1);
    expect(graphics.generateTexture).toHaveBeenCalledWith(baked.key, 10, 10);
  });

  test('a zoom change bakes a second texture at its own pixel size, res matches the key', () => {
    const { scene, graphics, camera } = fakeScene(1.5);
    const draw = vi.fn();
    const first = bakeTexture(scene, 'k', 100, 40, draw);
    camera.zoom = 2;
    const second = bakeTexture(scene, 'k', 100, 40, draw);
    expect(second.key).not.toBe(first.key);
    expect(first).toEqual({ key: 'k@1.500', res: 1.5 });
    expect(second).toEqual({ key: 'k@2.000', res: 2 });
    expect(graphics.generateTexture).toHaveBeenNthCalledWith(1, 'k@1.500', 150, 60);
    expect(graphics.generateTexture).toHaveBeenNthCalledWith(2, 'k@2.000', 200, 80);
    expect(draw).toHaveBeenCalledTimes(2);
  });

  test('oversample scale bakes at res*scale, keys it apart, and reports res*scale', () => {
    const { scene, graphics } = fakeScene(2);
    const baked = bakeTexture(scene, 'h', 100, 40, () => {}, { scale: 1.5 });
    expect(baked.res).toBe(3);
    expect(baked.key).not.toBe('h@2.000');
    expect(graphics.setScale).toHaveBeenCalledWith(3);
    expect(graphics.generateTexture).toHaveBeenCalledWith(baked.key, 300, 120);
    expect(bakedKey(scene, 'h', { scale: 1.5 })).toBe(baked.key);
    expect(bakedKey(scene, 'h')).toBe('h@2.000');
  });
});
