import { describe, expect, test, vi } from 'vitest';
import { NODE_HALF, NODE_SCALE, NODE_TEXTURE_SIZE, nodeBodyKey } from '../src/presentation/galaxy/galaxyNode.ts';

// Phaser touches `window` at import time; the pure helpers under test never use it.
vi.mock('phaser', () => ({ default: { Geom: { Point: class {} } } }));

describe('baked node bodies', () => {
  test('one texture per state and accent', () => {
    expect(nodeBodyKey('locked', 0x5ad1e0)).toBe('galaxy-node:locked:5ad1e0');
    expect(nodeBodyKey('locked', 0x5ad1e0)).toBe(nodeBodyKey('locked', 0x5ad1e0));
    expect(nodeBodyKey('completed', 0x5ad1e0)).not.toBe(nodeBodyKey('current', 0x5ad1e0));
  });

  test('the texture holds the widest layer: glow (half + 20) plus half the thickest stroke', () => {
    expect(NODE_TEXTURE_SIZE).toBeGreaterThanOrEqual(2 * (NODE_HALF + 20 + 2 * NODE_SCALE));
  });
});
