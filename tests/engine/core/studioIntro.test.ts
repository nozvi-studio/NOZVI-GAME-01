import { describe, expect, it } from 'vitest';
import {
  STUDIO_INTRO_DURATION_MS,
  STUDIO_INTRO_REDUCED_MS,
  STUDIO_INTRO_ROOT_CLASS,
  STUDIO_INTRO_STILL_CLASS,
  mountStudioIntro,
  pauseStudioIntroLoops,
  studioIntroFontUrls,
  studioIntroHoldMs,
  studioIntroMarkup,
} from '../../../src/engine/core/boot/studioIntro/studioIntro.ts';

const fakeEl = (): { classes: Set<string>; innerHTML: string; classList: { add: (c: string) => void } } => {
  const classes = new Set<string>();
  return { classes, innerHTML: '', classList: { add: (c) => void classes.add(c) } };
};

describe('studioIntro', () => {
  it('holds 8 s, or 650 ms with reduced motion', () => {
    expect(studioIntroHoldMs(false)).toBe(STUDIO_INTRO_DURATION_MS);
    expect(studioIntroHoldMs(true)).toBe(STUDIO_INTRO_REDUCED_MS);
    expect(STUDIO_INTRO_DURATION_MS).toBe(8000);
    expect(STUDIO_INTRO_REDUCED_MS).toBe(650);
  });

  it('markup has the logo path, the NOZVI letters, the orbit and STUDIO', () => {
    const html = studioIntroMarkup();
    expect(html).toContain('d="M23.3 74.2 L23.3 28.9 L58.8 69.2 L80.1 51.3 L56 27.8 L56 62.5"');
    for (const letter of ['N', 'O', 'Z', 'V', 'I']) expect(html).toContain(`aria-hidden="true">${letter}</span>`);
    expect(html).toContain('nz-orbit-spin');
    expect(html).toContain('>STUDIO</p>');
  });

  it('mount tags the root and fills the stage', () => {
    const root = fakeEl();
    const stage = fakeEl();
    mountStudioIntro(root as unknown as HTMLElement, stage as unknown as HTMLElement);
    expect(root.classes.has(STUDIO_INTRO_ROOT_CLASS)).toBe(true);
    expect(stage.innerHTML).toBe(studioIntroMarkup());
  });

  it('pause adds the still class', () => {
    const root = fakeEl();
    pauseStudioIntroLoops(root as unknown as HTMLElement);
    expect(root.classes.has(STUDIO_INTRO_STILL_CLASS)).toBe(true);
    expect(STUDIO_INTRO_STILL_CLASS).toBe('intro-still');
  });

  it('font urls point at the bundled woff2 files', () => {
    const urls = studioIntroFontUrls();
    expect(urls.w200).toMatch(/outfit-200\.woff2$/);
    expect(urls.w500).toMatch(/outfit-500\.woff2$/);
  });
});
