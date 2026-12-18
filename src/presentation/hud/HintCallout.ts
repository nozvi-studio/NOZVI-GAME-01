import Phaser from 'phaser';
import { cjkWordWrapCallback } from '../../engine/core/viewport/cjkWrap.ts';
import { designViewBounds } from '../../engine/core/viewport/designViewport.ts';
import { COLOR_NUMBERS, DEPTH_TOKENS, FEEDBACK_TOKENS, TYPO_TOKENS } from '../designTokens.ts';
import { isReducedMotion } from '../transitions/motion.ts';

export interface CalloutAnchor {
  readonly x: number;
  readonly y: number;
  readonly radius: number;
}

/** Above HUD, board, time bar and TargetBadge; below modal dialogs (`modalOverlay = 100`). */
const READY_BUBBLE_DEPTH = DEPTH_TOKENS.modalOverlay - 5;

/**
 * One-time warm speech bubble anchored below the "?" hint button the first time it activates.
 * Stays for `readyBubble.holdMs` or until any tap on screen; reduced motion fades only.
 */
export class HintCallout {
  private readonly scene: Phaser.Scene;
  private container?: Phaser.GameObjects.Container;
  private hideTimer?: Phaser.Time.TimerEvent;
  private tapDismiss?: () => void;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
  }

  showReadyBubble(text: string, anchor: CalloutAnchor): void {
    this.hide(true);

    const tokens = FEEDBACK_TOKENS.hintButton.readyBubble;
    const view = designViewBounds(this.scene);
    const maxTextW = tokens.maxWidth - tokens.padX * 2;

    const label = this.scene.add
      .text(0, 0, text, {
        fontFamily: TYPO_TOKENS.fontFamily.sans,
        fontSize: '21px',
        fontStyle: 'bold',
        color: '#1A1446',
        wordWrap: { width: maxTextW, callback: cjkWordWrapCallback(maxTextW) },
        lineSpacing: 4,
      })
      .setOrigin(0, 0);

    const w = Math.ceil(label.width + tokens.padX * 2);
    const h = Math.ceil(label.height + tokens.padY * 2);

    const desiredRight = Math.min(view.width - tokens.screenMargin, anchor.x + anchor.radius);
    const left = Math.max(tokens.screenMargin, Math.min(view.width - tokens.screenMargin - w, desiredRight - w));
    const top = anchor.y + anchor.radius + tokens.gapBelowButton;

    const tailX = Phaser.Math.Clamp(anchor.x - left, tokens.radius + tokens.tailSize, w - tokens.radius - tokens.tailSize);
    const tail = tokens.tailSize;

    const bg = this.scene.add.graphics();
    bg.fillStyle(0x000014, 0.3);
    bg.fillRoundedRect(0, 5, w, h, tokens.radius);
    bg.fillStyle(0xfff8e6, 1);
    bg.fillRoundedRect(0, 0, w, h, tokens.radius);
    bg.fillTriangle(tailX - tail, 1, tailX + tail, 1, tailX, -tail);
    bg.lineStyle(3, COLOR_NUMBERS.amberSolid, 1);
    bg.strokeRoundedRect(0, 0, w, h, tokens.radius);
    bg.lineBetween(tailX - tail, 0, tailX, -tail);
    bg.lineBetween(tailX, -tail, tailX + tail, 0);

    label.setPosition(tokens.padX, tokens.padY);

    const reduced = isReducedMotion();
    const startY = reduced ? top : top - tokens.slidePx;
    const container = this.scene.add
      .container(left, startY, [bg, label])
      .setDepth(READY_BUBBLE_DEPTH)
      .setAlpha(0);
    this.container = container;

    this.scene.tweens.add({
      targets: container,
      alpha: 1,
      y: top,
      duration: tokens.fadeInMs,
      ease: 'Sine.easeOut',
    });

    this.hideTimer = this.scene.time.delayedCall(tokens.holdMs, () => this.fadeOut(tokens.fadeOutMs));

    const onTap = () => this.hide(false);
    this.tapDismiss = onTap;
    this.scene.input.once('pointerdown', onTap);
  }

  hide(immediate = false): void {
    this.clearTimer();
    this.clearTapDismiss();
    if (!this.container) return;
    if (immediate) {
      this.destroyContainer();
      return;
    }
    this.fadeOut(FEEDBACK_TOKENS.hintButton.readyBubble.fadeOutMs);
  }

  destroy(): void {
    this.hide(true);
  }

  private fadeOut(ms: number): void {
    this.clearTimer();
    this.clearTapDismiss();
    const container = this.container;
    if (!container) return;
    this.scene.tweens.killTweensOf(container);
    this.scene.tweens.add({
      targets: container,
      alpha: 0,
      duration: ms,
      ease: 'Sine.easeIn',
      onComplete: () => {
        if (this.container === container) this.destroyContainer();
      },
    });
  }

  private clearTimer(): void {
    this.hideTimer?.remove(false);
    this.hideTimer = undefined;
  }

  private clearTapDismiss(): void {
    if (this.tapDismiss) {
      this.scene.input.off('pointerdown', this.tapDismiss);
      this.tapDismiss = undefined;
    }
  }

  private destroyContainer(): void {
    if (this.container) {
      this.scene.tweens.killTweensOf(this.container);
      this.container.destroy();
      this.container = undefined;
    }
  }
}
