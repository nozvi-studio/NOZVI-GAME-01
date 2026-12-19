# Studio intro

Self-contained boot splash for a studio logo: an HTML/CSS animation (tile draws the mark, orbit, halo, shine, wordmark, rule) that runs on one 8 s clock. No Phaser, no imports outside this folder. Copy the whole folder, fonts included.

## A game makes three calls

```ts
import { mountStudioIntro, studioIntroHoldMs, pauseStudioIntroLoops, loadStudioIntroFonts }
  from './engine/core/boot/studioIntro/studioIntro.ts';

// 1. first thing at boot: put the intro on screen
mountStudioIntro(introEl, introEl.querySelector('.intro-stage')!);
void loadStudioIntroFonts();

// 2. hold it, then start loading the game
setTimeout(startLoading, studioIntroHoldMs(prefersReducedMotion));

// 3. just before the long game import: freeze the endless orbit spin
pauseStudioIntroLoops(introEl);
```

The game shell owns `#intro` (fixed full-screen container, tap-to-skip, exit fade, error/retry) and an empty `.intro-stage` inside it. Size the stage from CSS (the Nozvi shell uses a 390x844 box scaled by `--boot-scale`) and set `--d: 8s` on it, the animation clock.

## Another studio

Edit `studioIntroMarkup()` (the SVG logo path and the wordmark letters) and the colors in `studioIntro.css`. Keep the letter count or adjust the `.nz-word span:nth-child(n)` delays. Keep `--d` and the keyframe percentages in step if you change the length.

## Licence

`fonts/outfit-*.woff2` is Outfit, SIL Open Font License 1.1 (`fonts/OFL.txt`). Ship that file with the fonts.
