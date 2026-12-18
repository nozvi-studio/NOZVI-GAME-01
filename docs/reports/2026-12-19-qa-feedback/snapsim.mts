import { readFileSync, readdirSync } from 'node:fs';
const root = 'D:/Working/ASOL/NOZVI/NOZVI-GAME-01';
const { freeSnapOrigin, GRID_STEP } = await import('file:///' + root + '/src/domain/freePlacement.ts');
const designPerCss = 720 / 392; // Redmi 12
const cellsPerCss = designPerCss / 5; // 5 design units per cell
const files = readdirSync(root + '/src/content/levels').filter((f) => f.endsWith('.json'));
const radii = [4, 8, 11, 14, 18, 24];
const hits = Object.fromEntries(radii.map((r) => [r, [0, 0]]));
let offGrid = 0, total = 0;
for (const f of files) {
  const L = JSON.parse(readFileSync(root + '/src/content/levels/' + f, 'utf8'));
  const sol = L.sampleSolutions?.[0];
  if (!sol) continue;
  for (const step of sol) {
    const piece = L.pieces.find((q) => q.id === step.pieceId);
    if (!piece) continue;
    const anchor = piece.anchors?.find((a) => a.id === step.anchorId);
    if (!anchor) continue;
    const p = { x: anchor.x, y: anchor.y, turns: step.turns };
    total++;
    if (p.x % GRID_STEP || p.y % GRID_STEP) offGrid++;
    for (const r of radii) {
      for (let k = 0; k < 64; k++) {
        const a = (k / 64) * Math.PI * 2, rr = r * Math.sqrt((k * 0.618) % 1);
        const gx = Math.round(p.x + Math.cos(a) * rr * cellsPerCss), gy = Math.round(p.y + Math.sin(a) * rr * cellsPerCss);
        const o = freeSnapOrigin(L, piece, p.turns ?? 0, gx, gy);
        hits[r][1]++; if (o && o.x === p.x && o.y === p.y) hits[r][0]++;
      }
    }
  }
}
console.log(`pieces in sample solutions: ${total}, solution origins off the 8-cell grid: ${offGrid}`);
for (const r of radii) console.log(`drop within ${String(r).padStart(2)} css px of the exact spot -> lands exactly: ${(100 * hits[r][0] / hits[r][1]).toFixed(0)}%`);
