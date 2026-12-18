import type Phaser from 'phaser';
import { ANIM_TOKENS } from '../designTokens.ts';
import { playUiCue, type UiCue } from '../audio/uiCues.ts';
import { isReducedMotion } from '../transitions/motion.ts';

export type PressTarget = {
  scaleX?: number;
  scaleY?: number;
  y?: number;
  alpha?: number;
  active?: boolean;
  destroyed?: boolean;
  scene?: unknown;
  setScale?: (x: number, y?: number) => unknown;
  setY?: (y: number) => unknown;
  setAlpha?: (alpha: number) => unknown;
};

export type BindPressOptions = {
  /** Visual GameObject (or list of objects) that compresses on press and restores on release/cancel. */
  target: PressTarget | readonly PressTarget[];
  /** Action invoked immediately on a valid pointerup (never delayed by a restore tween). */
  onConfirm: () => void;
  /** UI audio cue played on pointerdown. Defaults to `'tap'`; pass `null` for silent press. */
  cue?: UiCue | null;
  /** Optional vertical press offset in design px (e.g. 3-4 px for 3D bevel buttons). */
  dy?: number;
  /** Optional pressed alpha multiplier (e.g. 0.78 for flat rows). */
  pressedAlpha?: number;
  /** Optional scale multiplier on press. Defaults to `ANIM_TOKENS.scale.buttonTapped`. */
  pressedScale?: number;
  /** Optional predicate checked on pointerup before firing `onConfirm` (e.g. drag-threshold guard). */
  canConfirm?: () => boolean;
  /** When true, calls `event.stopPropagation()` on pointerdown and pointerup. */
  stopPropagation?: boolean;
  /**
   * Fixed rest scale for targets that other tweens also scale (a breathing or blooming button): the press
   * squashes from and returns to this size instead of whatever size the target had when the finger landed.
   */
  restScale?: number;
};

type RestState = {
  scaleX: number;
  scaleY: number;
  y: number;
  alpha: number;
};

function isDestroyed(obj: unknown): boolean {
  if (!obj || typeof obj !== 'object') return true;
  const o = obj as { destroyed?: boolean; active?: boolean; scene?: unknown };
  if (o.destroyed === true) return true;
  if (o.active === false) return true;
  if ('scene' in o && o.scene === undefined) return true;
  return false;
}

function applyScale(target: PressTarget, sx: number, sy: number): void {
  if (typeof target.setScale === 'function') target.setScale(sx, sy);
  else {
    target.scaleX = sx;
    target.scaleY = sy;
  }
}

function applyY(target: PressTarget, y: number): void {
  if (typeof target.setY === 'function') target.setY(y);
  else target.y = y;
}

function applyAlpha(target: PressTarget, alpha: number): void {
  if (typeof target.setAlpha === 'function') target.setAlpha(alpha);
  else target.alpha = alpha;
}

/**
 * Unified press/release/cancel feedback for non-gameplay buttons, rows and nodes.
 * - pointerdown: compresses immediately and plays the audio cue on down.
 * - pointerout / pointerupoutside: restores and cancels without confirming.
 * - pointerup (only if pressed): fires `onConfirm` immediately and restores via `ANIM_TOKENS.duration.buttonTapMs`
 *   (or instantaneously under reduced motion).
 */
