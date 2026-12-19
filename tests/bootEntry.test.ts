import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  STUDIO_INTRO_DURATION_MS,
  STUDIO_INTRO_REDUCED_MS,
  studioIntroMarkup,
} from '../src/engine/core/boot/studioIntro/studioIntro';
import { resolveFontUrl } from '../src/engine/core/boot/fontUrl';

describe('bootEntry', () => {
  const indexHtmlPath = resolve(__dirname, '../index.html');
  const introCssPath = resolve(__dirname, '../src/engine/core/boot/studioIntro/studioIntro.css');
  const bootTsPath = resolve(__dirname, '../src/boot.ts');

  it('holds the 8 s Nozvi intro and keeps reduced motion and the loading minimum', () => {
    const boot = readFileSync(bootTsPath, 'utf-8');
    const loading = readFileSync(resolve(__dirname, '../src/presentation/scenes/LoadingScene.ts'), 'utf-8');
    expect(boot).toMatch(/const holdMs = studioIntroHoldMs\(reduced\);/);
    expect(STUDIO_INTRO_DURATION_MS).toBe(8000);
    expect(STUDIO_INTRO_REDUCED_MS).toBe(650);
    expect(loading).toMatch(/const MIN_MS = 2000;/);
  });

  it('runs the Nozvi timeline on one 8 s clock and ends with its own fade-out', () => {
    const css = readFileSync(introCssPath, 'utf-8');
    expect(css).toMatch(/--d:\s*8s/);
    for (const name of ['vOpen', 'vBreath', 'vHalo', 'vLetter', 'vSub', 'vRule', 'vOrbitIn']) {
      expect(css, name).toMatch(new RegExp(`@keyframes ${name}\\{[^@]*88%[^@]*96%,100%`));
    }
    const infinite = [...css.matchAll(/animation:[^;}]*infinite/g)];
    expect(infinite).toHaveLength(1);
    expect(infinite[0][0]).toContain('vSpin');
  });

  it('pauses the infinite intro loops and the gate paints before importing main.ts', () => {
    const boot = readFileSync(bootTsPath, 'utf-8');
    const css = readFileSync(introCssPath, 'utf-8');
    expect(boot).toMatch(/showLoading = \(\): void => \{[^}]*pauseStudioIntroLoops\(introEl\)/);
    expect(css).toMatch(/\.nz-intro\.intro-still \.nz-orbit-spin[^{]*\{[^}]*animation-play-state:\s*paused/);
    expect(boot.indexOf('pauseStudioIntroLoops(introEl)')).toBeLessThan(boot.indexOf("import('./main.ts')"));
    const gate = readFileSync(resolve(__dirname, '../src/engine/core/boot/bootGate.ts'), 'utf-8');
    expect(gate.indexOf('deps.showLoading()')).toBeLessThan(gate.indexOf('await deps.afterPaint()'));
  });

  it('uses root-absolute game fonts and a relative, self-contained Outfit in the engine css', () => {
    const css = readFileSync(resolve(__dirname, '../src/boot.css'), 'utf-8');
    const intro = readFileSync(introCssPath, 'utf-8');
    expect(css).not.toMatch(/url\('\.\/fonts/);
    expect(css).toMatch(/url\('\/fonts\/unbounded-500\.ttf'\)/);
    expect(css).not.toMatch(/nz-|Outfit/);
    expect(intro).toMatch(/url\('\.\/fonts\/outfit-200\.woff2'\)/);
    expect(intro).toMatch(/url\('\.\/fonts\/outfit-500\.woff2'\)/);
  });

  it('prevents browser gestures and context menus on the game', () => {
    const css = readFileSync(resolve(__dirname, '../src/style.css'), 'utf-8');
    const main = readFileSync(resolve(__dirname, '../src/main.ts'), 'utf-8');
    expect(css).toMatch(/#game(?:\s+canvas)?\s*\{[^}]*touch-action:\s*none\s*;/);
    expect(main).toMatch(/new Phaser\.Game\(\{[^]*?disableContextMenu:\s*true/);
  });

  it('verifies index.html uses /src/boot.ts and removes legacy #boot spinner and eager main.ts', () => {
    const html = readFileSync(indexHtmlPath, 'utf-8');

    // Eager entry must be boot.ts
    expect(html).toMatch(/<script\s+type="module"\s+src="\/src\/boot\.ts"><\/script>/);

    // No eager main.ts script
    expect(html).not.toMatch(/<script\s+type="module"\s+src="\/src\/main\.ts"><\/script>/);

    // No legacy #boot element or spinner
    expect(html).not.toMatch(/id="boot"/);
    expect(html).not.toMatch(/boot-spin/);
    // The portrait intro stays visible until Phaser's real loading frame.
    expect(html).toMatch(/id="intro"/);
    expect(html).not.toMatch(/id="loading-shell"/);
    expect(html).toMatch(/class="intro-error"/);
  });

  it('verifies boot.ts has no static imports of main.ts, phaser, or scenes', () => {
    const bootSource = readFileSync(bootTsPath, 'utf-8');

    // No static import of main or phaser
    expect(bootSource).not.toMatch(/import\s+[^;]*from\s+['"][^'"]*main(\.ts)?['"]/);
    expect(bootSource).not.toMatch(/import\s+[^;]*from\s+['"]phaser['"]/);
    expect(bootSource).not.toMatch(/import\s+[^;]*from\s+['"][^'"]*presentation\//);

    // Must use dynamic import for main
    expect(bootSource).toMatch(/import\(['"]\.\/main(\.ts)?['"]\)/);
  });

  it('resolves font URLs correctly under root and non-root Vite bases', () => {
    expect(resolveFontUrl('/', 'fonts/unbounded-500.ttf')).toBe('/fonts/unbounded-500.ttf');
    expect(resolveFontUrl('/mirror/', 'fonts/unbounded-500.ttf')).toBe('/mirror/fonts/unbounded-500.ttf');
    expect(resolveFontUrl('./', 'fonts/unbounded-500.ttf')).toBe('./fonts/unbounded-500.ttf');
    expect(resolveFontUrl('', 'fonts/unbounded-500.ttf')).toBe('fonts/unbounded-500.ttf');
  });

  it('renders the Nozvi logo, orbit, letters, rule and STUDIO from the engine without Alpaca leftovers', () => {
    const html = readFileSync(indexHtmlPath, 'utf-8');
    const markup = studioIntroMarkup();
    const css = readFileSync(introCssPath, 'utf-8');
    expect(html).toMatch(/aria-label="Nozvi Studio"/);
    expect(html).toMatch(/<div class="intro-stage"><\/div>/);
    expect(markup).toMatch(/aria-label="Nozvi Studio logo"/);
    for (const cls of ['nz-orbit-spin', 'nz-halo', 'nz-shine', 'nz-draw', 'nz-word', 'nz-rule', 'nz-sub']) {
      expect(markup, cls).toContain(`class="${cls}"`);
    }
    expect(markup.match(/<span aria-hidden="true">/g)).toHaveLength(5);
    expect(markup).not.toMatch(/alpaca|intro-ring|bgpoly|class="flash"/i);
    expect(css).not.toMatch(/alpaca|\.shard|\.intro-ring|\.bgpoly|\.flash/i);
    expect(css).toMatch(/\.nz-word\s*\{[^}]*margin-top:92px/);
  });
});
