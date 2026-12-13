// State shared between the scenes: what the player is pressing, and the current run.

export const controls = {
  moveX: 0,
  moveY: 0,
  aimX: 0,
  aimY: 0,
  aiming: false, // aim stick or arrow keys held
  mouseDown: false,
  mouseX: 0,
  mouseY: 0,
  emp: false, // one-shot: set by UI, consumed by the game
};

// Difficulty choices. `mult` scales alien speed, damage, spawn rate, pod toughness and oxygen drain.
export const SKILLS = [
  { name: 'Easy', mult: 0.78, o2: 850 },
  { name: 'Normal', mult: 1, o2: 720 },
  { name: 'Hard', mult: 1.3, o2: 650 },
];
export const START_O2 = 720;

// Armoury upgrades, bought with parts between decks.
// Costs climb steeply, so maxing everything takes roughly half the ship.
export type UpgradeId = 'dmg' | 'rate' | 'spread' | 'armor' | 'tank' | 'speed';
export const UPGRADES: { id: UpgradeId; name: string; desc: string; max: number }[] = [
  { id: 'dmg', name: 'Plasma damage', desc: '+40% damage per bolt', max: 10 },
  { id: 'rate', name: 'Fire rate', desc: 'Shoot 12% faster', max: 8 },
  { id: 'spread', name: 'Spread shot', desc: 'One more bolt in the fan', max: 4 },
  { id: 'armor', name: 'Suit plating', desc: 'Take 8% less damage', max: 6 },
  { id: 'tank', name: 'O2 reserve', desc: '+80 oxygen at each new deck', max: 6 },
  { id: 'speed', name: 'Servo boots', desc: 'Move 6% faster', max: 5 },
];
const NO_UPGRADES = (): Record<UpgradeId, number> => ({ dmg: 0, rate: 0, spread: 0, armor: 0, tank: 0, speed: 0 });
export const upgradeCost = (level: number) => Math.round(6 * 1.55 ** level);
/** Total upgrade levels bought: the aliens scale with this. */
export const power = () => Object.values(run.up).reduce((a, b) => a + b, 0);
export const MAX_O2 = 999;

export const run = {
  level: 0,
  score: 0,
  o2: START_O2,
  keys: 0,
  emps: 1,
  deck: '',
  autoFire: true,
  best: 0,
  over: false,
  skill: 1,
  parts: 0,
  up: NO_UPGRADES(),
};

const BEST_KEY = 'hull-breach-best';
try {
  run.best = Number(localStorage.getItem(BEST_KEY)) || 0;
  run.autoFire = localStorage.getItem('hull-breach-auto') !== '0';
  const saved = localStorage.getItem('hull-breach-skill');
  const sk = saved === null ? NaN : Number(saved);
  if (sk >= 0 && sk < SKILLS.length) run.skill = sk;
} catch {
  /* storage unavailable */
}

export function saveBest() {
  if (run.score > run.best) run.best = run.score;
  try {
    localStorage.setItem(BEST_KEY, String(run.best));
    localStorage.setItem('hull-breach-auto', run.autoFire ? '1' : '0');
    localStorage.setItem('hull-breach-skill', String(run.skill));
  } catch {
    /* storage unavailable */
  }
}

export function resetRun() {
  Object.assign(run, { level: 0, score: 0, o2: SKILLS[run.skill].o2, keys: 0, emps: 1, over: false, parts: 0 });
  run.up = NO_UPGRADES();
  clearCheckpoint();
  Object.assign(controls, { moveX: 0, moveY: 0, aimX: 0, aimY: 0, aiming: false, mouseDown: false, emp: false });
}

// ---------- Checkpoints: saved as you leave each armoury, so a 100-deck run can be resumed ----------

const CP_KEY = 'hull-breach-checkpoint';
interface Checkpoint {
  level: number;
  score: number;
  parts: number;
  emps: number;
  o2: number;
  skill: number;
  up: Record<UpgradeId, number>;
}

export function saveCheckpoint() {
  const cp: Checkpoint = { level: run.level, score: run.score, parts: run.parts, emps: run.emps, o2: run.o2, skill: run.skill, up: { ...run.up } };
  try {
    localStorage.setItem(CP_KEY, JSON.stringify(cp));
  } catch {
    /* storage unavailable */
  }
}

export function loadCheckpoint(): Checkpoint | null {
  try {
    const raw = localStorage.getItem(CP_KEY);
    if (!raw) return null;
    const cp = JSON.parse(raw) as Checkpoint;
    return typeof cp.level === 'number' ? cp : null;
  } catch {
    return null;
  }
}

export function clearCheckpoint() {
  try {
    localStorage.removeItem(CP_KEY);
  } catch {
    /* storage unavailable */
  }
}

/** Put the run back to the start of the checkpointed deck. Returns false if there's none. */
export function restoreCheckpoint() {
  const cp = loadCheckpoint();
  if (!cp) return false;
  Object.assign(run, { level: cp.level, score: cp.score, parts: cp.parts, emps: cp.emps, skill: cp.skill, keys: 0, over: false });
  run.up = { ...NO_UPGRADES(), ...cp.up };
  // Don't restart a deck nearly out of air.
  run.o2 = Math.max(cp.o2, SKILLS[cp.skill].o2 * 0.6);
  Object.assign(controls, { moveX: 0, moveY: 0, aimX: 0, aimY: 0, aiming: false, mouseDown: false, emp: false });
  return true;
}
