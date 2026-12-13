// Checks all 100 decks: equal row widths, sealed hull, exactly one start, lift
// keycard and lift, and every floor tile reachable once doors are overridden
// (blast doors can always be opened, so nothing can be locked away).
// Run with: npm run check-levels        (add -- --list for a per-deck summary)
import { getDeck, TOTAL_DECKS } from '../src/decks.ts';

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
let ok = true;
const seen = new Map<string, number>();
const sizes: Record<string, number> = {};
const t0 = Date.now();

for (let i = 0; i < TOTAL_DECKS; i++) {
  const deck = getDeck(i);
  const rows = deck.rows;
  const fail = (msg: string) => {
    ok = false;
    console.log(`Deck ${i + 1} (${deck.name}): ${msg}`);
  };
  const w = rows[0].length;
  const h = rows.length;
  rows.forEach((r, y) => r.length !== w && fail(`row ${y} is ${r.length} wide, expected ${w}`));
  rows.forEach((r, y) =>
    [...r].forEach((c, x) => {
      if ((y === 0 || y === h - 1 || x === 0 || x === w - 1) && c !== '#') fail(`hull gap at ${x},${y}`);
    }),
  );
  const cells = (ch: string) =>
    rows.flatMap((r, y) => [...r].map((c, x) => (c === ch ? [x, y] : null))).filter(Boolean) as number[][];
  for (const [ch, what] of [['P', 'start'], ['K', 'lift keycard'], ['X', 'lift']]) {
    if (cells(ch).length !== 1) fail(`needs exactly one ${what} (${ch}), found ${cells(ch).length}`);
  }
  const start = cells('P')[0];
  if (start) {
    const reach = new Map([[start.join(), 0]]);
    const q = [start];
    for (let qi = 0; qi < q.length; qi++) {
      const [x, y] = q[qi];
      for (const [dx, dy] of DIRS) {
        const nx = x + dx;
        const ny = y + dy;
        const k = nx + ',' + ny;
        const c = rows[ny]?.[nx];
        if (c && c !== '#' && !reach.has(k)) {
          reach.set(k, reach.get(x + ',' + y)! + 1);
          q.push([nx, ny]);
        }
      }
    }
    const unreachable = rows
      .flatMap((r, y) => [...r].map((c, x) => (c !== '#' && !reach.has(x + ',' + y) ? `${c}@${x},${y}` : null)))
      .filter(Boolean);
    if (unreachable.length) fail('unreachable: ' + unreachable.slice(0, 5).join(' '));
    const lift = cells('X')[0];
    if (lift && reach.get(lift.join())! < 12) fail('lift is too close to the start');
  }
  const key = rows.join('\n');
  if (seen.has(key)) fail(`identical to deck ${seen.get(key)! + 1}`);
  seen.set(key, i);
  const cls = w * h < 700 ? 'small' : w * h < 1300 ? 'medium' : w * h < 2200 ? 'large' : 'huge';
  sizes[cls] = (sizes[cls] || 0) + 1;
  if (process.argv.includes('--list')) {
    const pods = cells('N').length + cells('S').length + cells('B').length;
    console.log(
      `${String(i + 1).padStart(3)} ${deck.name.padEnd(26)} ${w}x${h}  doors ${cells('D').length}  pods ${pods}  parts ${cells('$').length * 2 + pods}`,
    );
  }
}
console.log(`${TOTAL_DECKS} decks checked in ${Date.now() - t0}ms. Sizes:`, sizes);
process.exit(ok ? 0 : 1);
