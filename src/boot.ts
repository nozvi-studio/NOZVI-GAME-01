import './boot.css';
import { createBootGate } from './engine/core/boot/bootGate.ts';
import {
  loadStudioIntroFonts,
  mountStudioIntro,
  pauseStudioIntroLoops,
  studioIntroHoldMs,
} from './engine/core/boot/studioIntro/studioIntro.ts';

function updateBootScale(): void {
  const scale = Math.min(window.innerWidth / 390, window.innerHeight / 844);
  document.documentElement.style.setProperty('--boot-scale', String(scale));
}

export function initBoot(): void {
  // First: put the studio intro on screen before anything else runs.
  const introEl = document.getElementById('intro');
  const stageEl = introEl?.querySelector<HTMLElement>('.intro-stage');
  if (introEl && stageEl) mountStudioIntro(introEl, stageEl);

  updateBootScale();
  window.addEventListener('resize', updateBootScale);

  void loadStudioIntroFonts();

  const errorBox = introEl?.querySelector('.intro-error') as HTMLElement | null;
  const retryBtn = introEl?.querySelector('.intro-retry-btn') as HTMLButtonElement | null;

  const params = new URLSearchParams(window.location.search);
  const sceneParam = params.get('scene');
  const skipSplashParam = params.get('skipSplash') === '1' || sceneParam === 'menu' || sceneParam === 'play' || sceneParam === 'levelSelect';
  const isDirectDev = Boolean(import.meta.env.DEV && skipSplashParam);

  const showLoading = (): void => {
    document.body.dataset.bootState = isDirectDev ? 'loading' : 'preparing';
    // Freeze the endless orbit spin on a still frame; the gate's afterPaint (two rAFs)
    // lets it paint before the long main.ts import, so the load reads as a calm image, not a stutter.
    if (introEl) pauseStudioIntroLoops(introEl);
  };

  const afterPaint = async (): Promise<void> => {
    await new Promise<void>((resolve) => {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => resolve());
      });
    });
  };

  const loadGame = async (): Promise<void> => {
    if (errorBox) errorBox.hidden = true;

    const { startGame } = await import('./main.ts');

    await startGame({
      skipLoading: isDirectDev,
      onLoadingFrame: async () => {
        if (!isDirectDev && introEl) {
          introEl.classList.add('intro-exit');
          if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            await new Promise<void>((resolve) => window.setTimeout(resolve, 250));
          }
          introEl.style.display = 'none';
          await afterPaint();
        }
        document.body.dataset.bootState = isDirectDev ? 'ready' : 'loading';
      },
    });
  };

  const showError = (error: unknown, retry: () => void): void => {
    console.error('[BOOT] Failed to load game', error);
    if (errorBox) errorBox.hidden = false;
    if (retryBtn) {
      retryBtn.onclick = () => {
        retry();
      };
    }
  };

  const gate = createBootGate({
    showLoading,
    afterPaint,
    loadGame,
    showError,
  });

  if (isDirectDev) {
    if (introEl) introEl.style.display = 'none';
    void gate.enterLoading();
    return;
  }

  document.body.dataset.bootState = 'intro';
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const holdMs = studioIntroHoldMs(reduced);

  const timer = window.setTimeout(() => {
    void gate.enterLoading();
  }, holdMs);

  introEl?.addEventListener(
    'pointerdown',
    () => {
      window.clearTimeout(timer);
      void gate.enterLoading();
    },
    { once: true }
  );
}

// Start boot immediately when script runs in browser
if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => initBoot());
  } else {
    initBoot();
  }
}
