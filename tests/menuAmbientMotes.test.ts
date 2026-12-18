import { describe, expect, test, vi } from 'vitest';

vi.mock('phaser', () => ({ default: { Scene: class {}, Math: {}, Display: { Color: {} } } }));

import { MenuScene } from '../src/presentation/scenes/MenuScene.ts';

function fakeImage() {
  const img: Record<string, unknown> = { destroyed: false };
  for (const m of ['setDepth', 'setDisplaySize', 'setTint', 'setAlpha']) img[m] = () => img;
  img.destroy = () => { img.destroyed = true; };
  return img;
}

describe('MenuScene ambient motes', () => {
  test('a second visit on the same scene instance does not accumulate motes', () => {
    const scene = Object.create(MenuScene.prototype) as Record<string, unknown>;
    scene.add = { image: () => fakeImage() };
    scene.textures = { exists: () => true };
    const setup = (scene as unknown as { setupAmbientMotes(t: unknown): void }).setupAmbientMotes.bind(scene);
    const theme = { colors: { accent: 0xffffff } };
    // Phaser reuses the instance: the field initialiser runs once, create() runs per visit.
    scene.ambientMotes = [];
    setup(theme);
    const first = (scene.ambientMotes as unknown[]).length;
    setup(theme);
    expect((scene.ambientMotes as unknown[]).length).toBe(first);
  });
});
