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
  Object.assign(run, { level: 0, score: 0, o2: SKILLS[run.skill].o2, keys: 0, emps: 1, over: false });
  Object.assign(controls, { moveX: 0, moveY: 0, aimX: 0, aimY: 0, aiming: false, mouseDown: false, emp: false });
}
