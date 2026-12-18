import { describe, expect, test, vi } from 'vitest';
import { bakedPixelSize, bakeTexture } from '../src/presentation/bakeTexture.ts';

function fakeScene(zoom: number) {
  const created = new Set<string>();
  const graphics = {
    setScale: vi.fn().mockReturnThis(),
    generateTexture: vi.fn((key: string) => created.add(key)),
    destroy: vi.fn(),
  };
  const scene = {
    cameras: { main: { zoom } },
    textures: { exists: (key: string) => created.has(key) },
    make: { graphics: vi.fn(() => graphics) },
  };
  return { scene: scene as unknown as Phaser.Scene, graphics };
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
    expect(bakeTexture(scene, 'k', 100, 40, draw)).toEqual({ key: 'k', res: 1.5 });
    expect(graphics.setScale).toHaveBeenCalledWith(1.5);
    expect(graphics.generateTexture).toHaveBeenCalledWith('k', 150, 60);
    expect(graphics.destroy).toHaveBeenCalled();
    bakeTexture(scene, 'k', 100, 40, draw);
    expect(draw).toHaveBeenCalledTimes(1);
  });

  test('zoom missing or below 1 falls back to 1', () => {
    const { scene, graphics } = fakeScene(0);
    bakeTexture(scene, 'z', 10, 10, () => {});
    expect(graphics.generateTexture).toHaveBeenCalledWith('z', 10, 10);
  });
});
