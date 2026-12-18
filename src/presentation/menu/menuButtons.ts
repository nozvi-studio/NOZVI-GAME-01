import Phaser from 'phaser';

/**
 * Menu chrome from the Menu1/Menu2 mockups (390 px wide), ported to the 720 px
 * canvas, shrunk a little from the strict 720/390 so the menu is not crowded.
 * Every mockup length is multiplied by K.
 */
export const MENU_K = 1.6;

function roundedRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/**
 * The hero "Tiếp tục" button: amber gradient face, hard 5 px lower edge and a
 * soft amber glow (CSS: `0 5px 0 #B87514, 0 0 24px rgba(255,200,87,.55)`).
 * Returns the image, positioned so the face is centred on the origin.
 */
export function createPrimaryButtonImage(
  scene: Phaser.Scene,
  width: number,
  height: number
): Phaser.GameObjects.Image {
  const radius = 20 * MENU_K;
  const edge = 5 * MENU_K;
  const glow = 24 * MENU_K;
  const pad = Math.ceil(glow * 2);
  const w = Math.ceil(width + pad * 2);
  const h = Math.ceil(height + edge + pad * 2);
  const key = `menu-primary-btn-${width}x${height}`;

  if (!scene.textures.exists(key)) {
    const texture = scene.textures.createCanvas(key, w, h);
    if (texture) {
      const ctx = texture.getContext();
      ctx.save();
      ctx.shadowColor = 'rgba(255,200,87,.55)';
      ctx.shadowBlur = glow;
      ctx.fillStyle = '#FFC857';
      roundedRectPath(ctx, pad, pad, width, height, radius);
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = '#B87514';
      roundedRectPath(ctx, pad, pad + edge, width, height, radius);
      ctx.fill();

      const face = ctx.createLinearGradient(0, pad, 0, pad + height);
      face.addColorStop(0, '#FFE29A');
      face.addColorStop(0.55, '#FFC857');
      face.addColorStop(1, '#F0A83A');
      ctx.fillStyle = face;
      roundedRectPath(ctx, pad, pad, width, height, radius);
      ctx.fill();
      texture.refresh();
    }
  }
  return scene.add.image(0, 0, key).setOrigin(0.5, (pad + height / 2) / h);
}

/** Dark glass pill with an accent rim, as used by the language switch, badge and secondary button. */
export function drawGlassPanel(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
  rim: number,
  rimWidth: number,
  fillAlpha = 0.55
): void {
  g.fillStyle(0x0a0a28, fillAlpha);
  g.fillRoundedRect(x, y, w, h, radius);
  if (rimWidth > 0) {
    g.lineStyle(rimWidth, rim, 1);
    g.strokeRoundedRect(x, y, w, h, radius);
  }
}

/** Teeth on the settings cog. */
export const GEAR_TEETH = 8;

/**
 * Outline of a cog on a 24 unit grid, centred on (0, 0): flat-topped teeth reaching `outer`, valleys at
 * `root`. The mockup's "gear" was a ring with detached rays, which reads as a brightness (sun) icon.
 */
export function gearOutline(u: number, outer = 10.5, root = 7.6): Array<{ x: number; y: number }> {
  const points: Array<{ x: number; y: number }> = [];
  const step = (Math.PI * 2) / GEAR_TEETH;
  // Each tooth: valley → rise → flat top → fall, as fractions of one tooth's angle.
  const profile: ReadonlyArray<readonly [number, number]> = [
    [-0.5, root], [-0.24, root], [-0.15, outer], [0.15, outer], [0.24, root],
  ];
  for (let t = 0; t < GEAR_TEETH; t++) {
    const centre = t * step - Math.PI / 2;
    for (const [f, r] of profile) {
      const a = centre + f * step;
      points.push({ x: Math.cos(a) * r * u, y: Math.sin(a) * r * u });
    }
  }
  return points;
}

/** The settings cog: toothed outline and a centre hole, white strokes, `size` design units across. */
export function drawGear(g: Phaser.GameObjects.Graphics, size: number): void {
  const u = size / 24;
  g.lineStyle(2 * u, 0xffffff, 1);
  g.strokePoints(gearOutline(u).map((p) => new Phaser.Geom.Point(p.x, p.y)), true, true);
  g.strokeCircle(0, 0, 3.4 * u);
}

/** Half-widths of the globe's two parallels at y = ±r/2: the chord of a circle at that height. */
export function globeParallelHalfWidth(r: number, y: number): number {
  return Math.sqrt(Math.max(0, r * r - y * y));
}

/**
 * The language globe as line art, centred on (0, 0), `size` design units across. Drawn instead of the 🌐
 * emoji: Phaser measures text by font metrics, so the taller emoji glyph was clipped at the top on Android,
 * and the emoji looks different on every phone.
 */
export function drawGlobe(g: Phaser.GameObjects.Graphics, size: number, color: number): void {
  const r = size / 2 - size * 0.06;
  const w = size * 0.085;
  g.lineStyle(w, color, 1);
  g.strokeCircle(0, 0, r);
  g.strokeEllipse(0, 0, r, r * 2);
  g.lineBetween(0, -r, 0, r);
  g.lineBetween(-r, 0, r, 0);
  for (const y of [-r / 2, r / 2]) {
    const hw = globeParallelHalfWidth(r, y);
    g.lineBetween(-hw, y, hw, y);
  }
}
