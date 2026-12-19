import './studioIntro.css';

/** Time the intro holds before the game starts loading (its animation runs on one 8 s clock). */
export const STUDIO_INTRO_DURATION_MS = 8000;
/** Hold with reduced motion: the intro shows its final pose, so it only needs a short beat. */
export const STUDIO_INTRO_REDUCED_MS = 650;
/** Root class that pauses the endless orbit spin before a long import. */
export const STUDIO_INTRO_STILL_CLASS = 'intro-still';
/** Root class that carries the intro background; added by mountStudioIntro. */
export const STUDIO_INTRO_ROOT_CLASS = 'nz-intro';

const MARKUP = `<div class="nz-mark">
  <div class="nz-orbit" aria-hidden="true"><div class="nz-orbit-ring"></div><div class="nz-orbit-spin"><div class="nz-orbit-dot"></div></div></div>
  <div class="nz-halo" aria-hidden="true"></div>
  <div class="nz-breath"><div class="nz-tile">
    <svg viewBox="0 0 100 100" role="img" aria-label="Nozvi Studio logo">
      <defs><linearGradient id="nz-grad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f000b8"/><stop offset=".5" stop-color="#ff2a55"/><stop offset="1" stop-color="#ffa000"/></linearGradient></defs>
      <rect width="100" height="100" fill="url(#nz-grad)"/>
      <path class="nz-draw" pathLength="1" d="M23.3 74.2 L23.3 28.9 L58.8 69.2 L80.1 51.3 L56 27.8 L56 62.5"/>
    </svg>
    <div class="nz-shine" aria-hidden="true"></div>
  </div></div>
</div>
<div class="nz-word" aria-label="NOZVI"><span aria-hidden="true">N</span><span aria-hidden="true">O</span><span aria-hidden="true">Z</span><span aria-hidden="true">V</span><span aria-hidden="true">I</span></div>
<div class="nz-rule" aria-hidden="true"></div>
<p class="nz-sub">STUDIO</p>`;

/** The studio logo, wordmark and rule markup. Edit this (and the css) to brand another studio. */
export function studioIntroMarkup(): string {
  return MARKUP;
}

/** Puts the intro on screen: tags `root` for the background and fills `stage` with the markup. */
export function mountStudioIntro(root: HTMLElement, stage: HTMLElement): void {
  root.classList.add(STUDIO_INTRO_ROOT_CLASS);
  stage.innerHTML = MARKUP;
}

/** Freezes the only endless loop so a long main-thread import reads as a calm still image. */
export function pauseStudioIntroLoops(root: HTMLElement): void {
  root.classList.add(STUDIO_INTRO_STILL_CLASS);
}

export function studioIntroHoldMs(reducedMotion: boolean): number {
  return reducedMotion ? STUDIO_INTRO_REDUCED_MS : STUDIO_INTRO_DURATION_MS;
}

/** URLs of the bundled Outfit faces (Vite emits them as assets next to this module). */
export function studioIntroFontUrls(): { w200: string; w500: string } {
  return {
    w200: new URL('./fonts/outfit-200.woff2', import.meta.url).href,
    w500: new URL('./fonts/outfit-500.woff2', import.meta.url).href,
  };
}

/** Preloads the Outfit faces so the first letters do not swap fonts. Never throws. */
export async function loadStudioIntroFonts(): Promise<void> {
  if (typeof FontFace === 'undefined' || typeof document === 'undefined' || !document.fonts) return;
  try {
    const urls = studioIntroFontUrls();
    const faces = [
      new FontFace('Outfit', `url(${urls.w200})`, { weight: '200', style: 'normal', display: 'block' }),
      new FontFace('Outfit', `url(${urls.w500})`, { weight: '500', style: 'normal', display: 'block' }),
    ];
    const loaded = await Promise.all(faces.map((face) => face.load()));
    loaded.forEach((face) => document.fonts.add(face));
  } catch (err) {
    console.warn('[BOOT] Studio intro font load failed, falling back', err);
  }
}
