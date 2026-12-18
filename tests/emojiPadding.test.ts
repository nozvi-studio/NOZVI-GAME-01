import { describe, expect, test } from 'vitest';
import { emojiPadding } from '../src/presentation/ui/emojiPadding.ts';

describe('emojiPadding', () => {
  test('room above and below grows with the font and stays symmetric (centred origins do not move)', () => {
    expect(emojiPadding(24)).toEqual({ left: 2, right: 2, top: 8, bottom: 8 });
    const p = emojiPadding(40);
    expect(p.top).toBe(p.bottom);
    expect(p.top).toBeGreaterThanOrEqual(12);
  });
});
