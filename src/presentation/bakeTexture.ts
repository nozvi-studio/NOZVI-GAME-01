import type Phaser from 'phaser';

/**
 * Phaser 3 re-triangulates every filled Graphics path on every frame (Earcut), even when nothing changed:
 * on a Redmi 12 that kept the main thread 96–100% busy. Static shapes are drawn once into a texture here.
 * The texture is drawn at device resolution (the camera zoom set by applyDesignViewport) so it stays sharp,
 * and shown at design size by scaling the Image by 1/res.
 */
export function bakedPixelSize(designSize: number, res: number): number {
  return Math.max(1, Math.ceil(designSize * res));
}

export function bakeTexture(
  scene: Phaser.Scene,
  key: string,
  width: number,
  height: number,
  draw: (g: Phaser.GameObjects.Graphics) => void
): { key: string; res: number } {
  const zoom = scene.cameras.main.zoom;
  const res = Number.isFinite(zoom) && zoom >= 1 ? zoom : 1;
  // Keyed by resolution so a cached texture is never reused at a different zoom (its pixel size would be wrong).
  const textureKey = `${key}@${res.toFixed(3)}`;
  if (!scene.textures.exists(textureKey)) {
    const g = scene.make.graphics({ x: 0, y: 0 }, false);
    // generateTexture renders through the Graphics' own transform, so scaling the object scales the drawing.
    g.setScale(res);
    draw(g);
    g.generateTexture(textureKey, bakedPixelSize(width, res), bakedPixelSize(height, res));
    g.destroy();
  }
  return { key: textureKey, res };
}

export function bakedImage(
  scene: Phaser.Scene,
  baked: { key: string; res: number },
  x: number,
  y: number
): Phaser.GameObjects.Image {
  return scene.add.image(x, y, baked.key).setOrigin(0.5).setScale(1 / baked.res);
}
