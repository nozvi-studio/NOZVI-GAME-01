import { EventEmitter } from 'node:events';
import type Phaser from 'phaser';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ANIM_TOKENS } from '../src/presentation/designTokens.ts';
import { setMotionScale } from '../src/presentation/transitions/motion.ts';
import { bindPress } from '../src/presentation/ui/pressFeedback.ts';
import { playUiCue } from '../src/presentation/audio/uiCues.ts';

vi.mock('../src/presentation/audio/uiCues.ts', () => ({ playUiCue: vi.fn() }));

function makeRig() {
  const tweens: Array<Record<string, unknown>> = [];
  const scene = {
    tweens: {
      add: vi.fn((config: Record<string, unknown>) => {
        tweens.push(config);
        return { stop: vi.fn() };
      }),
    },
  } as unknown as Phaser.Scene;

  const zone = Object.assign(new EventEmitter(), { destroyed: false, active: true }) as unknown as Phaser.GameObjects.GameObject &
    EventEmitter & { destroyed: boolean; active: boolean };

  const target = {
    scaleX: 1,
    scaleY: 1,
    y: 100,
    alpha: 1,
    active: true,
    destroyed: false,
    setScale(x: number, y = x) {
      this.scaleX = x;
      this.scaleY = y;
      return this;
    },
    setY(y: number) {
      this.y = y;
      return this;
    },
    setAlpha(a: number) {
      this.alpha = a;
      return this;
    },
  };

  return { scene, zone, target, tweens };
}

afterEach(() => {
  vi.clearAllMocks();
  setMotionScale(1);
});

describe('bindPress', () => {
  it('rapid presses never ratchet the size: a press during the release pop keeps the first rest size', () => {
    const { scene, zone, target, tweens } = makeRig();
    bindPress(scene, zone, { target, onConfirm: vi.fn(), cue: null });
    for (let i = 0; i < 10; i++) {
      zone.emit('pointerdown');
      zone.emit('pointerup');
      // The release pop is under way: the target is bigger than rest when the next press lands.
      target.setScale(1.04);
    }
    zone.emit('pointerdown');
    expect(target.scaleX).toBeCloseTo(ANIM_TOKENS.scale.buttonTapped, 6);
    zone.emit('pointerup');
    const pop = tweens[tweens.length - 1];
    expect(pop.scaleX).toBeCloseTo(ANIM_TOKENS.scale.buttonPop, 6);
  });

  it('restScale pins the rest size for targets that other tweens also scale (e.g. a breathing button)', () => {
    const { scene, zone, target, tweens } = makeRig();
    bindPress(scene, zone, { target, onConfirm: vi.fn(), cue: null, restScale: 1 });
    target.setScale(1.05); // caught mid-breath
    zone.emit('pointerdown');
    expect(target.scaleX).toBeCloseTo(ANIM_TOKENS.scale.buttonTapped, 6);
    zone.emit('pointerup');
    expect(tweens[tweens.length - 1].scaleX).toBeCloseTo(ANIM_TOKENS.scale.buttonPop, 6);
  });

  it('compresses target and plays tap cue immediately on pointerdown', () => {
    const { scene, zone, target } = makeRig();
    const onConfirm = vi.fn();
    bindPress(scene, zone, { target, onConfirm, dy: 4 });

    zone.emit('pointerdown');

    expect(target.scaleX).toBe(ANIM_TOKENS.scale.buttonTapped);
    expect(target.scaleY).toBe(ANIM_TOKENS.scale.buttonTapped);
    expect(target.y).toBe(104);
    expect(playUiCue).toHaveBeenCalledTimes(1);
    expect(playUiCue).toHaveBeenCalledWith(scene, 'tap');
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('cancels on pointerout and pointerupoutside without calling onConfirm', () => {
    for (const cancelEvent of ['pointerout', 'pointerupoutside'] as const) {
      const { scene, zone, target } = makeRig();
      const onConfirm = vi.fn();
      bindPress(scene, zone, { target, onConfirm, dy: 3 });

      zone.emit('pointerdown');
      expect(target.scaleX).toBe(ANIM_TOKENS.scale.buttonTapped);
      expect(target.y).toBe(103);

      zone.emit(cancelEvent);
      expect(target.scaleX).toBe(1);
      expect(target.scaleY).toBe(1);
      expect(target.y).toBe(100);

      // Releasing after drag-off must not trigger action
      zone.emit('pointerup');
      expect(onConfirm).not.toHaveBeenCalled();
    }
  });

  it('calls onConfirm immediately on pointerup (once) and schedules restore tween', () => {
    const { scene, zone, target, tweens } = makeRig();
    let tweenCountAtConfirm = -1;
    const onConfirm = vi.fn(() => {
      tweenCountAtConfirm = tweens.length;
    });
    bindPress(scene, zone, { target, onConfirm, dy: 2 });

    // pointerup without prior pointerdown does nothing
    zone.emit('pointerup');
    expect(onConfirm).not.toHaveBeenCalled();

    zone.emit('pointerdown');
    zone.emit('pointerup');

    expect(onConfirm).toHaveBeenCalledTimes(1);
    // onConfirm fired immediately, never waiting for a tween
    expect(tweenCountAtConfirm).toBe(0);
    expect(tweens).toHaveLength(1);
    // Release pops just past rest size, then settles back to rest.
    expect(tweens[0]).toMatchObject({
      targets: target,
      scaleX: ANIM_TOKENS.scale.buttonPop,
      scaleY: ANIM_TOKENS.scale.buttonPop,
      y: 100,
      duration: ANIM_TOKENS.duration.buttonPopMs,
    });

    // A second stray pointerup without pointerdown does not double-confirm
    zone.emit('pointerup');
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('stays silent when cue is null', () => {
    const { scene, zone, target } = makeRig();
    const onConfirm = vi.fn();
    bindPress(scene, zone, { target, onConfirm, cue: null });

    zone.emit('pointerdown');
    zone.emit('pointerup');

    expect(playUiCue).not.toHaveBeenCalled();
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('restores instantaneously under reduced motion without creating a tween', () => {
    setMotionScale(0);
    const { scene, zone, target, tweens } = makeRig();
    const onConfirm = vi.fn();
    bindPress(scene, zone, { target, onConfirm, dy: 3 });

    zone.emit('pointerdown');
    expect(target.scaleX).toBe(ANIM_TOKENS.scale.buttonTapped);

    zone.emit('pointerup');
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(tweens).toHaveLength(0);
    expect(target.scaleX).toBe(1);
    expect(target.scaleY).toBe(1);
    expect(target.y).toBe(100);
  });

  it('guards against double confirm when target is destroyed during confirm', () => {
    const { scene, zone, target, tweens } = makeRig();
    const onConfirm = vi.fn(() => {
      target.destroyed = true;
      zone.destroyed = true;
    });
    bindPress(scene, zone, { target, onConfirm });

    zone.emit('pointerdown');
    zone.emit('pointerup');
    expect(onConfirm).toHaveBeenCalledTimes(1);
    // No restore tween created for a destroyed target
    expect(tweens).toHaveLength(0);

    // Further events after destruction are ignored
    zone.emit('pointerdown');
    zone.emit('pointerup');
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });
});
