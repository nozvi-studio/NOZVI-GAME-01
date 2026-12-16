import Phaser from 'phaser';
import { COLOR_TOKENS, DEPTH_TOKENS, FEEDBACK_TOKENS, TYPO_TOKENS } from '../designTokens.ts';
import type { LayoutMetrics } from '../board/layout.ts';
import { TEXTURE_KEYS } from '../TextureFactory.ts';
import { playUiCue } from '../audio/uiCues.ts';
import { isReducedMotion } from '../transitions/motion.ts';
import type { HintButtonState } from './hintButtonState.ts';

/** Top right of the header: the slot of the retired target-eye button, so nothing else sits there. */
const HINT_X = 664;
const HINT_Y_IN_HEADER = 56;
const TOUCH = 96;

/**
 * The hint button, in three states (see hintButtonState.ts):
 * - hidden: not on screen;
 * - idle: grey and quiet in the header, so players know a hint exists; a tap only answers with a soft
 *   "locked" knock and a small shake;
 * - active: full colour with a slow breath, opens the hint offer.
 */
export class HintButton {
  private readonly scene: Phaser.Scene;
  private readonly container: Phaser.GameObjects.Container;
  private readonly hit: Phaser.GameObjects.Image;
  private readonly mark: Phaser.GameObjects.Text;
  private pulse?: Phaser.Tweens.Tween;
  private state: HintButtonState = 'hidden';

  constructor(scene: Phaser.Scene, layout: LayoutMetrics, onTap: () => void, onLockedTap: () => void = () => {}) {
    this.scene = scene;
    const y = layout.headerBounds.y + HINT_Y_IN_HEADER;
    this.container = scene.add.container(HINT_X, y).setDepth(DEPTH_TOKENS.hudControls).setVisible(false).setAlpha(0);
    this.hit = scene.add.image(0, 0, TEXTURE_KEYS.btnCircle80).setSize(TOUCH, TOUCH);
    this.mark = scene.add
      .text(0, -2, '?', {
        fontFamily: TYPO_TOKENS.fontFamily.display,
        fontSize: '44px',
        color: COLOR_TOKENS.text.primary,
        fontStyle: 'bold',
      })
      .setOrigin(0.5);
    this.container.add([this.hit, this.mark]);
    this.hit.on('pointerdown', () => {
      if (this.state === 'active') {
        playUiCue(scene, 'tap');
        onTap();
      } else if (this.state === 'idle') {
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

  setState(next: HintButtonState): void {
    if (next === this.state) return;
    const prev = this.state;
    this.state = next;
    const t = FEEDBACK_TOKENS.hintButton;
    this.stopPulse();
    this.scene.tweens.killTweensOf(this.container);
    this.container.setScale(1).setX(HINT_X);
    if (next === 'hidden') {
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
    this.hit.setTint(next === 'active' ? 0xffffff : t.idleTint);
    this.mark.setAlpha(next === 'active' ? 1 : t.idleMarkAlpha);
    const alpha = next === 'active' ? 1 : t.idleAlpha;
    if (isReducedMotion()) {
      this.container.setAlpha(alpha);
      return;
    }
    this.scene.tweens.add({
      targets: this.container,
      alpha,
      duration: t.changeMs,
      ease: 'Sine.easeInOut',
      onComplete: () => {
        if (this.state !== 'active') return;
        this.pulse = this.scene.tweens.add({
          targets: this.container,
          scale: t.pulseScale,
          duration: t.pulseMs,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
      },
    });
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
    this.stopPulse();
    this.scene.tweens.killTweensOf(this.container);
    this.container.destroy();
  }

  private stopPulse(): void {
    this.pulse?.stop();
    this.pulse = undefined;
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
