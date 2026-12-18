import Phaser from 'phaser';
import type { PlayViewSnapshot } from '../../application/playController.ts';
import { COLOR_NUMBERS, DEPTH_TOKENS, FEEDBACK_TOKENS } from '../designTokens.ts';
import type { LayoutMetrics } from '../board/layout.ts';
import { isReducedMotion } from '../transitions/motion.ts';
import { starTexture } from '../sky/starTexture.ts';
import { TIME_BAR, timeBarModel } from './timeBarModel.ts';

const ICE = 0x5ad1e0;
/**
 * White gloss over the top of the fill (mockup: white .45 fading out at 60 % of the height),
 * as stacked strips from the top edge: [height as a fraction of the fill, alpha].
 */
const GLOSS_BANDS: ReadonlyArray<readonly [number, number]> = [
  [0.6, 0.12],
  [0.4, 0.14],
  [0.2, 0.16],
];

/** Identifies what the fill graphics would draw: whole-pixel fill width and colour. Equal keys mean no redraw. */
export function fillDrawKey(fillWidthPx: number, color: number): string {
  return `${Math.round(fillWidthPx)}:${color}`;
}

/** Draining time bar with three stars on top (mockup PlayTimer). Shown only for campaign levels. */
export class TimeBar {
  private readonly scene: Phaser.Scene;
  private readonly root: Phaser.GameObjects.Container;
  private readonly fill: Phaser.GameObjects.Graphics;
  private readonly slots: Phaser.GameObjects.Image[] = [];
  private readonly lit: Phaser.GameObjects.Container[] = [];
  private readonly fallen = [false, false, false];
  private readonly left: number;
  private readonly litTexture: string;
  private lastFill = 1;
  private lastFillKey = '';

  constructor(scene: Phaser.Scene, layout: LayoutMetrics) {
    this.scene = scene;
    const { width, height } = TIME_BAR;
    this.left = -width / 2;
    // Centre of the bar; PlayScene moves the subtitle above it to TIME_BAR.subtitleY.
    this.root = scene.add.container(360, layout.headerBounds.y + TIME_BAR.centerY).setDepth(DEPTH_TOKENS.hudControls);

    const track = scene.add.graphics();
    // Soft ice glow around the track (mockup box-shadow 0 0 12px #5AD1E066).
    for (const [grow, alpha] of [[10, 0.08], [6, 0.14]] as const) {
      track.lineStyle(grow, ICE, alpha);
      track.strokeRoundedRect(this.left, -height / 2, width, height, height / 2);
    }
    track.fillStyle(0x05051e, 0.65);
    track.fillRoundedRect(this.left, -height / 2, width, height, height / 2);
    track.lineStyle(3, ICE, 1);
    track.strokeRoundedRect(this.left, -height / 2, width, height, height / 2);
    this.fill = scene.add.graphics();
    this.root.add([track, this.fill]);

    const outer = TIME_BAR.starSize * 0.42;
    this.litTexture = starTexture(scene, 'lit', outer);
    for (let i = 0; i < 3; i++) {
      const x = this.left + width * TIME_BAR.starFractions[i];
      const slot = scene.add.image(x, 0, starTexture(scene, 'slot', outer));
      const lit = scene.add.container(x, 0, [scene.add.image(0, 0, this.litTexture)]);
      this.slots.push(slot);
      this.lit.push(lit);
      this.root.add([slot, lit]);
    }
  }

  /** Design-space bounds of the bar and its stars (for the tutorial spotlight); null when it is hidden. */
  bounds(): { x: number; y: number; width: number; height: number } | null {
    if (!this.root.visible) return null;
    const height = Math.max(TIME_BAR.height, TIME_BAR.starSize);
    return { x: this.root.x - TIME_BAR.width / 2, y: this.root.y - height / 2, width: TIME_BAR.width, height };
  }

  update(timer: PlayViewSnapshot['timer']): void {
    this.root.setVisible(timer !== null);
    if (!timer) return;
    const model = timeBarModel(timer.elapsedMs, timer.budgetMs);
    this.lastFill = model.fill;
    const { width, height } = TIME_BAR;
    const inner = height - 6;
    const fillW = model.fill > 0 ? Math.max(inner, (width - 6) * model.fill) : 0;
    // Phaser Graphics re-triangulate on every redraw: only redraw when the drawn fill would change.
    const key = fillDrawKey(fillW, model.color);
    if (key !== this.lastFillKey) {
      this.lastFillKey = key;
      this.fill.clear();
      if (model.fill > 0) {
        this.fill.fillStyle(model.color, 1);
        this.fill.fillRoundedRect(this.left + 3, -inner / 2, fillW, inner, inner / 2);
        // Strips are inset from the rounded ends so they never poke outside the pill.
        const inset = inner * 0.3;
        if (fillW > inset * 2) {
          for (const [frac, alpha] of GLOSS_BANDS) {
            const h = inner * frac;
            this.fill.fillStyle(0xffffff, alpha);
            this.fill.fillRoundedRect(this.left + 3 + inset, -inner / 2 + 1, fillW - inset * 2, h, Math.min(h / 2, inset));
          }
        }
      }
    }
    model.starsLeft.forEach((alive, i) => {
      if (!alive && !this.fallen[i]) this.dropStar(i);
      if (alive && this.fallen[i]) this.restoreStar(i);
    });
  }

