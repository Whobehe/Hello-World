import Phaser from 'phaser';
import { makeTextures } from '../textures';
import { unlockAudio } from '../sfx';
import { resetRun, run, saveBest, SKILLS, loadCheckpoint, restoreCheckpoint } from '../state';
import { TOTAL_DECKS } from '../decks';

const FONT = 'Orbitron, sans-serif';

export class MenuScene extends Phaser.Scene {
  private stars: Phaser.GameObjects.Arc[] = [];

  constructor() {
    super('menu');
  }

  create() {
    if (!this.textures.exists('tiles')) makeTextures(this);
    const { width: w, height: h } = this.scale;
    this.cameras.main.setBackgroundColor('#05070b');

    // Drifting starfield seen through the ship's viewport.
    const stars = Array.from({ length: 90 }, () =>
      this.add.circle(Math.random() * w, Math.random() * h, Math.random() * 1.4 + 0.3, 0xffffff, Math.random() * 0.7 + 0.2),
    );
    this.stars = stars;

    // A few aliens scuttling past.
    for (let i = 0; i < 5; i++) {
      const kind = i % 3 === 0 ? 'spitter' : 'drone';
      const a = this.add.image(-40 - i * 90, h * (0.66 + (i % 3) * 0.06), kind).setAngle(0).setAlpha(0.8);
      this.tweens.add({ targets: a, x: w + 60, duration: 6000 + i * 700, repeat: -1, delay: i * 400 });
    }

    const title = this.add
      .text(w / 2, h * 0.18, 'HULL BREACH', { fontFamily: FONT, fontSize: `${Math.min(56, w / 10.5)}px`, color: '#e9f6ff', fontStyle: '900' })
      .setOrigin(0.5)
      .setShadow(0, 0, '#2bb8ff', 18, true, true);
    this.tweens.add({ targets: title, alpha: 0.75, duration: 120, yoyo: true, repeat: -1, repeatDelay: 2600 });

    const story = this.add
      .text(w / 2, h * 0.18 + Math.min(56, w / 10.5) * 0.8, 'The starship Meridian has been boarded.\nFight deck by deck to the lift before your oxygen runs out.', {
        fontFamily: FONT,
        fontSize: '13px',
        color: '#9fb4c8',
        align: 'center',
        lineSpacing: 6,
        wordWrap: { width: Math.min(460, w - 40) },
      })
      .setOrigin(0.5, 0);

    // Difficulty picker
    const rowY = story.y + story.height + 30;
    const opts = SKILLS.map((sk, i) => {
      const t = this.add
        .text(w / 2 + (i - 1) * 104, rowY, sk.name, { fontFamily: FONT, fontSize: '15px', color: '#fff', fontStyle: '700', padding: { x: 12, y: 8 } })
        .setOrigin(0.5)
        .setInteractive({ useHandCursor: true });
      t.on('pointerdown', () => {
        run.skill = i;
        saveBest();
        paint();
      });
      return t;
    });
    const paint = () =>
      opts.forEach((t, i) =>
        t.setColor(i === run.skill ? '#05070b' : '#9fb4c8').setBackgroundColor(i === run.skill ? '#24f0c8' : 'rgba(255,255,255,0.06)'),
      );
    paint();

    const cp = loadCheckpoint();
    const begin = (fromCheckpoint: boolean) => {
      if (started) return;
      started = true;
      unlockAudio();
      if (!fromCheckpoint || !restoreCheckpoint()) resetRun();
      this.scene.start('game');
      this.scene.launch('ui');
    };
    let started = false;
    let start: Phaser.GameObjects.Text;
    if (cp) {
      // A saved run: offer to continue it or start over.
      const mk = (x: number, label: string, fill: string, onTap: () => void) =>
        this.add
          .text(x, rowY + 50, label, { fontFamily: FONT, fontSize: '15px', color: '#05070b', fontStyle: '700', backgroundColor: fill, padding: { x: 14, y: 10 } })
          .setOrigin(0.5)
          .setInteractive({ useHandCursor: true })
          .on('pointerdown', onTap);
      start = mk(w / 2 - 92, `Continue deck ${cp.level + 1}`, '#24f0c8', () => begin(true));
      mk(w / 2 + 92, 'New game', '#9fb4c8', () => begin(false));
      this.add
        .text(w / 2, rowY + 84, `Saved run: ${SKILLS[cp.skill].name}, deck ${cp.level + 1} of ${TOTAL_DECKS}` + (run.best > 0 ? `   ·   Best ${run.best}` : ''), { fontFamily: FONT, fontSize: '11px', color: '#9fb4c8' })
        .setOrigin(0.5);
    } else {
      start = this.add
        .text(w / 2, rowY + 46, 'TAP TO START', { fontFamily: FONT, fontSize: '20px', color: '#24f0c8', fontStyle: '700' })
        .setOrigin(0.5);
      this.tweens.add({ targets: start, alpha: 0.3, duration: 700, yoyo: true, repeat: -1 });
    }

    if (run.best > 0 && !cp) {
      this.add.text(w / 2, start.y + 30, `Best ${run.best}`, { fontFamily: FONT, fontSize: '13px', color: '#ffe28a' }).setOrigin(0.5);
    }

    const legend = [
      ['o2', 'Oxygen'],
      ['keycard', 'Lift key'],
      ['emp', 'EMP'],
      ['chip', 'Parts'],
      ['pod', 'Hive pod'],
      ['brute', 'Brute'],
    ];
    const gap = Math.min(86, (w - 20) / legend.length);
    legend.forEach(([key, label], i) => {
      const x = w / 2 + (i - (legend.length - 1) / 2) * gap;
      this.add.image(x, h * 0.86, key).setScale(key === 'pod' ? 0.7 : 1);
      this.add.text(x, h * 0.86 + 20, label, { fontFamily: FONT, fontSize: '10px', color: '#9fb4c8' }).setOrigin(0.5, 0);
    });

    // With no saved run, tapping anywhere starts; with one, use the buttons.
    this.input.on('pointerdown', (_p: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) => {
      if (!over.length && !cp) begin(false);
    });
    this.input.keyboard?.once('keydown', () => begin(!!cp));
    const onResize = () => this.scene.restart();
    this.scale.once('resize', onResize);
    this.events.once('shutdown', () => this.scale.off('resize', onResize));
  }

  update(_t: number, dt: number) {
    for (const s of this.stars) {
      s.x -= (dt / 1000) * 30 * s.radius;
      if (s.x < 0) s.x += this.scale.width;
    }
  }
}
