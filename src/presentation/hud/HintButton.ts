import Phaser from 'phaser';
import { COLOR_NUMBERS, COLOR_TOKENS, DEPTH_TOKENS, FEEDBACK_TOKENS, TYPO_TOKENS } from '../designTokens.ts';
import type { LayoutMetrics } from '../board/layout.ts';
import { TEXTURE_KEYS } from '../TextureFactory.ts';
import { playUiCue } from '../audio/uiCues.ts';
import { bindPress } from '../ui/pressFeedback.ts';
import { isReducedMotion } from '../transitions/motion.ts';
import { t } from '../i18n.ts';
import type { HintButtonState } from './hintButtonState.ts';
import { circleFillPoints, cubicPoint, randomArc, type Pt } from './hintCharge.ts';
import { SPARK_TEXTURE, ensureSparkTexture } from './HintSparks.ts';
import { HintCallout } from './HintCallout.ts';

/** Top right of the header: the slot of the retired target-eye button, so nothing else sits there. */
const HINT_X = 664;
const HINT_Y_IN_HEADER = 56;
const TOUCH = 96;
/** Radius of the gold fill inside the 80 px button (its rim is drawn at 36 px). */
const FILL_R = 33;
const RIM_R = 36;
const FILL_COLOR = 0xffc857;
const FILL_TOP = 0xfff1c2;

/**
 * The hint button, in three states (see hintButtonState.ts):
 * - hidden: not on screen;
 * - idle: grey in the header, so players know a hint exists. While the first star drains it charges
 *   (see hintCharge.ts): sparks from the time bar land on it, its rim flashes and a gold fill rises
 *   inside it; a tap only answers with a soft "locked" knock and a small shake;
 * - active: full colour with a slow breath, opens the hint offer. Reached through `unlock` (the lost star
 *   flies in, the button fills, swells, throws sparks and a ripple) or at once with reduced motion.
 */
export class HintButton {
  private readonly scene: Phaser.Scene;
  private readonly container: Phaser.GameObjects.Container;
  private readonly hit: Phaser.GameObjects.Image;
  private readonly mark: Phaser.GameObjects.Text;
  private readonly halo: Phaser.GameObjects.Graphics;
  private readonly fill: Phaser.GameObjects.Graphics;
  private readonly rim: Phaser.GameObjects.Graphics;
  private readonly ripple: Phaser.GameObjects.Graphics;
  private readonly callout: HintCallout;
  private freeBadge?: Phaser.GameObjects.Container;
  private freeBadgeVisible = false;
  private readonly fx: Phaser.GameObjects.GameObject[] = [];
  private readonly fxTweens: Phaser.Tweens.Tween[] = [];
  private pulse?: Phaser.Tweens.Tween;
  private state: HintButtonState = 'hidden';
  private charge = 0;
  private readonly level = { v: 0 };
  private levelTween?: Phaser.Tweens.Tween;

  constructor(scene: Phaser.Scene, layout: LayoutMetrics, onTap: () => void, onLockedTap: () => void = () => {}) {
    this.scene = scene;
    this.callout = new HintCallout(scene);
    ensureSparkTexture(scene, FEEDBACK_TOKENS.hintButton.charge.sparkSize * 2);
    const y = layout.headerBounds.y + HINT_Y_IN_HEADER;
    this.container = scene.add.container(HINT_X, y).setDepth(DEPTH_TOKENS.hudControls).setVisible(false).setAlpha(0);
    this.halo = scene.add.graphics().setAlpha(0);
    for (const [r, a] of [[58, 0.08], [48, 0.12], [41, 0.18]] as const) {
      this.halo.fillStyle(COLOR_NUMBERS.amberSolid, a);
      this.halo.fillCircle(0, 0, r);
    }
    this.hit = scene.add.image(0, 0, TEXTURE_KEYS.btnCircle80).setSize(TOUCH, TOUCH);
    this.fill = scene.add.graphics();
    this.rim = scene.add.graphics().setAlpha(0);
    this.rim.lineStyle(3, FILL_TOP, 1);
    this.rim.strokeCircle(0, 0, RIM_R);
    this.rim.lineStyle(6, COLOR_NUMBERS.amberSolid, 0.35);
    this.rim.strokeCircle(0, 0, RIM_R + 2);
    this.ripple = scene.add.graphics().setAlpha(0);
    this.ripple.lineStyle(1.5, FILL_TOP, 1);
    this.ripple.strokeCircle(0, 0, RIM_R);
    this.mark = scene.add
      .text(0, -2, '?', {
        fontFamily: TYPO_TOKENS.fontFamily.display,
        fontSize: '44px',
        color: COLOR_TOKENS.text.primary,
        fontStyle: 'bold',
      })
      .setOrigin(0.5)
      .setShadow(0, 1, 'rgba(20,30,70,0.6)', 2);
    this.container.add([this.halo, this.ripple, this.hit, this.fill, this.rim, this.mark]);
    bindPress(scene, this.hit, {
      target: this.container,
      // The container also breathes and blooms: press from and back to its true size.
      restScale: 1,
      cue: null,
      canConfirm: () => this.state === 'active',
      onConfirm: onTap,
    });
    this.hit.on('pointerdown', () => {
      if (this.state === 'idle') {
        playUiCue(scene, 'locked');
        this.shake();
        onLockedTap();
      }
    });
  }

