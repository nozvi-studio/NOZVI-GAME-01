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

function bakedRes(scene: Phaser.Scene, scale: number): { base: number; res: number } {
  const zoom = scene.cameras.main.zoom;
  const base = Number.isFinite(zoom) && zoom >= 1 ? zoom : 1;
  return { base, res: base * scale };
}

/** Texture key a bake would use at the current zoom; lets callers skip sizing work on a cache hit. */
export function bakedKey(scene: Phaser.Scene, key: string, options: { scale?: number } = {}): string {
  const scale = options.scale ?? 1;
  const { base } = bakedRes(scene, scale);
  // Keyed by resolution (and oversample) so a cached texture is never reused at a different pixel size.
  return scale === 1 ? `${key}@${base.toFixed(3)}` : `${key}@${base.toFixed(3)}x${scale.toFixed(3)}`;
}

/**
 * Baked textures stay in the global TextureManager for the whole session on purpose: they are cheap to keep
 * and costly to redraw. The count is bounded: a few looks per state/accent, at most ~58 levels x 2 modes for
 * silhouettes, each times the distinct zooms, which only change on a window resize.
 * `options.scale` oversamples (bake at zoom * scale) for art shown enlarged; the returned res includes it.
 */
export function bakeTexture(
  scene: Phaser.Scene,
  key: string,
  width: number,
  height: number,
  draw: (g: Phaser.GameObjects.Graphics) => void,
  options: { scale?: number } = {}
): { key: string; res: number } {
  const { res } = bakedRes(scene, options.scale ?? 1);
  const textureKey = bakedKey(scene, key, options);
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
