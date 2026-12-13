import Phaser from 'phaser';
import { getDeck, TOTAL_DECKS } from '../decks';
import { SECTIONS } from '../gen';
import { TILE } from '../textures';
import { sfx } from '../sfx';
import { controls, run, saveBest, MAX_O2, SKILLS, power } from '../state';

type Kind = 'drone' | 'spitter' | 'brute';
type Body = Phaser.Physics.Arcade.Body;

interface Alien extends Phaser.Physics.Arcade.Sprite {
  kind: Kind;
  hp: number;
  speed: number;
  nextHit: number;
  nextShot: number;
  nextLos: number;
  los: boolean;
  elite: boolean;
  /** While sealed in a dark room: the inside of the door it presses against. */
  doorX?: number;
  doorY?: number;
}

interface Pod extends Phaser.Physics.Arcade.Sprite {
  kind: Kind;
  hp: number;
  maxHp: number;
  nextSpawn: number;
  brood: Alien[];
}

const PLAYER_SPEED = 165;
const FIRE_DELAY = 140; // aiming yourself
const AUTO_FIRE_DELAY = 180; // auto-aim fires slower, so manual aim is worth learning
const BOLT_SPEED = 560;
const HACK_MS = 1500; // how long to hold against a blast door to override it
const SPREAD = [1, 2, 3, 4, 5]; // bolts per shot at each Spread shot level
const AUTO_RANGE = 230;

const ALIEN = {
  drone: { hp: 2, speed: 112, touch: 9, score: 10 },
  spitter: { hp: 4, speed: 76, touch: 12, score: 25 },
  brute: { hp: 10, speed: 62, touch: 24, score: 60 },
};
const POD = {
  N: { kind: 'drone' as Kind, hp: 8, every: 2400, tint: 0xffffff },
  S: { kind: 'spitter' as Kind, hp: 12, every: 4000, tint: 0xc9a0ff },
  B: { kind: 'brute' as Kind, hp: 18, every: 5500, tint: 0xffa070 },
};

export class GameScene extends Phaser.Scene {
  private player!: Phaser.Physics.Arcade.Sprite;
  private layer!: Phaser.Tilemaps.TilemapLayer;
  private doors!: Phaser.Physics.Arcade.StaticGroup;
  private pods!: Phaser.Physics.Arcade.StaticGroup;
  private aliens!: Phaser.Physics.Arcade.Group;
  private bolts!: Phaser.Physics.Arcade.Group;
  private acids!: Phaser.Physics.Arcade.Group;
  private pickups!: Phaser.Physics.Arcade.StaticGroup;
  private goo!: Phaser.GameObjects.Particles.ParticleEmitter;
  private sparks!: Phaser.GameObjects.Particles.ParticleEmitter;
  private lift!: Phaser.GameObjects.Image;
  private fog!: Phaser.GameObjects.Graphics;
  private hackRing!: Phaser.GameObjects.Graphics;

  private cols = 0;
  private rows = 0;
  private wall: boolean[] = [];
  private doorAt = new Map<number, Phaser.Physics.Arcade.Sprite>();
  private flow = new Int16Array(0);
  private playerTile = -1;
  private difficulty = 1;
  private nextShot = 0;
  private nextDenied = 0;
  private revealed = new Uint8Array(0);
  private hackIdx = -1;
  private hackMs = 0;
  private hackLast = 0;
  private hackTick = 0;
  private hpMult = 1;
  private eliteChance = 0;
  private spawnRate = 1;
  private podHpMult = 1;
  private speedMult = 1;
  private dmgMult = 1;
  private drain = 1;
  private cap = 40;
  private broodLimit = 5;
  private nextAlarm = 0;
  private nextThump = 0;
  private done = false;

  constructor() {
    super('game');
  }

