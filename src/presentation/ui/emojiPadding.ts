/**
 * Extra room above and below a Phaser Text that shows an emoji (flags, ⚠️).
 *
 * Phaser sizes a Text's canvas from the font's metrics (it measures "|MÉqgy"), but colour emoji glyphs on
 * Android are taller than that, so their top was cut off: the 🌐 on the menu lost its top arc on a Redmi 12
 * (owner feedback 2026-12-19). Equal top and bottom padding keeps a centred origin where it was.
 */
export function emojiPadding(fontPx: number): { left: number; right: number; top: number; bottom: number } {
  const pad = Math.ceil(fontPx * 0.3);
  return { left: 2, right: 2, top: pad, bottom: pad };
}
