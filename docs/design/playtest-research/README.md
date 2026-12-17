# Playtest and genre review (2026-12-17)

Lead summary. Sources: the lead played the dev build in headless Chrome (levels 1-1, 2-3, 3-8, part of 3-10; 450×800 viewport; times are inflated by tool latency, so star results are not evidence), agy's genre research (`2026-12-17-agy-genre-rules.md`) and a subagent's open-source search (`2026-12-17-oss-candidates.md`). The lead checked every code claim used here.

Owner decisions that stand: keep the time stars and the current length of chapter I (2026-12-17).

## What works

- The chapter II overlap rule (2 layers make a hole, 3 bring it back) is the game's own idea and reads well: the cancelled area turns into an outlined hole.
- The look, the piano and the victory verse hold together as a calm experience.
- The first win comes fast (1-1 has 2 pieces). There is no fail state, Reset is instant, and the banner appears only on the level map.

## Bugs found while playing (TECH, lead-approved)

1. **The victory card freezes if saving progress throws.** `progressRepository.recordResult` throws `cannot-complete-locked:<id>` in the middle of the win path. The puzzle state is `won`, but the HUD stays at "3/4 pieces matched" and no card appears. Reached through a dev URL opening a locked level, so players are unlikely to hit it, but any throw here freezes the screen. Fix: catch the error in the victory path, still show the card, and report the error to Sentry.
2. **The chapter III hint line covers the tray.** "A piece with a solid dot…" sits on top of the tray, its first line clipped, and hides the dot and ring marks it explains (seen on 3-8 at 450×800).
3. **The win frame flashes the whole screen solid yellow** for one captured frame (1-1). Check on a device. A full-screen flash is harsh for a calm game and a photosensitivity risk.
4. **Font warning.** `[FONT] could not load 'Unbounded' NetworkError` on every fresh load in dev, although `FontFace.load()` succeeds when retried. Unverified; check on a device.
5. **Level data is heavy.** 15 MB of level JSON goes into a 3.5 MB main chunk because piece cells are stored as JSON number arrays. This is the largest boot-time win for the Android WebView (see the open-source candidates, #1 and #2).

## TECH backlog (lead decision, in order)

1. Fix bugs 1 and 2 above.
2. Measure the bundle (`rollup-plugin-visualizer`), then compact the cells in the `content:author` output (bitset/RLE, or derive them at runtime) and load levels by chapter.
3. Playwright end-to-end test: replay every level's sample solution and assert a win, plus screenshot checks of the HUD and tray. This would have caught bugs 1 and 2.
4. Preload rewarded ads, and guarantee the reward once an ad has been watched (AdMob policy).
5. Re-encode music to Opus/OGG at build time once ffmpeg is available; the owner listens before sign-off.
6. Dev-only: stats.js and tweakpane for frame-rate checks and tuning feel tokens.

## GDD notes for the owner (not started; owner decides)

Ordered by the lead's view of impact.

1. **Make linked rotation readable (chapter III).** Today a 6 px dot or ring marks the role, the two look almost the same at phone size, and nothing shows *which* driver turns *which* piece. 3-10 to 3-20 have 2–5 drivers each. Options: faint constellation threads from driver to driven pieces that brighten when the driver is selected, a glyph per group, and a small wiggle of the driven pieces when a driver is selected. *(Owner already agreed chapter III needs this.)*
2. **Teach the chapter II overlap rule.** No tutorial or hint is shown for it at all: only 1-1 and 3-1 have tutorials, and chapter II's `ftueSteps` are filtered out because they have no translations (`levelHints.ts`). The game's best idea is left for players to discover alone.
3. **Undo.** There is only a full-board Reset. One-step (or multi-step) Undo is standard in the genre and matters most on overlap and linked levels.
4. **Difficulty pacing.** Chapter III has 14 levels in a row at difficulty 5 (3-7 to 3-20), and linked rotation starts at 5 (3-8). Chapter II drops to difficulty 1 for 2-14 to 2-18 and ends at 2 (2-28). Suggest a sawtooth (teach → test → peak → breather) within the current level counts.
5. **The "N/4 pieces matched" counter** confirms each piece's exact spot, so the player can slide a piece until the counter ticks. Option: keep it for chapter I, and later show only "placed" or an overall glow.
6. **Gentler time stars, keeping the stars.** In 1-1 the first tutorial card is about the clock before the player has dragged anything, and 3 stars needs about 9 s (par 9 s × 1.0125). Options: explain the clock after the first drag; start the clock on the first drop; widen the 3-star window for levels of 3 pieces or fewer.
7. **Hints.** A 2-step ladder (spotlight a piece first, place it second); Reset should not re-lock "?"; hints in Endless and on the web; fix hints on linked levels (already in STATUS).
8. **Accessibility.** Tap-to-select then tap-to-place as an alternative to dragging (WCAG 2.2 SC 2.5.7); shape or glyph cues, not colour alone; separate music and effects volume sliders.
9. **Retention.** A daily puzzle and a collection (verses, constellations), plus Endless pools for chapters II and III.
10. **3-1 tutorial** has 5 forced steps (select, rotate button, double tap, hold, place the last piece); consider 2–3, leaving double tap and hold for players to find later. (agy's report says 6; the lead counted 5 in `rotationScript`.)
