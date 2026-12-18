import { describe, expect, test } from 'vitest';
import { bucketVisible } from '../src/presentation/galaxy/cullBuckets.ts';

describe('bucketVisible', () => {
  const view = { top: 1000, bottom: 1640 };
  test('inside, overlapping and within the margin are visible', () => {
    expect(bucketVisible({ top: 1100, bottom: 1200 }, view.top, view.bottom, 200)).toBe(true);
    expect(bucketVisible({ top: 600, bottom: 1010 }, view.top, view.bottom, 200)).toBe(true);
    expect(bucketVisible({ top: 1800, bottom: 1900 }, view.top, view.bottom, 200)).toBe(true);
  });
  test('beyond the margin is hidden', () => {
    expect(bucketVisible({ top: 0, bottom: 700 }, view.top, view.bottom, 200)).toBe(false);
    expect(bucketVisible({ top: 1900, bottom: 2400 }, view.top, view.bottom, 200)).toBe(false);
  });
  test('an empty bucket (top > bottom) is hidden', () => {
    expect(bucketVisible({ top: Infinity, bottom: -Infinity }, view.top, view.bottom, 200)).toBe(false);
  });
});