  isShown(): boolean {
    return this.state === 'active';
  }

  getState(): HintButtonState {
    return this.state;
  }

  /** Centre of the button, where sparks and the lost star fly to. */
  center(): Pt {
    return { x: HINT_X, y: this.container.y };
  }

  /** Design-space bounding box of the circular "?" button (used by the 1-2 tutorial spotlight). */
  bounds(): { x: number; y: number; width: number; height: number } {
    return { x: HINT_X - 40, y: this.container.y - 40, width: 80, height: 80 };
  }

  /** Show the one-time speech bubble announcing that "?" is ready. */
  showReadyBubble(): void {
    this.callout.showReadyBubble(t('hint_ready_bubble'), { x: HINT_X, y: this.container.y, radius: 40 });
  }

  /** Show or hide the small gold "Free" pill on the button corner (drawn above HUD, board, time bar; below dialogs). */
  setFreeBadge(visible: boolean): void {
    if (visible === this.freeBadgeVisible) return;
    this.freeBadgeVisible = visible;
    const ms = FEEDBACK_TOKENS.hintButton.freeBadge.fadeMs;
    if (visible) {
      const badge = this.ensureFreeBadge();
      this.scene.tweens.killTweensOf(badge);
      badge.setVisible(true);
      if (isReducedMotion()) {
        badge.setAlpha(1);
        return;
      }
      badge.setAlpha(0);
      this.scene.tweens.add({ targets: badge, alpha: 1, duration: ms, ease: 'Sine.easeOut' });
      return;
    }
    const badge = this.freeBadge;
    if (!badge) return;
    this.scene.tweens.killTweensOf(badge);
    if (isReducedMotion()) {
      badge.setVisible(false).setAlpha(0);
      return;
    }
    this.scene.tweens.add({
      targets: badge,
      alpha: 0,
      duration: ms,
      ease: 'Sine.easeIn',
      onComplete: () => {
        if (!this.freeBadgeVisible) badge.setVisible(false);
      },
    });
  }

  setState(next: HintButtonState): void {
    if (next === this.state) return;
    const prev = this.state;
    this.state = next;
    const t = FEEDBACK_TOKENS.hintButton;
    this.stopPulse();
    this.clearFx();
    this.scene.tweens.killTweensOf(this.container);
    this.container.setScale(1).setX(HINT_X);
    if (next === 'hidden') {
      this.callout.hide(true);
      this.setFreeBadge(false);
      this.hit.disableInteractive();
      if (isReducedMotion() || prev === 'hidden') {
        this.container.setVisible(false).setAlpha(0);
        return;
      }
      this.scene.tweens.add({
        targets: this.container,
        alpha: 0,
        duration: t.flyOutMs,
        ease: 'Cubic.easeIn',
        onComplete: () => this.container.setVisible(false),
      });
      return;
    }
    this.container.setVisible(true);
    this.hit.setInteractive({ useHandCursor: next === 'active' });
    if (next === 'active') {
      this.applyLit();
      this.setLevel(1, isReducedMotion() ? 0 : t.changeMs);
    } else {
      this.applyIdle();
      this.setLevel(this.charge * t.charge.fillCap, isReducedMotion() ? 0 : t.charge.fillRiseMs);
    }
    // The grey shell dims while idle; the gold fill stays vivid, so the charge reads clearly.
    this.hit.setAlpha(next === 'active' ? 1 : this.idleAlpha());
    if (isReducedMotion()) {
      this.container.setAlpha(1);
      return;
    }
    this.scene.tweens.add({
      targets: this.container,
      alpha: 1,
      duration: t.changeMs,
      ease: 'Sine.easeInOut',
      onComplete: () => {
        if (this.state === 'active') this.startPulse();
      },
    });
  }

