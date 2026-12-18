import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import {
  compactLevelDocument,
  decodeCellRuns,
  encodeCellRuns,
  expandLevelDocument,
} from '../src/content/cellRuns.ts';
import { loadLevel } from '../src/content/catalog.ts';
import { validateLevel } from '../src/content/validate.ts';
import { compactLevelsPlugin } from '../scripts/content/compactLevelsPlugin.ts';

const LEVEL_DIR = 'src/content/levels';
const files = readdirSync(LEVEL_DIR).filter((f) => f.endsWith('.json'));
const readDoc = (file: string) => JSON.parse(readFileSync(`${LEVEL_DIR}/${file}`, 'utf-8'));

describe('cell runs', () => {
  test('rows become runs of consecutive x', () => {
    const cells: [number, number][] = [[3, 0], [4, 0], [5, 0], [9, 0], [2, 7]];
    expect(encodeCellRuns(cells)).toBe('0:3-5,9;7:2');
    expect(decodeCellRuns('0:3-5,9;7:2')).toEqual(cells);
  });

  test('an empty list round-trips', () => {
    expect(decodeCellRuns(encodeCellRuns([])!)).toEqual([]);
  });

  test('unsorted or repeated cells are refused rather than reordered', () => {
    expect(encodeCellRuns([[5, 0], [4, 0]])).toBeNull();
    expect(encodeCellRuns([[1, 1], [1, 0]])).toBeNull();
    expect(encodeCellRuns([[1, 0], [1, 0]])).toBeNull();
  });
});

describe('level documents', () => {
  test.each(files)('%s expands back to exactly the authored document', (file) => {
    const doc = readDoc(file);
    const compact = compactLevelDocument(doc) as { targetCells: unknown; pieces: { cells: unknown }[] };
    expect(typeof compact.targetCells).toBe('string');
    for (const piece of compact.pieces) expect(typeof piece.cells).toBe('string');
    expect(expandLevelDocument(JSON.parse(JSON.stringify(compact)))).toEqual(doc);
  });

  test('a compacted document is at most a tenth of the authored size', () => {
    let authored = 0;
    let compact = 0;
    for (const file of files) {
      const doc = readDoc(file);
      authored += JSON.stringify(doc).length;
      compact += JSON.stringify(compactLevelDocument(doc)).length;
    }
    expect(compact).toBeLessThan(authored / 10);
  });

  test('expanding leaves an authored document and non-objects unchanged', () => {
    const doc = readDoc(files[0]);
    expect(expandLevelDocument(doc)).toEqual(doc);
    expect(expandLevelDocument(null)).toBeNull();
  });

  test('broken runs fail validation instead of loading', () => {
    const doc = compactLevelDocument(readDoc('1-1.json')) as { targetCells: string };
    expect(validateLevel(expandLevelDocument({ ...doc, targetCells: 'x:y' })).ok).toBe(false);
  });

  test('the Vite plugin compacts level JSON only, and keeps it JSON', () => {
    const transform = compactLevelsPlugin().transform as (code: string, id: string) => { code: string } | null;
    const source = readFileSync(`${LEVEL_DIR}/2-13.json`, 'utf-8');
    const out = transform(source, 'D:/game/src/content/levels/2-13.json?import');
    expect(JSON.parse(out!.code)).toEqual(JSON.parse(JSON.stringify(compactLevelDocument(JSON.parse(source)))));
    expect(transform(source, 'D:/game/src/content/studio/levels/2-13.json')).toBeNull();
    expect(transform('{}', 'D:/game/src/locales/en-US/common.json')).toBeNull();
  });

  test('the catalog loads every campaign level through the compacted bundle', () => {
    for (const file of files) {
      const id = file.replace(/\.json$/, '');
      expect(loadLevel(id, 'harness').id).toBe(id);
    }
  });
});
