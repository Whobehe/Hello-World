// Procedural deck generator. The same deck number always produces the same layout,
// so every player (and tester) sees the same deck 37.
//
// Output uses the same text format as the hand-built decks in levels.ts.

export interface Section {
  name: string;
  floor: number; // tint for floor tiles
  wall: number; // tint for wall tiles
}

// The ship is split into ten sections of ten decks, each with its own colour scheme.
export const SECTIONS: Section[] = [
  { name: 'Crew quarters', floor: 0xffffff, wall: 0xffffff },
  { name: 'Cargo hold', floor: 0xf0e2c8, wall: 0xe8c890 },
  { name: 'Hydroponics', floor: 0xc0f5c8, wall: 0x9fe0a0 },
  { name: 'Engineering', floor: 0xffe0a0, wall: 0xffc060 },
  { name: 'Medbay', floor: 0xd8f8ff, wall: 0xc0f0ff },
  { name: 'Reactor core', floor: 0xffb890, wall: 0xff8a5a },
  { name: 'Armoury', floor: 0xd8d8e8, wall: 0xa8a8c8 },
  { name: 'Science labs', floor: 0xe0c8ff, wall: 0xc09aff },
  { name: 'Command', floor: 0xc0d8ff, wall: 0x90b0ff },
  { name: 'Bridge', floor: 0xffc0c8, wall: 0xff8a9a },
];

export interface Deck {
  name: string;
  rows: string[];
  section: number;
}

type Style = 'cabins' | 'halls' | 'spine' | 'ring';
const STYLE_NAME: Record<Style, string> = { cabins: 'cabins', halls: 'halls', spine: 'spine', ring: 'ring' };
type Size = 'small' | 'medium' | 'large' | 'huge';
const SIZES: Record<Size, [number, number, number, number]> = {
  // min w, max w, min h, max h
  small: [22, 28, 16, 20],
  medium: [32, 40, 22, 28],
  large: [44, 54, 30, 38],
  huge: [58, 70, 40, 48],
};

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pickWeighted<T>(r: () => number, items: [T, number][]): T {
  const total = items.reduce((s, [, w]) => s + w, 0);
  let x = r() * total;
  for (const [v, w] of items) if ((x -= w) < 0) return v;
  return items[items.length - 1][0];
}

function sizeOf(deck: number): Size {
  const r = rng(deck * 7907 + 11);
  if (deck % 10 === 0) return deck >= 30 ? 'huge' : 'large'; // section finales are big
  const weights: [Size, number][] = [
    ['small', 3],
    ['medium', 4],
    ['large', 1.5 + deck / 40],
    ['huge', deck > 15 ? 0.5 + deck / 70 : 0],
  ];
  return pickWeighted(r, weights);
}

function styleOf(deck: number): Style {
  const r = rng(deck * 4111 + 5);
  return pickWeighted<Style>(r, [
    ['cabins', 3],
    ['halls', 3],
    ['spine', 2],
    ['ring', 2],
  ]);
}

/** Generate deck number `deck` (1-based). */
export function generateDeck(deck: number): Deck {
  let size = sizeOf(deck);
  // Avoid two decks in a row of the same size and style.
  let style = styleOf(deck);
  if (deck > 4 && size === sizeOf(deck - 1)) size = size === 'medium' ? 'small' : 'medium';
  if (deck > 4 && style === styleOf(deck - 1)) style = (['cabins', 'halls', 'spine', 'ring'] as Style[])[(deck * 3) % 4];
  for (let attempt = 0; attempt < 20; attempt++) {
    const rows = build(deck, size, style, rng(deck * 9973 + attempt * 101));
    if (rows) {
      const section = Math.min(SECTIONS.length - 1, Math.floor((deck - 1) / 10));
      return { name: `${SECTIONS[section].name} ${STYLE_NAME[style]}`, rows, section };
    }
  }
  throw new Error(`Could not generate deck ${deck}`);
}