  /**
   * Charge of the idle button, 0..1 (see `chargeLevel`): the gold fill rises to `fillCap` × charge and the
   * button brightens. `animate` eases the rise (a spark has just landed); otherwise it follows at once.
   */
  setCharge(charge: number, animate: boolean): void {
    this.charge = Math.min(1, Math.max(0, charge));
    if (this.state !== 'idle') return;
    const t = FEEDBACK_TOKENS.hintButton;
    this.setLevel(this.charge * t.charge.fillCap, animate && !isReducedMotion() ? t.charge.fillRiseMs : 0);
    this.hit.setAlpha(this.idleAlpha());
    this.mark.setAlpha(t.idleMarkAlpha + (1 - t.idleMarkAlpha) * this.charge);
  }

  /** A spark has landed (or reduced-motion grey tap): the rim flashes softly. */
  flash(allowReducedMotion = false): void {
    if (this.state !== 'idle' || (!allowReducedMotion && isReducedMotion())) return;
    const ms = FEEDBACK_TOKENS.hintButton.charge.flashMs;
    this.scene.tweens.killTweensOf(this.rim);
    this.rim.setAlpha(0);
    this.scene.tweens.add({ targets: this.rim, alpha: 0.9, duration: ms * 0.3, yoyo: true, hold: ms * 0.2, ease: 'Sine.easeOut' });
  }

  /**
   * The first star is lost: it flies from `from` (its slot on the time bar, drawn with `texture` at
   * `scale`) into the button, which then lights up. With reduced motion the button lights at once.
   */
  unlock(from: Pt, texture: string, scale = 1): void {
    if (this.state === 'active') return;
    if (isReducedMotion() || this.state === 'hidden') {
      this.setState('active');
      return;
    }
    this.state = 'active';
    this.stopPulse();
    this.clearFx();
    this.hit.setInteractive({ useHandCursor: true });
    const u = FEEDBACK_TOKENS.hintButton.unlock;
    const to = this.center();
    const [c1, c2] = randomArc(from, to, { lift: u.starLift, sway: 0.15, minY: FEEDBACK_TOKENS.hintButton.charge.flightCeilingY }, Math.random);
    const spin = (150 + Math.random() * 60) * (Math.random() < 0.5 ? -1 : 1);
    const star = this.scene.add.image(from.x, from.y, texture).setDepth(DEPTH_TOKENS.hudControls + 3).setScale(scale);
    this.fx.push(star);
    const p = { t: 0 };
    // Lift off the slot first, then the arc.
    const lift = this.scene.tweens.add({
      targets: star,
      scale: scale * 1.2,
      angle: -10,
      duration: 160,
      ease: 'Sine.easeOut',
      onComplete: () => {
        const arc = this.scene.tweens.add({
          targets: p,
          t: 1,
          duration: Phaser.Math.Between(u.starFlightMs[0], u.starFlightMs[1]),
          ease: 'Sine.easeIn',
          onUpdate: () => {
            const pos = cubicPoint(from, c1, c2, to, p.t);
            star.setPosition(pos.x, pos.y).setAngle(-10 + spin * p.t).setScale(scale * (1.2 - 0.9 * p.t)).setAlpha(1 - 0.35 * p.t * p.t);
          },
          onComplete: () => {
            star.destroy();
            if (this.state === 'active') this.bloom();
          },
        });
        this.fxTweens.push(arc);
      },
    });
    this.fxTweens.push(lift);
  }

  /** Kept for callers of the old API. */
  show(): void {
    this.setState('active');
  }

  hide(): void {
    this.setState('hidden');
  }

  destroy(): void {
    this.state = 'hidden';
    this.callout.destroy();
    if (this.freeBadge) {
      this.scene.tweens.killTweensOf(this.freeBadge);
      this.freeBadge.destroy();
      this.freeBadge = undefined;
    }
    this.freeBadgeVisible = false;
    this.stopPulse();
    this.clearFx();
    this.levelTween?.stop();
    this.scene.tweens.killTweensOf([this.container, this.rim, this.halo, this.ripple]);
    this.container.destroy();
  }

