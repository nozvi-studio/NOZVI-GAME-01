/**
 * Compact form of a level's cell lists for the shipped bundle.
 *
 * The authored JSON in `src/content/levels/` lists every cell as `[x, y]`: about 2.6 MB of the
 * 2.7 MB of level data, all of it in the boot chunk. Cells are stored row by row, so a row is a few
 * runs of consecutive x: `"0:3-5,9;7:2"` is row 0 x 3..5 and x 9, then row 7 x 2. The build
 * compacts the documents (`scripts/content/compactLevelsPlugin.ts`); `loadLevel` expands the
 * level it opens. The authored files, `content:author` and every tool keep the plain lists.
 */

type Cell = [number, number];

/** Runs of a row-major sorted, repeat-free list; null if the list is not in that order. */
export function encodeCellRuns(cells: readonly (readonly [number, number])[]): string | null {
  const rows: string[] = [];
  let runs: string[] = [];
  let rowY = -1;
  let start = -1;
  let end = -1;
  const closeRun = () => {
    if (start >= 0) runs.push(start === end ? `${start}` : `${start}-${end}`);
  };
  const closeRow = () => {
    closeRun();
    if (rowY >= 0) rows.push(`${rowY}:${runs.join(',')}`);
  };
  for (const [x, y] of cells) {
    if (y < rowY || (y === rowY && x <= end)) return null;
    if (y !== rowY) {
      closeRow();
      rowY = y;
      runs = [];
      start = end = x;
    } else if (x === end + 1) {
      end = x;
    } else {
      closeRun();
      start = end = x;
    }
  }
  closeRow();
  return rows.join(';');
}

const ROW = /^(\d+):(\d+(?:-\d+)?(?:,\d+(?:-\d+)?)*)$/;

/** The cell list of `encodeCellRuns`; null if the text is not valid runs. */
export function decodeCellRuns(text: string): Cell[] | null {
  if (text === '') return [];
  const cells: Cell[] = [];
  for (const row of text.split(';')) {
    const match = ROW.exec(row);
    if (!match) return null;
    const y = Number(match[1]);
    for (const run of match[2].split(',')) {
      const [from, to = from] = run.split('-').map(Number);
      if (to < from) return null;
      for (let x = from; x <= to; x++) cells.push([x, y]);
    }
  }
  return cells;
}

type Doc = Record<string, unknown> & { targetCells?: unknown; pieces?: unknown };

function mapCells(doc: unknown, convert: (cells: unknown) => unknown): unknown {
  if (!doc || typeof doc !== 'object') return doc;
  const source = doc as Doc;
  const out: Doc = { ...source, targetCells: convert(source.targetCells) };
  if (Array.isArray(source.pieces)) {
    out.pieces = source.pieces.map((piece: unknown) =>
      piece && typeof piece === 'object' ? { ...piece, cells: convert((piece as { cells?: unknown }).cells) } : piece
    );
  }
  return out;
}

/** Replace each cell list that encodes cleanly with its runs; anything else is kept as authored. */
export function compactLevelDocument(doc: unknown): unknown {
  return mapCells(doc, (cells) => {
    if (!Array.isArray(cells)) return cells;
    const valid = cells.every(
      (c) => Array.isArray(c) && c.length === 2 && c.every((n) => Number.isInteger(n) && n >= 0)
    );
    return valid ? (encodeCellRuns(cells as Cell[]) ?? cells) : cells;
  });
}

/** Inverse of `compactLevelDocument`. Plain lists pass through; broken runs stay text so validation rejects them. */
export function expandLevelDocument(doc: unknown): unknown {
  return mapCells(doc, (cells) => (typeof cells === 'string' ? (decodeCellRuns(cells) ?? cells) : cells));
}
