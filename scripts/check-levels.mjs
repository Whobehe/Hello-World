// Sanity-checks deck layouts: equal row widths, sealed hull, one start, and
// that the lift can always be reached, whatever order the player opens doors in.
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
  const at = (x, y) => rows[y]?.[x];
  const cells = ch => rows.flatMap((r, y) => [...r].map((c, x) => (c === ch ? [x, y] : null))).filter(Boolean);
  const starts = cells('P');
  if (starts.length !== 1) return fail('needs exactly one P');
  if (!cells('X').length) return fail('no lift (X)');

  // Group touching door tiles: they open together with one keycard.
  const doorGroup = new Map();
  let groups = 0;
  for (const [x, y] of cells('D')) {
    if (doorGroup.has(x + ',' + y)) continue;
    const q = [[x, y]]; doorGroup.set(x + ',' + y, groups);
    while (q.length) { const [cx, cy] = q.pop(); for (const [dx, dy] of DIRS) {
      const k = cx + dx + ',' + (cy + dy);
      if (at(cx + dx, cy + dy) === 'D' && !doorGroup.has(k)) { doorGroup.set(k, groups); q.push([cx + dx, cy + dy]); } } }
    groups++;
  }

  // Flood from the start through opened doors; report reachable keys, lift, and closed doors touched.
  const explore = opened => {
    const seen = new Set([starts[0].join()]); const q = [starts[0]];
    const keys = new Set(), frontier = new Set(); let lift = false;
    while (q.length) { const [x, y] = q.pop(); const c = at(x, y);
      if (c === 'K') keys.add(x + ',' + y); if (c === 'X') lift = true;
      for (const [dx, dy] of DIRS) { const nx = x + dx, ny = y + dy, k = nx + ',' + ny, n = at(nx, ny);
        if (!n || n === '#' || seen.has(k)) continue;
        if (n === 'D' && !opened.has(doorGroup.get(k))) { frontier.add(doorGroup.get(k)); continue; }
        seen.add(k); q.push([nx, ny]); } }
    return { keys, lift, frontier };
  };

  // Try every order of opening doors (worst-case player). Any dead end is a soft-lock.
  let stuck = null;
  const memo = new Set();
  const search = (opened, path) => {
    const id = [...opened].sort().join();
    if (stuck || memo.has(id)) return; memo.add(id);
    const { keys, lift, frontier } = explore(opened);
    if (lift) return;
    const held = keys.size - opened.size;
    const options = [...frontier];
    if (held <= 0 || !options.length) { stuck = path; return; }
    for (const g of options) search(new Set([...opened, g]), [...path, g]);
  };
  search(new Set(), []);
  if (stuck) fail(`can soft-lock: opening door groups in order [${stuck.join(', ')}] leaves no keycard for the way to the lift`);
  console.log(`Deck ${i + 1}: ${w}x${h}, keycards ${cells('K').length}, door groups ${groups}, pods ${cells('N').length + cells('S').length}`);
});
process.exit(ok ? 0 : 1);
