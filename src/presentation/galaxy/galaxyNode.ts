import Phaser from 'phaser';
import { isReducedMotion } from '../transitions/motion.ts';
import { bakedImage, bakeTexture } from '../bakeTexture.ts';

/**
 * Level-node art for the galaxy map, ported from the GalaxyKit "ba trạng thái
 * nút màn" reference (docs/gdd/assets/Bộ nhận diện năm thiên hà-html). The
 * mockup is 390 px wide and the game canvas 720 px, hence the 720/390 factor.
 */
export type GalaxyNodeState = 'completed' | 'current' | 'locked';

/** Mockup (390 px) to canvas factor for map nodes; a little under 720/390 so nodes breathe. */
export const NODE_SCALE = 1.5;
const K = NODE_SCALE;
/** Half diagonal of the diamond: 26 mockup px. */
export const NODE_HALF = 26 * K;
/** Distance from the node centre to its id caption (mockup: 42 px). */
export const NODE_LABEL_Y = 42 * K;
/** Square texture side (design units) holding a node body: glow reaches NODE_HALF + 20, strokes add half their width. */
export const NODE_TEXTURE_SIZE = Math.ceil(2 * (NODE_HALF + 20 + 2 * K)) + 2;
/** Pulse ring of the current node: radius 34 mockup px plus its stroke. */
const RING_TEXTURE_SIZE = Math.ceil(2 * (34 * K + 2.5 * K)) + 2;

const GOLD = 0xffc857;
const CREAM = 0xfff6da;
const INK = 0x1a1446;
const LOCK_FILL = 0x17143f;
const LOCK_ICON = 0xb9b6e8;

export function nodeBodyKey(state: GalaxyNodeState, accent: number): string {
  return `galaxy-node:${state}:${accent.toString(16).padStart(6, '0')}`;
}

function diamond(half: number, c = 0): Phaser.Geom.Point[] {
  return [
    new Phaser.Geom.Point(c, c - half),
    new Phaser.Geom.Point(c + half, c),
    new Phaser.Geom.Point(c, c + half),
    new Phaser.Geom.Point(c - half, c),
  ];
}

/** Soft halo: stacked translucent diamonds stand in for the mockup's Gaussian blur. */
function glow(g: Phaser.GameObjects.Graphics, color: number, strength: number, c: number): void {
  for (let i = 4; i >= 1; i--) {
    g.fillStyle(color, strength * (0.2 - i * 0.035));
    g.fillPoints(diamond(NODE_HALF + i * 5, c), true);
  }
}

function drawPadlock(g: Phaser.GameObjects.Graphics, c: number): void {
  g.fillStyle(LOCK_ICON, 1);
  g.fillRoundedRect(c - 6 * K, c - 1 * K, 12 * K, 9 * K, 2 * K);
  g.lineStyle(2 * K, LOCK_ICON, 1);
  g.beginPath();
  g.moveTo(c - 3.5 * K, c - 1 * K);
  g.lineTo(c - 3.5 * K, c - 4 * K);
  g.arc(c, c - 4 * K, 3.5 * K, Math.PI, Math.PI * 2, false);
  g.lineTo(c + 3.5 * K, c - 1 * K);
  g.strokePath();
}

function drawBody(g: Phaser.GameObjects.Graphics, state: GalaxyNodeState, accent: number): void {
  const c = NODE_TEXTURE_SIZE / 2;
  if (state === 'locked') {
    g.fillStyle(LOCK_FILL, 0.85);
    g.fillPoints(diamond(NODE_HALF, c), true);
    g.lineStyle(2.5 * K, accent, 0.55);
    g.strokePoints(diamond(NODE_HALF, c), true);
    drawPadlock(g, c);
    return;
  }
  if (state === 'completed') {
    glow(g, accent, 1, c);
    g.fillStyle(GOLD, 1);
    g.fillPoints(diamond(NODE_HALF, c), true);
    g.lineStyle(3.5 * K, accent, 1);
    g.strokePoints(diamond(NODE_HALF, c), true);
    g.fillStyle(0xffffff, 0.28);
    g.fillTriangle(c, c - 22 * K, c + 18 * K, c - 4 * K, c - 18 * K, c - 4 * K);
    return;
  }
  glow(g, accent, 1.6, c);
  g.fillStyle(CREAM, 1);
  g.fillPoints(diamond(NODE_HALF, c), true);
  g.lineStyle(4 * K, 0xffffff, 1);
  g.strokePoints(diamond(NODE_HALF, c), true);
  g.fillStyle(INK, 1);
  g.fillTriangle(c - 6 * K, c - 9 * K, c + 9 * K, c, c - 6 * K, c + 9 * K);
}

function startPulse(scene: Phaser.Scene, ring: Phaser.GameObjects.Image, delay: number): void {
  const rest = ring.scaleX; // 1 / res: the image is a device-resolution texture
  ring.setScale(rest * 0.7);
  scene.tweens.add({
    targets: ring,
    scale: rest * 1.8,
    alpha: { from: 1, to: 0 },
    duration: 1800,
    delay,
    repeat: -1,
    ease: 'Sine.easeOut',
  });
}

/**
 * Builds the diamond body for one state and returns the layers to add, bottom
 * first. `completed` leaves the centre free for the player's silhouette.
 * Each look is baked once and shared by every node that has it.
 */
export function createGalaxyNodeBody(
  scene: Phaser.Scene,
  state: GalaxyNodeState,
  accent: number
): Phaser.GameObjects.GameObject[] {
  const layers: Phaser.GameObjects.GameObject[] = [];
  if (state === 'current') {
    // Two staggered pulse rings behind the body.
    for (const [color, width, delay] of [[accent, 2.5, 0], [0xffffff, 2, 900]] as const) {
      const key = `galaxy-node-ring:${color.toString(16).padStart(6, '0')}:${width}`;
      const baked = bakeTexture(scene, key, RING_TEXTURE_SIZE, RING_TEXTURE_SIZE, (g) => {
        g.lineStyle(width * K, color, 1);
        g.strokeCircle(RING_TEXTURE_SIZE / 2, RING_TEXTURE_SIZE / 2, 34 * K);
      });
      const ring = bakedImage(scene, baked, 0, 0);
      layers.push(ring);
      if (!isReducedMotion()) startPulse(scene, ring, delay);
      else ring.setAlpha(0.5).setScale(ring.scaleX * 1.1);
    }
  }
  const baked = bakeTexture(scene, nodeBodyKey(state, accent), NODE_TEXTURE_SIZE, NODE_TEXTURE_SIZE, (g) =>
    drawBody(g, state, accent)
  );
  layers.push(bakedImage(scene, baked, 0, 0));
  return layers;
}
