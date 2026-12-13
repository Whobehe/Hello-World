// Sanity-checks deck layouts: equal row widths, sealed hull, one start, exactly
// one lift keycard and one lift, and every floor tile reachable once doors are
// overridden (blast doors can always be opened, so nothing can be locked away).
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../src/levels.ts', import.meta.url), 'utf8');
const blocks = [...src.matchAll(/rows: \[([\s\S]*?)\]/g)].map(m => [...m[1].matchAll(/'([^']*)'/g)].map(r => r[1]));
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
let ok = true;

blocks.forEach((rows, i) => {
  const fail = msg => { ok = false; console.log(`Deck ${i + 1}: ${msg}`); };
  const w = rows[0].length, h = rows.length;
  rows.forEach((r, y) => r.length !== w && fail(`row ${y} is ${r.length} wide, expected ${w}`));
  rows.forEach((r, y) => [...r].forEach((c, x) => {
    if ((y === 0 || y === h - 1 || x === 0 || x === w - 1) && c !== '#') fail(`hull gap at ${x},${y}`);
  }));
  const cells = ch => rows.flatMap((r, y) => [...r].map((c, x) => (c === ch ? [x, y] : null))).filter(Boolean);
  for (const [ch, what] of [['P', 'start (P)'], ['K', 'lift keycard (K)'], ['X', 'lift (X)']]) {
    if (cells(ch).length !== 1) fail(`needs exactly one ${what}, found ${cells(ch).length}`);
  }
  const start = cells('P')[0];
  if (!start) return;
  const seen = new Set([start.join()]); const q = [start];
  while (q.length) { const [x, y] = q.pop(); for (const [dx, dy] of DIRS) {
    const nx = x + dx, ny = y + dy, k = nx + ',' + ny, c = rows[ny]?.[nx];
    if (c && c !== '#' && !seen.has(k)) { seen.add(k); q.push([nx, ny]); } } }
  const unreachable = rows.flatMap((r, y) => [...r].map((c, x) => (c !== '#' && !seen.has(x + ',' + y) ? `${c}@${x},${y}` : null))).filter(Boolean);
  if (unreachable.length) fail('unreachable: ' + unreachable.slice(0, 5).join(' '));
  const parts = cells('$').length * 2 + cells('N').length + cells('S').length;
  console.log(`Deck ${i + 1}: ${w}x${h}, door tiles ${cells('D').length}, pods ${cells('N').length + cells('S').length}, parts available ${parts}`);
});
process.exit(ok ? 0 : 1);