  /**
   * The lost star has landed. Everything eases, nothing snaps (owner: smooth, not rough): the fill rises
   * to the brim while the grey shell warms to full colour and the rim and halo fade up; the button swells a
   * little and settles; soft sparks drift out one after another; a thin ripple widens; then it breathes.
   */
  private bloom(): void {
    const u = FEEDBACK_TOKENS.hintButton.unlock;
    const idleTint = Phaser.Display.Color.IntegerToColor(FEEDBACK_TOKENS.hintButton.idleTint);
    const lit = Phaser.Display.Color.IntegerToColor(0xffffff);
    const fromShell = this.hit.alpha;
    const fromMark = this.mark.alpha;
    const warm = { k: 0 };
    this.setLevel(1, u.fillMs, 'Sine.easeInOut');
    this.scene.tweens.killTweensOf([this.container, this.rim, this.halo]);
    this.container.setAlpha(1).setScale(1);
    this.fxTweens.push(
      this.scene.tweens.add({
        targets: warm,
        k: 1,
        duration: u.fillMs,
        ease: 'Sine.easeInOut',
        onUpdate: () => {
          const c = Phaser.Display.Color.Interpolate.ColorWithColor(idleTint, lit, 100, warm.k * 100);
          this.hit.setTint(Phaser.Display.Color.GetColor(c.r, c.g, c.b)).setAlpha(fromShell + (1 - fromShell) * warm.k);
          this.mark.setAlpha(fromMark + (1 - fromMark) * warm.k);
        },
      })
    );
    this.scene.tweens.add({ targets: this.rim, alpha: 1, duration: u.fillMs, ease: 'Sine.easeInOut' });
    this.scene.tweens.chain({
      targets: this.container,
      tweens: [
        { scale: u.bloomScale, duration: u.bloomInMs, ease: 'Sine.easeOut' },
        { scale: 1, duration: u.bloomOutMs, ease: 'Sine.easeInOut' },
      ],
      onComplete: () => {
        if (this.state === 'active') this.startPulse();
      },
    });
    this.scene.tweens.chain({
      targets: this.halo,
      tweens: [
        { alpha: 0.85, scale: 1.25, duration: u.bloomInMs, ease: 'Sine.easeOut' },
        { alpha: 0.45, scale: 1, duration: u.haloMs, ease: 'Sine.easeInOut' },
      ],
    });
    this.ripple.setAlpha(0.55).setScale(1);
    this.scene.tweens.add({ targets: this.ripple, alpha: 0, scale: u.rippleScale, duration: u.rippleMs, ease: 'Sine.easeOut' });
    const { x, y } = this.center();
    const [near, far] = u.burstDist;
    const turn = Math.random() * Math.PI * 2;
    for (let i = 0; i < u.burstCount; i++) {
      const a = turn + (i / u.burstCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
      const d = near + (far - near) * Math.random();
      const spark = this.scene.add
        .image(x + Math.cos(a) * 20, y + Math.sin(a) * 20, SPARK_TEXTURE)
        .setDepth(DEPTH_TOKENS.hudControls + 1)
        .setScale(0.34)
        .setAlpha(0);
      this.fx.push(spark);
      const delay = i * u.burstStaggerMs;
      this.scene.tweens.add({
        targets: spark,
        x: x + Math.cos(a) * d,
        y: y + Math.sin(a) * d,
        angle: (Math.random() < 0.5 ? -1 : 1) * 90,
        scale: 0.16,
        duration: u.burstMs,
        delay,
        ease: 'Sine.easeOut',
        onComplete: () => spark.destroy(),
      });
      this.scene.tweens.chain({
        targets: spark,
        tweens: [
          { alpha: 1, duration: u.burstMs * 0.2, delay, ease: 'Sine.easeOut' },
          { alpha: 0, duration: u.burstMs * 0.8, ease: 'Sine.easeIn' },
        ],
      });
    }
  }

  private idleAlpha(): number {
    const t = FEEDBACK_TOKENS.hintButton;
    return t.idleAlpha + (t.charge.chargedAlpha - t.idleAlpha) * this.charge;
  }

  private applyIdle(): void {
    const t = FEEDBACK_TOKENS.hintButton;
    this.hit.setTint(t.idleTint);
    this.mark.setAlpha(t.idleMarkAlpha + (1 - t.idleMarkAlpha) * this.charge);
    this.rim.setAlpha(0);
    this.halo.setAlpha(0);
  }

  private applyLit(): void {
    this.hit.setTint(0xffffff).setAlpha(1);
    this.mark.setAlpha(1);
    this.scene.tweens.killTweensOf(this.rim);
    this.rim.setAlpha(1);
    this.halo.setAlpha(0.45).setScale(1);
  }

  /** Gold fill inside the button, 0..1 from the bottom, eased over `ms` (0: at once). */
  private setLevel(target: number, ms: number, ease = 'Sine.easeOut'): void {
    this.levelTween?.stop();
    if (ms <= 0) {
      this.level.v = target;
      this.drawFill();
      return;
    }
    this.levelTween = this.scene.tweens.add({
      targets: this.level,
      v: target,
      duration: ms,
      ease,
      onUpdate: () => this.drawFill(),
    });
  }

  private drawFill(): void {
    const pts = circleFillPoints(FILL_R, this.level.v);
    this.fill.clear();
    if (pts.length < 3) return;
    this.fill.fillStyle(FILL_COLOR, 0.9);
    this.fill.fillPoints(pts, true);
    if (this.level.v < 0.98) {
      // A light line along the surface of the fill.
      this.fill.lineStyle(2, FILL_TOP, 0.9);
      this.fill.lineBetween(pts[0].x, pts[0].y, pts[pts.length - 1].x, pts[pts.length - 1].y);
    }
  }

  private startPulse(): void {
    const t = FEEDBACK_TOKENS.hintButton;
    this.stopPulse();
    // Always breathe from the true size: a pulse started from a squashed or popped size would keep it.
    this.container.setScale(1);
    if (isReducedMotion()) return;
    this.pulse = this.scene.tweens.add({
      targets: this.container,
      scale: t.pulseScale,
      duration: t.pulseMs,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  private stopPulse(): void {
    this.pulse?.stop();
    this.pulse = undefined;
  }

  private clearFx(): void {
    for (const tween of this.fxTweens.splice(0)) tween.stop();
    for (const obj of this.fx.splice(0)) {
      this.scene.tweens.killTweensOf(obj);
      obj.destroy();
    }
    this.scene.tweens.killTweensOf([this.ripple, this.halo]);
    this.ripple.setAlpha(0);
  }

  private ensureFreeBadge(): Phaser.GameObjects.Container {
    if (this.freeBadge) return this.freeBadge;
    const cfg = FEEDBACK_TOKENS.hintButton.freeBadge;
    const label = this.scene.add
      .text(0, 0, t('hint_free_badge'), {
        fontFamily: TYPO_TOKENS.fontFamily.sans,
        fontSize: '16px',
        fontStyle: 'bold',
        color: '#1A1446',
      })
      .setOrigin(0.5);
    const w = Math.ceil(label.width + cfg.padX * 2);
    const h = Math.ceil(label.height + cfg.padY * 2);
    const bg = this.scene.add.graphics();
    bg.fillStyle(0x000014, 0.35);
    bg.fillRoundedRect(-w / 2, -h / 2 + 3, w, h, cfg.radius);
    bg.fillStyle(COLOR_NUMBERS.amberSolid, 1);
    bg.fillRoundedRect(-w / 2, -h / 2, w, h, cfg.radius);
    bg.lineStyle(2, FILL_TOP, 1);
    bg.strokeRoundedRect(-w / 2, -h / 2, w, h, cfg.radius);
    const clampedX = Math.min(HINT_X, 720 - 8 - w / 2);
    this.freeBadge = this.scene.add
      .container(clampedX, this.container.y + cfg.offsetY, [bg, label])
      .setDepth(DEPTH_TOKENS.modalOverlay - 6)
      .setVisible(false)
      .setAlpha(0);
    return this.freeBadge;
  }

  private shake(): void {
    if (isReducedMotion()) return;
    this.scene.tweens.add({
      targets: this.container,
      x: HINT_X + FEEDBACK_TOKENS.hintButton.shakePx,
      duration: 60,
      yoyo: true,
      repeat: 2,
      ease: 'Sine.easeInOut',
      onComplete: () => this.container.setX(HINT_X),
    });
  }
}
