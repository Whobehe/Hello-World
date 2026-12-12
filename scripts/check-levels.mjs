// Sanity-checks deck layouts: equal row widths, sealed hull, one start,
// and that the lift is reachable when every door can be opened.
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../src/levels.ts', import.meta.url), 'utf8');
const blocks = [...src.matchAll(/rows: \[([\s\S]*?)\]/g)].map(m => [...m[1].matchAll(/'([^']*)'/g)].map(r => r[1]));
let ok = true;
blocks.forEach((rows, i) => {
  const fail = msg => { ok = false; console.log(`Deck ${i + 1}: ${msg}`); };
  const w = rows[0].length, h = rows.length;
  rows.forEach((r, y) => r.length !== w && fail(`row ${y} is ${r.length} wide, expected ${w}`));
  rows.forEach((r, y) => [...r].forEach((c, x) => {
    if ((y === 0 || y === h - 1 || x === 0 || x === w - 1) && c !== '#') fail(`hull gap at ${x},${y}`);
  }));
  const find = ch => rows.flatMap((r, y) => [...r].map((c, x) => c === ch ? [x, y] : null)).filter(Boolean);
  const starts = find('P');
  if (starts.length !== 1) return fail('needs exactly one P');
  const seen = new Set([starts[0].join()]); const q = [starts[0]];
  while (q.length) { const [x, y] = q.shift(); for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
    const nx = x + dx, ny = y + dy, c = rows[ny]?.[nx]; const k = nx + ',' + ny;
    if (c && c !== '#' && !seen.has(k)) { seen.add(k); q.push([nx, ny]); } } }
  const unreachable = rows.flatMap((r, y) => [...r].map((c, x) => c !== '#' && !seen.has(x + ',' + y) ? `${c}@${x},${y}` : null)).filter(Boolean);
  if (!find('X').length) fail('no lift (X)');
  if (unreachable.length) fail('unreachable: ' + unreachable.slice(0, 5).join(' '));
  console.log(`Deck ${i + 1}: ${w}x${h}, keys ${find('K').length}, door tiles ${find('D').length}, pods ${find('N').length + find('S').length}`);
});
process.exit(ok ? 0 : 1);
