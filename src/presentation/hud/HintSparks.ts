import Phaser from 'phaser';
import { COLOR_NUMBERS, DEPTH_TOKENS, FEEDBACK_TOKENS } from '../designTokens.ts';
import { cubicPoint, randomArc, type Pt } from './hintCharge.ts';

export const SPARK_TEXTURE = 'hint_spark';
/** Lag of the two tail ghosts behind the head, in eased path progress. */
const GHOST_LAG = [0.06, 0.12] as const;
const GHOST_ALPHA = [0.45, 0.22] as const;

type Flight = { head: Phaser.GameObjects.Image; ghosts: Phaser.GameObjects.Image[]; tween: Phaser.Tweens.Tween };

/** A small four-point star with a soft gold glow, drawn once per game. */
export function ensureSparkTexture(scene: Phaser.Scene, size: number): void {
  if (scene.textures.exists(SPARK_TEXTURE)) return;
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  const c = size / 2;
  g.fillStyle(COLOR_NUMBERS.amberSolid, 0.18);
  g.fillCircle(c, c, c * 0.9);
  g.fillStyle(COLOR_NUMBERS.amberSolid, 0.3);
  g.fillCircle(c, c, c * 0.5);
  const r = c * 0.82;
  const w = r * 0.24;
  g.fillStyle(0xffffff, 1);
  g.fillPoints(
    [
      { x: c, y: c - r }, { x: c + w, y: c - w }, { x: c + r, y: c }, { x: c + w, y: c + w },
      { x: c, y: c + r }, { x: c - w, y: c + w }, { x: c - r, y: c }, { x: c - w, y: c - w },
    ],
    true
  );
  g.generateTexture(SPARK_TEXTURE, size, size);
  g.destroy();
}

/**
 * Sparks that carry the time bar's drained time into the hint button (see hintCharge.ts). Each one flares
 * at the bar's edge, flies one upward arc to the button (slow off the bar, quicker as it is drawn in),
 * turning and shrinking, with two fading tail ghosts, and calls `onArrive` when it lands.
 */
export class HintSparks {
  private readonly scene: Phaser.Scene;
  private readonly flights = new Set<Flight>();

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    ensureSparkTexture(scene, FEEDBACK_TOKENS.hintButton.charge.sparkSize * 2);
  }

  emit(from: Pt, to: Pt, onArrive: () => void): void {
    const t = FEEDBACK_TOKENS.hintButton.charge;
    const [c1, c2] = randomArc(from, to, { lift: t.sparkLift, sway: t.sparkSway, minY: t.flightCeilingY }, Math.random);
    const duration = Phaser.Math.Between(t.sparkFlightMs[0], t.sparkFlightMs[1]);
    const depth = DEPTH_TOKENS.hudControls + 2;
    const make = (alpha: number) => this.scene.add.image(from.x, from.y, SPARK_TEXTURE).setDepth(depth).setAlpha(0).setData('a', alpha);
    const head = make(1);
    const ghosts = GHOST_ALPHA.map((a) => make(a).setTint(COLOR_NUMBERS.amberSolid));
    const spin = Phaser.Math.Between(90, 170) * (Math.random() < 0.5 ? -1 : 1);
    const state = { p: 0 };
    const place = (img: Phaser.GameObjects.Image, p: number, alphaScale: number) => {
      const q = Math.max(0, p);
      const pos = cubicPoint(from, c1, c2, to, q);
      // Flare at the bar (2.4×), settle to 1× quickly, shrink to 0.35× as it is drawn into the button.
      const scale = q < 0.15 ? 2.4 - (1.4 * q) / 0.15 : 1 - (0.65 * (q - 0.15)) / 0.85;
      const fade = p < 0 ? 0 : q < 0.08 ? q / 0.08 : q > 0.92 ? (1 - q) / 0.08 : 1;
      img.setPosition(pos.x, pos.y).setScale(scale * 0.5).setAngle(spin * q).setAlpha(fade * alphaScale);
    };
    const flight: Flight = {
      head,
      ghosts,
      tween: this.scene.tweens.add({
        targets: state,
        p: 1,
        duration,
        ease: 'Quad.easeIn',
        onUpdate: () => {
          place(head, state.p, 1);
          ghosts.forEach((g, i) => place(g, state.p - GHOST_LAG[i], g.getData('a') as number));
        },
        onComplete: () => {
          this.drop(flight);
          onArrive();
        },
      }),
    };
    this.flights.add(flight);
  }

  /** Remove every spark still in the air (unlock, reset, win, leaving the level). */
  clear(): void {
    for (const flight of [...this.flights]) {
      flight.tween.stop();
      this.drop(flight);
    }
  }

  destroy(): void {
    this.clear();
  }

  private drop(flight: Flight): void {
    this.flights.delete(flight);
    flight.head.destroy();
    for (const g of flight.ghosts) g.destroy();
  }
}