  create() {
    const lvl = getDeck(run.level);
    // Aliens get tougher every deck AND as you upgrade, so the challenge keeps pace with you.
    const pw = power();
    const d = run.level;
    const mult = SKILLS[run.skill].mult;
    this.difficulty = (1 + d * 0.03 + pw * 0.02) * mult;
    this.spawnRate = Math.min(3.2, 1 + d * 0.02 + pw * 0.012) * mult;
    this.hpMult = 1 + d * 0.04 + pw * 0.08;
    this.podHpMult = (1 + d * 0.04 + pw * 0.08) * mult;
    this.speedMult = Math.min(1.45, 1 + d * 0.005 + pw * 0.006) * (0.92 + 0.08 * mult);
    this.dmgMult = (1 + d * 0.012) * mult;
    this.eliteChance = Math.min(0.45, pw * 0.012 + d * 0.004);
    this.drain = 1.4 * mult * (1 + d * 0.004);
    this.cap = Math.round(Math.min(90, 40 + d * 0.5 + pw));
    this.broodLimit = Math.round(Math.min(14, 5 + d * 0.08 + pw * 0.08) * mult);
    run.keys = 0; // each deck has its own lift keycard
    this.hackIdx = -1;
    this.done = false;
    this.physics.resume();
    this.doorAt.clear();
    this.playerTile = -1;
    run.deck = `Deck ${run.level + 1}/${TOTAL_DECKS}: ${lvl.name}`;

    this.rows = lvl.rows.length;
    this.cols = lvl.rows[0].length;
    this.wall = [];
    const data: number[][] = lvl.rows.map((row, y) =>
      [...row].map((c, x) => {
        const isWall = c === '#';
        this.wall[y * this.cols + x] = isWall;
        if (isWall) return Math.random() < 0.12 ? 3 : 2;
        return Math.random() < 0.07 ? 1 : 0;
      }),
    );

    const map = this.make.tilemap({ data, tileWidth: TILE, tileHeight: TILE });
    const tiles = map.addTilesetImage('tiles')!;
    this.layer = map.createLayer(0, tiles, 0, 0)!;
    this.layer.setCollision([2, 3]);
    const sec = SECTIONS[lvl.section];
    this.layer.forEachTile((t) => {
      t.tint = t.index >= 2 ? sec.wall : sec.floor;
    });
    const W = this.cols * TILE;
    const H = this.rows * TILE;
    this.physics.world.setBounds(0, 0, W, H);

    this.doors = this.physics.add.staticGroup();
    this.pods = this.physics.add.staticGroup();
    this.pickups = this.physics.add.staticGroup();
    this.aliens = this.physics.add.group();
    this.bolts = this.physics.add.group();
    this.acids = this.physics.add.group();

    let start = { x: TILE * 1.5, y: TILE * 1.5 };
    lvl.rows.forEach((row, y) =>
      [...row].forEach((c, x) => {
        const cx = x * TILE + TILE / 2;
        const cy = y * TILE + TILE / 2;
        switch (c) {
          case 'P':
            start = { x: cx, y: cy };
            break;
          case 'D': {
            const d = this.doors.create(cx, cy, 'door') as Phaser.Physics.Arcade.Sprite;
            this.doorAt.set(y * this.cols + x, d);
            break;
          }
          case 'N':
          case 'S':
          case 'B': {
            const spec = POD[c];
            const p = this.pods.create(cx, cy, 'pod') as Pod;
            p.kind = spec.kind;
            p.maxHp = p.hp = Math.round(spec.hp * this.podHpMult);
            p.nextSpawn = this.time.now + 800 + Math.random() * 1500;
            p.brood = [];
            if (spec.tint !== 0xffffff) p.setTint(spec.tint);
            (p.body as Phaser.Physics.Arcade.StaticBody).setCircle(15, 3, 3);
            this.tweens.add({ targets: p, scale: 1.08, duration: 600 + Math.random() * 300, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
            break;
          }
          case 'A':
            this.spawnAlien('drone', cx, cy);
            break;
          case 'K':
          case 'M':
          case 'E':
          case '$': {
            this.addPickup(c, cx, cy);
            break;
          }
          case 'X':
            this.lift = this.add.image(cx, cy, 'lift').setScale(0.75).setTint(0xff5050);
            this.tweens.add({ targets: this.lift, angle: 360, duration: 6000, repeat: -1 });
            break;
        }
      }),
    );

    this.player = this.physics.add.sprite(start.x, start.y, 'player').setDepth(5);
    const pb = this.player.body as Body;
    pb.setCircle(10, 6, 6);
    pb.pushable = false;
    this.player.setCollideWorldBounds(true);

    // Collisions
    this.physics.add.collider(this.player, this.layer);
    this.physics.add.collider(this.player, this.doors, (_p, d) => this.hackDoor(d as Phaser.Physics.Arcade.Sprite));
    this.physics.add.collider(this.player, this.pods);
    this.physics.add.collider(this.aliens, this.layer);
    this.physics.add.collider(this.aliens, this.doors);
    this.physics.add.collider(this.aliens, this.pods);
    this.physics.add.collider(this.aliens, this.aliens);
    this.physics.add.collider(this.player, this.aliens, (_p, a) => this.alienTouch(a as Alien));
    this.physics.add.collider(this.bolts, this.layer, (b) => this.boltSpark(b as Phaser.Physics.Arcade.Image));
    this.physics.add.collider(this.bolts, this.doors, (b) => this.boltSpark(b as Phaser.Physics.Arcade.Image));
    this.physics.add.overlap(this.bolts, this.aliens, (b, a) => this.hitAlien(b as Phaser.Physics.Arcade.Image, a as Alien));
    this.physics.add.overlap(this.bolts, this.pods, (b, p) => this.hitPod(b as Phaser.Physics.Arcade.Image, p as Pod));
    this.physics.add.collider(this.acids, this.layer, (a) => (a as Phaser.GameObjects.GameObject).destroy());
    this.physics.add.collider(this.acids, this.doors, (a) => (a as Phaser.GameObjects.GameObject).destroy());
    this.physics.add.overlap(this.player, this.acids, (_p, a) => {
      (a as Phaser.GameObjects.GameObject).destroy();
      this.hurt(16);
    });
    this.physics.add.overlap(this.player, this.pickups, (_p, i) => this.collect(i as Phaser.Physics.Arcade.Sprite));

    // Effects
    this.goo = this.add.particles(0, 0, 'px', {
      speed: { min: 40, max: 190 },
      lifespan: { min: 250, max: 550 },
      scale: { start: 1.5, end: 0 },
      tint: [0x8fe85a, 0x5fbf3a, 0xc6ff4a],
      emitting: false,
    }).setDepth(6);
    this.sparks = this.add.particles(0, 0, 'px', {
      speed: { min: 30, max: 120 },
      lifespan: 180,
      scale: { start: 0.8, end: 0 },
      tint: [0xbff4ff, 0x2bb8ff],
      emitting: false,
    }).setDepth(6);

    // Rooms behind closed blast doors stay dark until opened.
    this.fog = this.add.graphics().setDepth(8);
    this.hackRing = this.add.graphics().setDepth(9);
    this.revealed = new Uint8Array(this.cols * this.rows);
    this.reveal(this.tileIndex(start.x, start.y), false);

    const cam = this.cameras.main;
    cam.setBackgroundColor('#07090d');
    // Let the camera run a little past the hull so the marine never hides under the HUD or your thumbs.
    cam.setBounds(-TILE * 2, -TILE * 3, W + TILE * 4, H + TILE * 6);
    cam.startFollow(this.player, true, 0.15, 0.15);
    cam.setRoundPixels(true);
    this.fitZoom();
    this.scale.on('resize', this.fitZoom, this);
    this.events.once('shutdown', () => this.scale.off('resize', this.fitZoom, this));
    cam.fadeIn(400);

    this.computeFlow(true);
    this.game.events.emit('toast', run.deck);
    (window as any).__hb = this; // handy for automated play-testing
    (window as any).__run = run;
  }

  private fitZoom() {
    const { width, height } = this.scale;
    // Show roughly 9.5 tiles across the shorter side of the screen.
    this.cameras.main.setZoom(Phaser.Math.Clamp(Math.min(width, height) / (TILE * 9.5), 0.8, 3));
  }

  update(time: number, delta: number) {
    if (this.done) return;
    const dt = delta / 1000;

    // Oxygen slowly runs out: keep moving.
    run.o2 -= dt * this.drain;
    if (run.o2 < 150 && time > this.nextAlarm) {
      sfx.alarm();
      this.nextAlarm = time + 1000;
    }
    if (run.o2 <= 0) return this.die();

    // Movement
    const mv = new Phaser.Math.Vector2(controls.moveX, controls.moveY);
    if (mv.lengthSq() > 1) mv.normalize();
    const speed = PLAYER_SPEED * (1 + 0.06 * run.up.speed);
    this.player.setVelocity(mv.x * speed, mv.y * speed);

    // Aiming: stick/arrows, then mouse, then auto-aim at the nearest visible target.
    let aim: Phaser.Math.Vector2 | null = null;
    let auto = false;
    if (controls.aiming) {
      aim = new Phaser.Math.Vector2(controls.aimX, controls.aimY);
    } else if (controls.mouseDown) {
      const wp = this.cameras.main.getWorldPoint(controls.mouseX, controls.mouseY);
      aim = new Phaser.Math.Vector2(wp.x - this.player.x, wp.y - this.player.y);
    } else if (run.autoFire) {
      const t = this.nearestTarget();
      if (t) aim = new Phaser.Math.Vector2(t.x - this.player.x, t.y - this.player.y);
      auto = !!t;
    }
    if (aim && aim.lengthSq() > 0.0001) {
      aim.normalize();
      this.player.rotation = aim.angle();
      if (time > this.nextShot) {
        this.nextShot = time + (auto ? AUTO_FIRE_DELAY : FIRE_DELAY) * 0.88 ** run.up.rate;
        this.fire(aim);
      }
    } else if (mv.lengthSq() > 0.01) {
      this.player.rotation = mv.angle();
    }

    if (controls.emp) {
      controls.emp = false;
      this.useEmp();
    }

    // Bolts expire after a short flight.
    for (const b of this.bolts.getChildren() as Phaser.Physics.Arcade.Image[]) {
      if (time > b.getData('die')) b.destroy();
    }

    const pt = this.tileIndex(this.player.x, this.player.y);
    if (pt !== this.playerTile) {
      this.playerTile = pt;
      this.computeFlow();
    }

    this.updateAliens(time);
    this.updatePods(time);
    this.thumpDoors(time);

    // Stepping away from a blast door cancels the override.
    if (this.hackIdx >= 0 && time - this.hackLast > 150) {
      this.hackIdx = -1;
      this.hackMs = 0;
      this.hackRing.clear();
    }

    if (this.lift) {
      const d = Phaser.Math.Distance.Between(this.player.x, this.player.y, this.lift.x, this.lift.y);
      if (d < 18 && run.keys > 0) this.nextDeck();
      else if (d < 30 && run.keys <= 0 && time > this.nextDenied) {
        this.nextDenied = time + 2000;
        sfx.denied();
        this.game.events.emit('toast', "Lift locked: find this deck's keycard");
      }
    }
  }

  // ---------- Player actions ----------

  private fire(dir: Phaser.Math.Vector2) {
    const n = SPREAD[run.up.spread];
    const dmg = 1 + run.up.dmg * 0.4;
    const fan = n >= 5 ? 0.13 : 0.11; // radians between bolts
    for (let i = 0; i < n; i++) {
      const ang = dir.angle() + (i - (n - 1) / 2) * fan;
      const vx = Math.cos(ang);
      const vy = Math.sin(ang);
      const b = this.bolts.create(this.player.x + vx * 16, this.player.y + vy * 16, 'bolt') as Phaser.Physics.Arcade.Image;
      b.setRotation(ang).setDepth(4);
      if (run.up.dmg > 0) b.setScale(1 + Math.min(run.up.dmg, 8) * 0.06).setTint(run.up.dmg >= 7 ? 0xff9ad2 : run.up.dmg >= 3 ? 0xd2a8ff : 0xffffff);
      (b.body as Body).setSize(8, 8).setVelocity(vx * BOLT_SPEED, vy * BOLT_SPEED);
      b.setData('die', this.time.now + 700);
      b.setData('dmg', dmg);
    }
    sfx.shoot();
  }

  private boltSpark(b: Phaser.Physics.Arcade.Image) {
    this.sparks.explode(5, b.x, b.y);
    b.destroy();
  }

  private nearestTarget() {
    let best: Phaser.GameObjects.Sprite | null = null;
    let bestD = AUTO_RANGE;
    const check = (o: Phaser.GameObjects.Sprite) => {
      const d = Phaser.Math.Distance.Between(this.player.x, this.player.y, o.x, o.y);
      if (d < bestD && this.hasLos(this.player.x, this.player.y, o.x, o.y)) {
        best = o;
        bestD = d;
      }
    };
    (this.aliens.getChildren() as Alien[]).forEach(check);
    // Hive pods only get auto-targeted when no alien is in range.
    if (!best) (this.pods.getChildren() as Pod[]).forEach(check);
    return best as Phaser.GameObjects.Sprite | null;
  }

  /** Called every frame the player pushes against a blast door: fills the override ring. */
  private hackDoor(door: Phaser.Physics.Arcade.Sprite) {
    const now = this.time.now;
    const idx = [...this.doorAt].find(([, d]) => d === door)?.[0];
    if (idx === undefined) return;
    if (this.hackIdx < 0 || now - this.hackLast > 150) {
      this.hackIdx = idx;
      this.hackMs = 0;
      if (run.level === 0) this.game.events.emit('toast', 'Overriding blast door: hold position');
    }
    this.hackMs += now - this.hackLast > 150 ? 0 : now - this.hackLast;
    this.hackLast = now;
    if (now > this.hackTick) {
      this.hackTick = now + 220;
      sfx.tick();
    }
    const t = Math.min(1, this.hackMs / HACK_MS);
    const d = this.doorAt.get(this.hackIdx) ?? door;
    this.hackRing.clear();
    this.hackRing.lineStyle(6, 0x000000, 0.6).strokeCircle(d.x, d.y, 18);
    this.hackRing.lineStyle(4, 0x24f0c8, 1).beginPath();
    this.hackRing.arc(d.x, d.y, 18, -Math.PI / 2, -Math.PI / 2 + t * Math.PI * 2);
    this.hackRing.strokePath();
    if (t >= 1) {
      this.hackRing.clear();
      this.hackIdx = -1;
      this.openDoors(idx);
    }
  }

  private openDoors(startIdx: number) {
    sfx.door();
    // Open every door tile joined to this one.
    const queue = [startIdx];
    const seen = new Set(queue);
    while (queue.length) {
      const i = queue.shift()!;
      const d = this.doorAt.get(i)!;
      this.doorAt.delete(i);
      (d.body as Phaser.Physics.Arcade.StaticBody).enable = false;
      this.tweens.add({ targets: d, scaleY: 0, alpha: 0, duration: 350, onComplete: () => d.destroy() });
      const x = i % this.cols;
      for (const n of [i - this.cols, i + this.cols, x > 0 ? i - 1 : -1, x < this.cols - 1 ? i + 1 : -1]) {
        if (n >= 0 && this.doorAt.has(n) && !seen.has(n)) {
          seen.add(n);
          queue.push(n);
        }
      }
    }
    this.reveal(startIdx, true);
    this.computeFlow(true);
  }

  /** Light up every tile reachable from `from` without passing a closed door. */
  private reveal(from: number, animate: boolean) {
    const wasHidden = Array.from({ length: this.revealed.length }, (_, i) => this.hidden(i));
    const queue = [from];
    this.revealed[from] = 1;
    for (let qi = 0; qi < queue.length; qi++) {
      const i = queue[qi];
      const x = i % this.cols;
      for (const n of [i - this.cols, i + this.cols, x > 0 ? i - 1 : -1, x < this.cols - 1 ? i + 1 : -1]) {
        if (n >= 0 && n < this.revealed.length && !this.revealed[n] && this.open(n)) {
          this.revealed[n] = 1;
          queue.push(n);
        }
      }
    }
    this.drawFog();
    if (!animate) return;
    // Fade the newly opened room in.
    const fade = this.add.graphics().setDepth(8).fillStyle(0x05070b, 1);
    wasHidden.forEach((h, i) => h && !this.hidden(i) && fade.fillRect((i % this.cols) * TILE, Math.floor(i / this.cols) * TILE, TILE, TILE));
    this.tweens.add({ targets: fade, alpha: 0, duration: 700, onComplete: () => fade.destroy() });
  }

  private hidden(i: number) {
    if (this.doorAt.has(i)) return false;
    if (!this.wall[i]) return !this.revealed[i];
    // A wall shows once any floor next to it has been seen.
    const x = i % this.cols;
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx;
        const n = i + dx + dy * this.cols;
        if (nx >= 0 && nx < this.cols && n >= 0 && n < this.wall.length && !this.wall[n] && this.revealed[n]) return false;
      }
    return true;
  }

  private drawFog() {
    this.fog.clear().fillStyle(0x05070b, 1);
    for (let i = 0; i < this.revealed.length; i++) {
      if (this.hidden(i)) this.fog.fillRect((i % this.cols) * TILE, Math.floor(i / this.cols) * TILE, TILE, TILE);
    }
  }

  private addPickup(type: string, x: number, y: number) {
    const key = { K: 'keycard', M: 'o2', E: 'emp', $: 'chip', p: 'chip' }[type]!;
    const item = this.pickups.create(x, y, key) as Phaser.Physics.Arcade.Sprite;
    if (type === 'p') item.setScale(0.7);
    item.setData('type', type);
    this.tweens.add({ targets: item, scale: item.scale * 1.15, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    return item;
  }

  /**
   * Safety net: if the player can't reach the lift, holds no keycard and can't
   * reach one, give them a keycard close by so a deck can never become unwinnable.
   */
  private preventSoftLock() {
    if (this.done || run.keys > 0) return;
    const start = this.tileIndex(this.player.x, this.player.y);
    const liftTile = this.lift ? this.tileIndex(this.lift.x, this.lift.y) : -1;
    const keyTiles = new Set(
      (this.pickups.getChildren() as Phaser.Physics.Arcade.Sprite[])
        .filter((p) => p.getData('type') === 'K')
        .map((p) => this.tileIndex(p.x, p.y)),
    );
    const seen = new Set([start]);
    const queue = [start];
    const near: number[] = [];
    for (let qi = 0; qi < queue.length; qi++) {
      const i = queue[qi];
      if (i === liftTile || keyTiles.has(i)) return;
      const d = Math.abs((i % this.cols) - (start % this.cols)) + Math.abs(Math.floor(i / this.cols) - Math.floor(start / this.cols));
      if (d >= 2 && d <= 4) near.push(i);
      const x = i % this.cols;
      for (const n of [i - this.cols, i + this.cols, x > 0 ? i - 1 : -1, x < this.cols - 1 ? i + 1 : -1]) {
        if (n >= 0 && n < this.wall.length && !seen.has(n) && this.open(n)) {
          seen.add(n);
          queue.push(n);
        }
      }
    }
    const spot = near.length ? Phaser.Utils.Array.GetRandom(near) : start;
    const item = this.addPickup('K', (spot % this.cols) * TILE + TILE / 2, Math.floor(spot / this.cols) * TILE + TILE / 2);
    sfx.key();
    this.game.events.emit('toast', 'Emergency keycard dispensed');
  }

  private collect(item: Phaser.Physics.Arcade.Sprite) {
    const type = item.getData('type') as string;
    let label = '';
    if (type === 'K') {
      run.keys++;
      label = 'Lift keycard';
      sfx.key();
      this.lift?.clearTint();
      this.game.events.emit('toast', 'Keycard found: head for the lift');
    } else if (type === 'M') {
      run.o2 = Math.min(MAX_O2, run.o2 + 140);
      label = '+140 O2';
      sfx.pickup();
    } else if (type === 'E') {
      run.emps++;
      label = 'EMP charge';
      sfx.pickup();
    } else {
      const n = type === 'p' ? 1 : 2;
      run.parts += n;
      run.score += 50 * n;
      label = `+${n} part${n > 1 ? 's' : ''}`;
      sfx.pickup();
    }
    this.floatText(item.x, item.y, label, '#ffe28a');
    item.destroy();
  }

  private useEmp() {
    if (run.emps <= 0) {
      sfx.denied();
      return;
    }
    run.emps--;
    sfx.emp();
    const cam = this.cameras.main;
    cam.flash(250, 120, 170, 255);
    cam.shake(250, 0.01);
    const ring = this.add.image(this.player.x, this.player.y, 'ring').setTint(0x7fa8ff).setDepth(7).setScale(0.2);
    this.tweens.add({ targets: ring, scale: 9, alpha: 0, duration: 550, onComplete: () => ring.destroy() });
    const view = new Phaser.Geom.Rectangle(cam.worldView.x - 40, cam.worldView.y - 40, cam.worldView.width + 80, cam.worldView.height + 80);
    for (const a of [...this.aliens.getChildren()] as Alien[]) if (view.contains(a.x, a.y)) this.killAlien(a);
    for (const p of [...this.pods.getChildren()] as Pod[]) if (view.contains(p.x, p.y)) this.damagePod(p, 6);
  }

  private hurt(amount: number) {
    if (this.done) return;
    run.o2 -= Math.round(amount * this.dmgMult * (1 - 0.08 * run.up.armor));
    sfx.hurt();
    this.player.setTint(0xff5050);
    this.time.delayedCall(120, () => this.player.clearTint());
    this.cameras.main.shake(80, 0.004);
    if (run.o2 <= 0) this.die();
  }

  private die() {
    if (this.done) return;
    this.done = true;
    run.o2 = 0;
    run.over = true;
    saveBest();
    sfx.die();
    this.player.setVelocity(0, 0).setTint(0xff3030);
    this.physics.pause();
    this.tweens.add({ targets: this.player, angle: this.player.angle + 540, scale: 0.2, alpha: 0.3, duration: 1200 });
    this.time.delayedCall(1300, () => this.game.events.emit('gameover'));
  }

  private nextDeck() {
    this.done = true;
    run.score += 500;
    sfx.lift();
    this.physics.pause();
    this.floatText(this.player.x, this.player.y - 10, 'Deck clear +500', '#24f0c8');
    this.tweens.add({ targets: this.player, scale: 0.3, alpha: 0, angle: 360, duration: 700 });
    this.cameras.main.fadeOut(900, 0, 0, 0);
    this.cameras.main.once('camerafadeoutcomplete', () => {
      run.level++;
      saveBest();
      // After the last deck the ship is yours; otherwise the UI shows the armoury and restarts this scene.
      this.game.events.emit(run.level >= TOTAL_DECKS ? 'victory' : 'armoury');
    });
  }

  // ---------- Aliens ----------

  private spawnAlien(kind: Kind, x: number, y: number) {
    const a = this.aliens.create(x, y, kind) as Alien;
    const spec = ALIEN[kind];
    a.kind = kind;
    a.elite = Math.random() < this.eliteChance;
    a.hp = spec.hp * this.hpMult * (a.elite ? 2.5 : 1);
    a.speed = spec.speed * (0.9 + Math.random() * 0.2) * this.speedMult * (a.elite ? 1.15 : 1);
    a.nextHit = 0;
    a.nextShot = this.time.now + 1000 + Math.random() * 1500;
    a.nextLos = 0;
    a.los = false;
    a.setDepth(3);
    const body = a.body as Body;
    if (kind === 'drone') body.setCircle(10, 4, 4);
    else if (kind === 'spitter') body.setCircle(12, 4, 4);
    else body.setCircle(15, 5, 5);
    if (a.elite) a.setTint(0xff6b5a);
    a.setScale(0.2);
    this.tweens.add({ targets: a, scale: a.elite ? 1.2 : 1, duration: 250 });
    return a;
  }

  private updateAliens(time: number) {
    const px = this.player.x;
    const py = this.player.y;
    for (const a of this.aliens.getChildren() as Alien[]) {
      const dist = Phaser.Math.Distance.Between(a.x, a.y, px, py);
      const ti = this.tileIndex(a.x, a.y);
      const steps = this.flow[ti];
      if (steps < 0 && !this.revealed[ti]) {
        this.crowdDoor(a, time);
        continue;
      }
      if (steps < 0 || steps > 24) {
        a.setVelocity(0, 0);
        continue;
      }
      if (time > a.nextLos) {
        a.nextLos = time + 250 + Math.random() * 100;
        a.los = dist < 420 && this.hasLos(a.x, a.y, px, py);
      }

      let tx = px;
      let ty = py;
      if (!(a.los && dist < TILE * 3)) {
        const next = this.nextStep(ti);
        if (next >= 0) {
          tx = (next % this.cols) * TILE + TILE / 2;
          ty = Math.floor(next / this.cols) * TILE + TILE / 2;
        }
      }

      if (a.kind === 'spitter' && a.los && dist < 280) {
        a.setVelocity(0, 0);
        a.rotation = Phaser.Math.Angle.Between(a.x, a.y, px, py);
        if (time > a.nextShot) {
          a.nextShot = time + (1500 + Math.random() * 800) / Math.min(2.5, this.spawnRate);
          this.spit(a);
        }
        continue;
      }
      const ang = Phaser.Math.Angle.Between(a.x, a.y, tx, ty);
      a.setVelocity(Math.cos(ang) * a.speed, Math.sin(ang) * a.speed);
      a.rotation = ang;
    }
  }

  private spit(a: Alien) {
    const ang = Phaser.Math.Angle.Between(a.x, a.y, this.player.x, this.player.y);
    const s = this.acids.create(a.x + Math.cos(ang) * 14, a.y + Math.sin(ang) * 14, 'acid') as Phaser.Physics.Arcade.Image;
    (s.body as Body).setCircle(4, 2, 2).setVelocity(Math.cos(ang) * 270, Math.sin(ang) * 270);
    s.setDepth(4);
    this.time.delayedCall(2500, () => s.active && s.destroy());
    sfx.spit();
  }

  private alienTouch(a: Alien) {
    const now = this.time.now;
    if (now < a.nextHit) return;
    a.nextHit = now + 600;
    this.hurt(ALIEN[a.kind].touch * (a.elite ? 1.5 : 1));
  }

  private hitAlien(b: Phaser.Physics.Arcade.Image, a: Alien) {
    if (!b.active || !a.active) return;
    const dmg = b.getData('dmg') ?? 1;
    b.destroy();
    a.hp -= dmg;
    sfx.hit();
    if (a.hp <= 0) return this.killAlien(a);
    a.setTintFill(0xffffff);
    this.time.delayedCall(60, () => a.active && (a.elite ? a.setTint(0xff6b5a) : a.clearTint()));
  }

  private killAlien(a: Alien) {
    if (!a.active) return;
    run.score += ALIEN[a.kind].score * (a.elite ? 2 : 1);
    this.goo.explode(a.kind === 'drone' ? 12 : a.kind === 'brute' ? 30 : 20, a.x, a.y);
    sfx.splat();
    a.destroy();
  }

  // ---------- Hive pods ----------

  private updatePods(time: number) {
    const cap = this.cap;
    const count = this.aliens.countActive();
    // Pods in sealed rooms keep breeding, up to a limit per pod, so opening a door can unleash a swarm.
    const broodLimit = p0BroodLimit(this.broodLimit, count);
    for (const p of this.pods.getChildren() as Pod[]) {
      if (time < p.nextSpawn) continue;
      const sealed = !this.revealed[this.tileIndex(p.x, p.y)];
      const base = p.kind === 'drone' ? POD.N.every : p.kind === 'spitter' ? POD.S.every : POD.B.every;
      p.nextSpawn = time + (base / this.spawnRate) * (0.8 + Math.random() * 0.4);
      if (sealed) {
        p.brood = p.brood.filter((a) => a.active);
        if (p.brood.length >= broodLimit) continue;
      } else {
        const near = Phaser.Math.Distance.Between(p.x, p.y, this.player.x, this.player.y) < 600;
        if (!near || count >= cap) continue;
      }
      const tx = Math.floor(p.x / TILE);
      const ty = Math.floor(p.y / TILE);
      const spots: number[][] = [];
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const i = (ty + dy) * this.cols + tx + dx;
          if ((dx || dy) && !this.wall[i] && !this.doorAt.has(i)) spots.push([tx + dx, ty + dy]);
        }
      if (!spots.length) continue;
      const [sx, sy] = Phaser.Utils.Array.GetRandom(spots);
      const a = this.spawnAlien(p.kind, sx * TILE + TILE / 2, sy * TILE + TILE / 2);
      if (sealed) p.brood.push(a);
    }
  }

  /** A sealed alien shuffles towards the nearest blast door of its room and waits there. */
  private crowdDoor(a: Alien, time: number) {
    if (a.doorX === undefined) {
      a.doorX = a.x;
      a.doorY = a.y;
      const start = this.tileIndex(a.x, a.y);
      const seen = new Set([start]);
      const queue = [start];
      search: for (let qi = 0; qi < queue.length; qi++) {
        const i = queue[qi];
        const x = i % this.cols;
        for (const n of [i - this.cols, i + this.cols, x > 0 ? i - 1 : -1, x < this.cols - 1 ? i + 1 : -1]) {
          if (n < 0 || n >= this.wall.length || seen.has(n)) continue;
          seen.add(n);
          if (this.doorAt.has(n)) {
            a.doorX = (i % this.cols) * TILE + TILE / 2 + (Math.random() - 0.5) * 20;
            a.doorY = Math.floor(i / this.cols) * TILE + TILE / 2 + (Math.random() - 0.5) * 20;
            break search;
          }
          if (this.open(n)) queue.push(n);
        }
      }
    }
    const d = Phaser.Math.Distance.Between(a.x, a.y, a.doorX, a.doorY!);
    if (d < 20) {
      // Restless milling at the door.
      const ang = time / 300 + a.x;
      a.setVelocity(Math.cos(ang) * 20, Math.sin(ang) * 20);
      return;
    }
    const ang = Phaser.Math.Angle.Between(a.x, a.y, a.doorX, a.doorY!);
    a.setVelocity(Math.cos(ang) * a.speed * 0.4, Math.sin(ang) * a.speed * 0.4);
    a.rotation = ang;
  }

  /** Doors with a crowd behind them shudder and thump when you're close: a warning, not a lock. */
  private thumpDoors(time: number) {
    if (time < this.nextThump) return;
    this.nextThump = time + 900 + Math.random() * 600;
    const near = (o: { x: number; y: number }, r: number) => Phaser.Math.Distance.Between(o.x, o.y, this.player.x, this.player.y) < r;
    const sealed = (this.aliens.getChildren() as Alien[]).filter((a) => !this.revealed[this.tileIndex(a.x, a.y)]);
    for (const d of this.doorAt.values()) {
      if (!near(d, TILE * 7)) continue;
      const crowd = sealed.filter((a) => Phaser.Math.Distance.Between(a.x, a.y, d.x, d.y) < TILE * 2).length;
      if (crowd < 3) continue;
      this.tweens.add({ targets: d, x: d.x + 2, duration: 40, yoyo: true, repeat: 2 });
      sfx.thump();
      return;
    }
  }

  private hitPod(b: Phaser.Physics.Arcade.Image, p: Pod) {
    if (!b.active || !p.active) return;
    this.sparks.explode(4, b.x, b.y);
    const dmg = b.getData('dmg') ?? 1;
    b.destroy();
    this.damagePod(p, dmg);
  }

  private damagePod(p: Pod, amount: number) {
    p.hp -= amount;
    sfx.hit();
    if (p.hp <= 0) {
      run.score += 100;
      sfx.podDie();
      this.goo.explode(40, p.x, p.y);
      this.cameras.main.shake(150, 0.006);
      this.floatText(p.x, p.y, '+100', '#c6ff4a');
      const drop = this.addPickup('p', p.x, p.y);
      this.tweens.add({ targets: drop, y: p.y - 6, duration: 200, yoyo: true });
      p.destroy();
      return;
    }
    p.setTintFill(0xffffff);
    this.time.delayedCall(60, () => {
      if (!p.active) return;
      p.clearTint();
      // Pods darken as they take damage.
      const shade = Math.round(120 + 135 * (p.hp / p.maxHp));
      const base = p.kind === 'spitter' ? POD.S.tint : p.kind === 'brute' ? POD.B.tint : 0xffffff;
      const c = Phaser.Display.Color.IntegerToColor(base);
      p.setTint(Phaser.Display.Color.GetColor((c.red * shade) / 255, (c.green * shade) / 255, (c.blue * shade) / 255));
    });
  }

  // ---------- Grid helpers ----------

  private tileIndex(x: number, y: number) {
    const tx = Phaser.Math.Clamp(Math.floor(x / TILE), 0, this.cols - 1);
    const ty = Phaser.Math.Clamp(Math.floor(y / TILE), 0, this.rows - 1);
    return ty * this.cols + tx;
  }

  private open(i: number) {
    return !this.wall[i] && !this.doorAt.has(i);
  }

  /** Breadth-first distance from the player to every tile, so aliens can path around walls. */
  private computeFlow(force = false) {
    const n = this.cols * this.rows;
    if (force || this.flow.length !== n) this.flow = new Int16Array(n);
    this.flow.fill(-1);
    const start = this.tileIndex(this.player.x, this.player.y);
    this.flow[start] = 0;
    const queue = [start];
    for (let qi = 0; qi < queue.length; qi++) {
      const i = queue[qi];
      const d = this.flow[i];
      if (d >= 30) continue;
      const x = i % this.cols;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx;
        if (nx < 0 || nx >= this.cols) continue;
        const ni = i + dx + dy * this.cols;
        if (ni < 0 || ni >= n || this.flow[ni] >= 0 || !this.open(ni)) continue;
        this.flow[ni] = d + 1;
        queue.push(ni);
      }
    }
  }

  /** The neighbouring tile that is one step closer to the player (diagonals allowed when not cutting a corner). */
  private nextStep(i: number) {
    const x = i % this.cols;
    let best = -1;
    let bestD = this.flow[i];
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const nx = x + dx;
        if (nx < 0 || nx >= this.cols) continue;
        const ni = i + dx + dy * this.cols;
        const d = this.flow[ni];
        if (d < 0 || d >= bestD) continue;
        if (dx && dy && (!this.open(i + dx) || !this.open(i + dy * this.cols))) continue;
        // Prefer diagonals on ties by requiring strictly better distance.
        best = ni;
        bestD = d;
      }
    return best;
  }

  private hasLos(x1: number, y1: number, x2: number, y2: number) {
    const dist = Phaser.Math.Distance.Between(x1, y1, x2, y2);
    const steps = Math.ceil(dist / 10);
    for (let s = 1; s < steps; s++) {
      const t = s / steps;
      if (!this.open(this.tileIndex(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t))) return false;
    }
    return true;
  }

  private floatText(x: number, y: number, text: string, color: string) {
    const t = this.add
      .text(x, y, text, { fontFamily: 'Orbitron, sans-serif', fontSize: '12px', color, stroke: '#000', strokeThickness: 3 })
      .setOrigin(0.5)
      .setDepth(9);
    this.tweens.add({ targets: t, y: y - 26, alpha: 0, duration: 900, onComplete: () => t.destroy() });
  }
}

/** Sealed broods stop growing once the whole deck is crowded, to keep big decks smooth. */
function p0BroodLimit(limit: number, aliveNow: number) {
  return aliveNow >= 130 ? 0 : limit;
}