function build(deck: number, size: Size, style: Style, r: () => number): string[] | null {
  const [w0, w1, h0, h1] = SIZES[size];
  const W = w0 + Math.floor(r() * (w1 - w0 + 1));
  const H = h0 + Math.floor(r() * (h1 - h0 + 1));
  const g: string[][] = Array.from({ length: H }, () => Array(W).fill('#'));
  const rooms: { x: number; y: number; w: number; h: number }[] = [];
  const carve = (x: number, y: number, w: number, h: number) => {
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) g[yy][xx] = '.';
  };

  const minRoom = style === 'cabins' ? 4 : style === 'halls' ? 7 : 5;
  const maxRoom = style === 'cabins' ? 8 : style === 'halls' ? 16 : 11;

  // Binary space partition: split a region with 1-tile walls until rooms are small enough.
  const bsp = (x: number, y: number, w: number, h: number) => {
    const canV = w >= minRoom * 2 + 1;
    const canH = h >= minRoom * 2 + 1;
    const small = w <= maxRoom && h <= maxRoom;
    if ((!canV && !canH) || (small && r() < 0.55)) {
      carve(x, y, w, h);
      rooms.push({ x, y, w, h });
      return;
    }
    const vertical = canV && (!canH || w > h || (w === h && r() < 0.5));
    if (vertical) {
      const sx = x + minRoom + Math.floor(r() * (w - minRoom * 2));
      bsp(x, y, sx - x, h);
      bsp(sx + 1, y, x + w - sx - 1, h);
    } else {
      const sy = y + minRoom + Math.floor(r() * (h - minRoom * 2));
      bsp(x, y, w, sy - y);
      bsp(x, sy + 1, w, y + h - sy - 1);
    }
  };

  const corridors: { x: number; y: number; w: number; h: number }[] = [];
  if (style === 'spine') {
    // A 3-wide corridor runs the length of the deck with rooms either side.
    if (W >= H) {
      const cy = Math.floor(H / 2) - 1;
      carve(1, cy, W - 2, 3);
      corridors.push({ x: 1, y: cy, w: W - 2, h: 3 });
      bsp(1, 1, W - 2, cy - 2);
      bsp(1, cy + 4, W - 2, H - 2 - (cy + 3));
    } else {
      const cx = Math.floor(W / 2) - 1;
      carve(cx, 1, 3, H - 2);
      corridors.push({ x: cx, y: 1, w: 3, h: H - 2 });
      bsp(1, 1, cx - 2, H - 2);
      bsp(cx + 4, 1, W - 2 - (cx + 3), H - 2);
    }
  } else if (style === 'ring') {
    // A 3-wide corridor loops around the outside; rooms fill the middle.
    carve(1, 1, W - 2, 3);
    carve(1, H - 4, W - 2, 3);
    carve(1, 1, 3, H - 2);
    carve(W - 4, 1, 3, H - 2);
    corridors.push({ x: 1, y: 1, w: W - 2, h: 3 });
    bsp(5, 5, W - 10, H - 10);
  } else {
    bsp(1, 1, W - 2, H - 2);
  }

  // Pillars in big rooms break up sight lines and give cover.
  for (const rm of rooms) {
    if (rm.w < 9 || rm.h < 9 || r() < 0.35) continue;
    const step = 4 + Math.floor(r() * 2);
    for (let yy = rm.y + 2; yy + 1 < rm.y + rm.h - 2; yy += step)
      for (let xx = rm.x + 2; xx + 1 < rm.x + rm.w - 2; xx += step) {
        g[yy][xx] = g[yy][xx + 1] = g[yy + 1][xx] = g[yy + 1][xx + 1] = '#';
      }
  }

  // Connect everything: open gaps or blast doors in the walls between separate areas.
  const comp = new Int32Array(W * H).fill(-1);
  let nComp = 0;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (g[y][x] !== '.' || comp[y * W + x] >= 0) continue;
      const q = [y * W + x];
      comp[q[0]] = nComp;
      while (q.length) {
        const i = q.pop()!;
        const cx = i % W, cy = Math.floor(i / W);
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const n = (cy + dy) * W + cx + dx;
          if (g[cy + dy]?.[cx + dx] === '.' && comp[n] < 0) {
            comp[n] = nComp;
            q.push(n);
          }
        }
      }
      nComp++;
    }
  const parent = Array.from({ length: nComp }, (_, i) => i);
  const find = (a: number): number => (parent[a] === a ? a : (parent[a] = find(parent[a])));
  type Cand = { x: number; y: number; a: number; b: number; horiz: boolean };
  const cands: Cand[] = [];
  for (let y = 1; y < H - 1; y++)
    for (let x = 1; x < W - 1; x++) {
      if (g[y][x] !== '#') continue;
      const l = comp[y * W + x - 1], rt = comp[y * W + x + 1], u = comp[(y - 1) * W + x], d = comp[(y + 1) * W + x];
      if (l >= 0 && rt >= 0 && l !== rt && u < 0 && d < 0) cands.push({ x, y, a: l, b: rt, horiz: true });
      if (u >= 0 && d >= 0 && u !== d && l < 0 && rt < 0) cands.push({ x, y, a: u, b: d, horiz: false });
    }
  for (let i = cands.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [cands[i], cands[j]] = [cands[j], cands[i]];
  }
  const doorChance = 0.4 + Math.min(0.2, deck * 0.003);
  const open = (c: Cand, door: boolean) => {
    const ch = door ? 'D' : '.';
    g[c.y][c.x] = ch;
    // Widen to two tiles where the wall allows it.
    const nx = c.horiz ? c.x : c.x + 1;
    const ny = c.horiz ? c.y + 1 : c.y;
    const twin = cands.find((o) => o.x === nx && o.y === ny && o.horiz === c.horiz && find(o.a) === find(c.a) && find(o.b) === find(c.b));
    if (twin) g[ny][nx] = ch;
  };
  for (const c of cands) {
    if (g[c.y][c.x] !== '#') continue;
    const ra = find(c.a), rb = find(c.b);
    if (ra === rb) continue;
    open(c, r() < doorChance);
    parent[ra] = rb;
  }
  // A few extra openings make loops, so there's more than one way around.
  for (const c of cands) if (g[c.y][c.x] === '#' && r() < 0.05) open(c, r() < 0.3);
  if (new Set(Array.from({ length: nComp }, (_, i) => find(i))).size !== 1) return null;

  // ---------- Place the start, lift, keycard, hives and pickups ----------
  const isFloor = (x: number, y: number) => g[y]?.[x] === '.';
  const clear8 = (x: number, y: number) => {
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (!isFloor(x + dx, y + dy)) return false;
    return true;
  };
  const nearDoor = (x: number, y: number) => {
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (g[y + dy]?.[x + dx] === 'D') return true;
    return false;
  };

  // Start in a corner room (or the corridor's corner on ring decks).
  const corner = Math.floor(r() * 4);
  const cxT = corner % 2 ? W - 2 : 1;
  const cyT = corner >= 2 ? H - 2 : 1;
  let start: [number, number] | null = null;
  let bestD = Infinity;
  for (let y = 1; y < H - 1; y++)
    for (let x = 1; x < W - 1; x++) {
      if (!clear8(x, y)) continue;
      const d = Math.abs(x - cxT) + Math.abs(y - cyT);
      if (d < bestD) {
        bestD = d;
        start = [x, y];
      }
    }
  if (!start) return null;

  // Walking distance from the start (doors count as passable) and doors crossed on the way.
  const dist = new Int32Array(W * H).fill(-1);
  const doors = new Int32Array(W * H).fill(0);
  const q = [start[1] * W + start[0]];
  dist[q[0]] = 0;
  for (let qi = 0; qi < q.length; qi++) {
    const i = q[qi];
    const x = i % W, y = Math.floor(i / W);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const c = g[y + dy]?.[x + dx];
      const n = (y + dy) * W + x + dx;
      if (!c || c === '#' || dist[n] >= 0) continue;
      dist[n] = dist[i] + 1;
      doors[n] = doors[i] + (c === 'D' ? 1 : 0);
      q.push(n);
    }
  }
  const maxDist = Math.max(...dist);
  const taken: [number, number][] = [start];
  const farFromTaken = (x: number, y: number, gap: number) => taken.every(([tx, ty]) => Math.abs(tx - x) + Math.abs(ty - y) >= gap);
  const pick = (ok: (x: number, y: number, i: number) => boolean) => {
    const opts: [number, number][] = [];
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (g[y][x] === '.' && ok(x, y, y * W + x)) opts.push([x, y]);
    return opts.length ? opts[Math.floor(r() * opts.length)] : null;
  };
  const put = (p: [number, number] | null, ch: string) => {
    if (!p) return false;
    g[p[1]][p[0]] = ch;
    taken.push(p);
    return true;
  };
  g[start[1]][start[0]] = 'P';

  if (!put(pick((x, y, i) => clear8(x, y) && dist[i] >= maxDist * 0.85), 'X')) return null;
  const behindDoor = r() < 0.6;
  const keyOk = (x: number, y: number, i: number) =>
    !nearDoor(x, y) && dist[i] >= maxDist * 0.35 && dist[i] <= maxDist * 0.8 && farFromTaken(x, y, 6);
  if (!put((behindDoor && pick((x, y, i) => keyOk(x, y, i) && doors[i] > 0)) || pick(keyOk), 'K')) return null;

  const area = (W - 2) * (H - 2);
  const pods = Math.max(3, Math.round((area / 105) * (0.9 + deck * 0.008)));
  const bruteShare = deck >= 12 ? Math.min(0.25, 0.08 + (deck - 12) * 0.006) : 0;
  const spitShare = Math.min(0.45, 0.2 + deck * 0.004);
  for (let n = 0; n < pods; n++) {
    const x = r();
    const ch = x < bruteShare ? 'B' : x < bruteShare + spitShare ? 'S' : 'N';
    put(pick((px, py, i) => clear8(px, py) && dist[i] >= 9 && farFromTaken(px, py, 5)), ch);
  }
  const item = (ch: string, count: number, minDist: number) => {
    for (let n = 0; n < count; n++) put(pick((x, y, i) => !nearDoor(x, y) && dist[i] >= minDist && farFromTaken(x, y, 3)), ch);
  };
  item('$', Math.round(area / 110), 3);
  item('M', Math.round(area / 120) + 1, 6);
  item('E', size === 'small' ? (r() < 0.4 ? 1 : 0) : 1 + (r() < 0.3 ? 1 : 0), 6);
  item('A', Math.round(area / 260), 10);

  return g.map((row) => row.join(''));
}
