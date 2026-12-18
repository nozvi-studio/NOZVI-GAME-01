import { describe, expect, test } from 'vitest';
import { layersHalfExtent, silhouetteKey } from '../src/presentation/board/targetSilhouette.ts';

describe('silhouetteKey', () => {
  test('one texture per level and mode', () => {
    expect(silhouetteKey('1-3', 'campaign')).toBe('node-silhouette:campaign:1-3');
    expect(silhouetteKey('1-3', 'harness')).not.toBe(silhouetteKey('1-3', 'campaign'));
  });
});

describe('layersHalfExtent', () => {
  test('largest absolute coordinate over all points', () => {
    const layers = [
      { filled: true, points: [{ x: -3, y: 2 }, { x: 5, y: 1 }] },
      { filled: false, points: [{ x: 0, y: -7.5 }] },
    ];
    expect(layersHalfExtent(layers)).toBe(7.5);
  });
  test('no layers gives 0', () => {
    expect(layersHalfExtent([])).toBe(0);
  });
});
