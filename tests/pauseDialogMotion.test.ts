import { afterEach, describe, expect, it, vi } from 'vitest';
import { FEEDBACK_TOKENS } from '../src/presentation/designTokens.ts';
import { PauseDialog } from '../src/presentation/dialogs/PauseDialog.ts';
import { LanguageSelectDialog } from '../src/presentation/dialogs/LanguageSelectDialog.ts';
import { setMotionScale } from '../src/presentation/transitions/motion.ts';
import { setLocale } from '../src/presentation/i18n.ts';
import { fakeScene, type Item } from './helpers/fakeScene.ts';

vi.mock('phaser', () => ({ default: {} }));
vi.mock('../src/presentation/audio/uiCues.ts', () => ({ playUiCue: vi.fn() }));

type TweenRecord = {
  targets: Item;
  scaleX?: number;
  scaleY?: number;
  alpha?: number;
  duration?: number;
  ease?: string;
  onComplete?: () => void;
};

function makeTrackedScene(autoComplete = false) {
  const ui = fakeScene({});
  const tweens: TweenRecord[] = [];
  (ui.scene as unknown as { tweens: { add: (cfg: TweenRecord) => void } }).tweens = {
    add: (cfg: TweenRecord) => {
      tweens.push(cfg);
      if (autoComplete) cfg.onComplete?.();
    },
  };
  return { ...ui, tweens };
}

afterEach(() => {
  setMotionScale(1);
  setLocale('en-US');
  vi.clearAllMocks();
});

describe('PauseDialog open & close motion', () => {
  it.each([
    { label: 'without audio rows', withAudio: false },
    { label: 'with audio rows', withAudio: true },
  ])('runs open animation exactly once ($label) and never scales the backdrop', ({ withAudio }) => {
    const ui = makeTrackedScene();
    const dialog = new PauseDialog(ui.scene, {
      onResume: vi.fn(),
      onRestart: vi.fn(),
      onLevelSelect: vi.fn(),
      ...(withAudio
        ? {
            audio: {
              isMusicOn: () => true,
              isSfxOn: () => true,
              setMusic: vi.fn(),
              setSfx: vi.fn(),
            },
          }
        : {}),
    });

    dialog.open();

    const backdrop = ui.items.find((i) => i.kind === 'rectangle')!;
    const card = ui.root().children.find((i) => i.kind === 'container')!;
    expect(backdrop).toBeDefined();
    expect(card).toBeDefined();
    // Backdrop must be a sibling of the scaled card, NOT inside it
    expect(ui.root().children).toContain(backdrop);
    expect(card.children).not.toContain(backdrop);

    const cardOpenTweens = ui.tweens.filter((t) => t.targets === card);
    const backdropOpenTweens = ui.tweens.filter((t) => t.targets === backdrop);
    expect(cardOpenTweens).toHaveLength(1);
    expect(backdropOpenTweens).toHaveLength(1);

    // Card scales & fades; backdrop fades alpha only (no scale)
    expect(cardOpenTweens[0]).toMatchObject({ scaleX: 1, scaleY: 1, alpha: 1, duration: 180 });
    expect(backdropOpenTweens[0].scaleX).toBeUndefined();
    expect(backdropOpenTweens[0].scaleY).toBeUndefined();
    expect(backdropOpenTweens[0]).toMatchObject({ alpha: 1, duration: 180 });
  });

  it('uses alpha-only fade <= reducedFadeMaxMs under reduced motion', () => {
    setMotionScale(0);
    const ui = makeTrackedScene();
    const dialog = new PauseDialog(ui.scene, {
      onResume: vi.fn(),
      onRestart: vi.fn(),
      onLevelSelect: vi.fn(),
    });

    dialog.open();

    const card = ui.root().children.find((i) => i.kind === 'container')!;
    const cardOpen = ui.tweens.find((t) => t.targets === card)!;
    expect(cardOpen.scaleX).toBeUndefined();
    expect(cardOpen.scaleY).toBeUndefined();
    expect(cardOpen.alpha).toBe(1);
    expect(cardOpen.duration).toBeLessThanOrEqual(FEEDBACK_TOKENS.reducedFadeMaxMs);
  });

  it('disables interactivity on all children immediately at the start of close()', () => {
    const ui = makeTrackedScene(false);
    const dialog = new PauseDialog(ui.scene, {
      onResume: vi.fn(),
      onRestart: vi.fn(),
      onLevelSelect: vi.fn(),
      audio: {
        isMusicOn: () => true,
        isSfxOn: () => true,
        setMusic: vi.fn(),
        setSfx: vi.fn(),
      },
    });

    dialog.open();
    expect(ui.items.some((i) => i.interactive)).toBe(true);

    dialog.close();
    // Before close tween finishes, every interactive child must already be disabled
    expect(ui.items.filter((i) => i.interactive)).toHaveLength(0);
  });
});

describe('LanguageSelectDialog P0 fixes', () => {
  it('does not close on empty panel tap, has >=84x84 close target and >=82px tall rows inside 720px', () => {
    const ui = makeTrackedScene(true);
    const dialog = new LanguageSelectDialog(ui.scene);
    dialog.open();

    // Tapping empty space inside the panel (e.g. near the title) keeps the dialog open
    ui.tap(-180, -260);
    expect(dialog.isOpen()).toBe(true);
    expect(ui.root().destroyed).toBe(false);

    // All 10 locale rows exist, are >= 82px tall, and stay inside the 720px design width
    const rowContainers = ui.root().children.filter((c) => c.kind === 'container' && c.children.some((x) => x.kind === 'zone'));
    expect(rowContainers).toHaveLength(10);
    for (const rc of rowContainers) {
      const zone = rc.children.find((x) => x.kind === 'zone')!;
      expect(zone.height).toBeGreaterThanOrEqual(82);
      expect(Math.abs(rc.x) + zone.width / 2).toBeLessThanOrEqual(360);
    }

    // Close hit zone is >= 84x84
    const closeZone = ui.root().children.find((i) => i.kind === 'zone' && i.width === 84 && i.height === 84)!;
    expect(closeZone).toBeDefined();
    ui.tap(closeZone.x, closeZone.y);
    expect(dialog.isOpen()).toBe(false);
  });
});