  private dropStar(i: number): void {
    this.fallen[i] = true;
    const star = this.lit[i];
    this.scene.tweens.killTweensOf(star);
    if (isReducedMotion()) {
      star.setVisible(false);
      return;
    }
    const { dropPx, turn, scale, pop } = TIME_BAR.fall;
    this.scene.tweens.add({
      targets: star,
      scale: pop,
      duration: 90,
      ease: 'Cubic.easeOut',
      onComplete: () =>
        this.scene.tweens.add({
          targets: star,
          y: dropPx,
          angle: turn,
          scale,
          alpha: 0,
          duration: 380,
          ease: 'Cubic.easeIn',
        }),
    });
  }

  /** Where the drained time leaves the bar: the top of the fill's right end (hint sparks start here). */
  edgePoint(): { x: number; y: number } {
    const inner = TIME_BAR.height - 6;
    const fillW = Math.max(inner, (TIME_BAR.width - 6) * this.lastFill);
    return { x: this.root.x + this.left + 3 + fillW, y: this.root.y - inner / 2 };
  }

  /** World-space centre of lit star `i` (0 = left, 2 = right), or null if not currently shown on the bar. */
  starPoint(i: number): { x: number; y: number } | null {
    const star = this.lit[i];
    if (!star || !this.root.visible || !star.visible || this.fallen[i]) return null;
    return { x: this.root.x + star.x, y: this.root.y };
  }

  /** Brief gold glow (and subtle pop unless reduced motion) on star `i` to show the star→hint link. */
  flashStar(i: number): void {
    const pos = this.starPoint(i);
    const star = this.lit[i];
    if (!pos || !star) return;
    const t = FEEDBACK_TOKENS.hintButton.lockedDemo;
    const glow = this.scene.add
      .graphics()
      .setDepth(DEPTH_TOKENS.hudControls + 2)
      .setPosition(pos.x, pos.y)
      .setAlpha(0);
    glow.fillStyle(COLOR_NUMBERS.amberSolid, 0.35);
    glow.fillCircle(0, 0, t.starGlowRadius);
    glow.fillStyle(0xffffff, 0.7);
    glow.fillCircle(0, 0, t.starGlowRadius * 0.52);
    this.scene.tweens.add({
      targets: glow,
      alpha: 1,
      duration: t.starFlashMs * 0.35,
      yoyo: true,
      ease: 'Sine.easeOut',
      onComplete: () => glow.destroy(),
    });
    if (!isReducedMotion()) {
      this.scene.tweens.killTweensOf(star);
      star.setScale(1);
      this.scene.tweens.add({
        targets: star,
        scale: t.starFlashScale,
        duration: t.starFlashMs * 0.35,
        yoyo: true,
        ease: 'Sine.easeOut',
        onComplete: () => {
          if (!this.fallen[i]) star.setScale(1);
        },
      });
    }
  }

  /**
   * The hint button takes star `i` (the first one lost) and flies it in itself: the star leaves its slot
   * without the usual fall. Returns where it was and how it is drawn, or null if it is not on the bar.
   */
  handOffStar(i: number): { x: number; y: number; texture: string; scale: number } | null {
    const star = this.lit[i];
    if (!star || !this.root.visible || !star.visible) return null;
    this.fallen[i] = true;
    this.scene.tweens.killTweensOf(star);
    star.setVisible(false).setScale(1).setAngle(0).setAlpha(1).setY(0);
    return { x: this.root.x + star.x, y: this.root.y, texture: this.litTexture, scale: 1 };
  }

  /** Level reset: bring the stars back. */
  private restoreStar(i: number): void {
    this.fallen[i] = false;
    const star = this.lit[i];
    this.scene.tweens.killTweensOf(star);
    star.setVisible(true).setScale(1).setAngle(0).setAlpha(1).setY(0);
  }

  destroy(): void {
    this.root.destroy();
  }
}
