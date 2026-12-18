import { describe, expect, test } from 'vitest';
import { fillDrawKey } from '../src/presentation/hud/TimeBar.ts';

describe('fillDrawKey', () => {
  test('sub-pixel progress keeps the same key, a new pixel or colour changes it', () => {
    expect(fillDrawKey(200.2, 0xffc857)).toBe(fillDrawKey(199.9, 0xffc857));
    expect(fillDrawKey(201, 0xffc857)).not.toBe(fillDrawKey(200, 0xffc857));
    expect(fillDrawKey(200, 0xff0000)).not.toBe(fillDrawKey(200, 0xffc857));
  });
});