export function bindPress(
  scene: Phaser.Scene,
  zone: Phaser.GameObjects.GameObject,
  opts: BindPressOptions
): void {
  const targets: readonly PressTarget[] = Array.isArray(opts.target) ? opts.target : [opts.target];
  const pressScale = opts.pressedScale ?? ANIM_TOKENS.scale.buttonTapped;
  const cue = opts.cue === undefined ? 'tap' : opts.cue;
  const dy = opts.dy;
  const pressedAlpha = opts.pressedAlpha;

  let pressed = false;
  let confirming = false;
  /** True while the release pop/settle runs: the target is not at rest, so its size must not be read as rest. */
  let restoring = false;
  let rest: RestState[] = [];
  let restoreTweens: Phaser.Tweens.Tween[] = [];

  const stopRestoreTweens = (): void => {
    for (const tw of restoreTweens) tw?.stop?.();
    restoreTweens = [];
  };

  const captureRest = (): RestState[] =>
    targets.map((t) => ({
      scaleX: opts.restScale ?? t.scaleX ?? 1,
      scaleY: opts.restScale ?? t.scaleY ?? 1,
      y: t.y ?? 0,
      alpha: t.alpha ?? 1,
    }));

  const restoreImmediate = (): void => {
    stopRestoreTweens();
    restoring = false;
    for (let i = 0; i < targets.length; i++) {
      const t = targets[i];
      const r = rest[i];
      if (!r || isDestroyed(t)) continue;
      applyScale(t, r.scaleX, r.scaleY);
      if (dy !== undefined) applyY(t, r.y);
      if (pressedAlpha !== undefined) applyAlpha(t, r.alpha);
    }
  };

  const restoreAnimated = (): void => {
    if (isReducedMotion() || !scene.tweens?.add) {
      restoreImmediate();
      return;
    }
    stopRestoreTweens();
    restoring = true;
    for (let i = 0; i < targets.length; i++) {
      const t = targets[i];
      const r = rest[i];
      if (!r || isDestroyed(t)) continue;
      // Release: pop just past rest size, then settle back. The pop is what the eye catches after the thumb lifts.
      const pop = ANIM_TOKENS.scale.buttonPop;
      const props: Record<string, unknown> = {
        targets: t,
        scaleX: r.scaleX * pop,
        scaleY: r.scaleY * pop,
        duration: ANIM_TOKENS.duration.buttonPopMs,
        ease: 'Quad.easeOut',
        onComplete: () => {
          if (isDestroyed(t)) return;
          const settle = scene.tweens.add({
            targets: t,
            scaleX: r.scaleX,
            scaleY: r.scaleY,
            duration: ANIM_TOKENS.duration.buttonSettleMs,
            ease: 'Sine.easeOut',
            onComplete: () => {
              restoring = false;
            },
          });
          if (settle) restoreTweens.push(settle);
        },
      };
      if (dy !== undefined) props.y = r.y;
      if (pressedAlpha !== undefined) props.alpha = r.alpha;
      const tw = scene.tweens.add(props as Phaser.Types.Tweens.TweenBuilderConfig);
      if (tw) restoreTweens.push(tw);
    }
  };

  zone.on(
    'pointerdown',
    (_pointer?: Phaser.Input.Pointer, _x?: number, _y?: number, event?: Phaser.Types.Input.EventData) => {
      if (opts.stopPropagation) event?.stopPropagation?.();
      if (confirming || isDestroyed(zone) || targets.some(isDestroyed)) return;
      if (!pressed) {
        // A press that lands during the release pop keeps the rest size read before it: reading the popped size
        // here made rapid taps ratchet the control bigger and bigger (owner, 2026-12-18).
        if (!restoring || rest.length === 0) rest = captureRest();
        stopRestoreTweens();
      }
      pressed = true;
      for (let i = 0; i < targets.length; i++) {
        const t = targets[i];
        const r = rest[i];
        if (!r || isDestroyed(t)) continue;
        applyScale(t, r.scaleX * pressScale, r.scaleY * pressScale);
        if (dy !== undefined) applyY(t, r.y + dy);
        if (pressedAlpha !== undefined) applyAlpha(t, r.alpha * pressedAlpha);
      }
      if (cue !== null) playUiCue(scene, cue);
    }
  );

  const cancel = (): void => {
    if (!pressed) return;
    pressed = false;
    restoreImmediate();
  };

  zone.on('pointerout', cancel);
  zone.on('pointerupoutside', cancel);

  zone.on(
    'pointerup',
    (_pointer?: Phaser.Input.Pointer, _x?: number, _y?: number, event?: Phaser.Types.Input.EventData) => {
      if (opts.stopPropagation) event?.stopPropagation?.();
      if (!pressed) return;
      pressed = false;
      if (confirming || isDestroyed(zone) || targets.some(isDestroyed)) {
        restoreImmediate();
        return;
      }
      if (opts.canConfirm && !opts.canConfirm()) {
        restoreAnimated();
        return;
      }
      confirming = true;
      try {
        opts.onConfirm();
      } finally {
        confirming = false;
      }
      restoreAnimated();
    }
  );
}
