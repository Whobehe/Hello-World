import Phaser from 'phaser';
import { makeTextures } from '../textures';
import { unlockAudio } from '../sfx';
import { resetRun, run } from '../state';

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
      .text(w / 2, h * 0.18, 'HULL BREACH', { fontFamily: FONT, fontSize: `${Math.min(56, w / 8)}px`, color: '#e9f6ff', fontStyle: '900' })
      .setOrigin(0.5)
      .setShadow(0, 0, '#2bb8ff', 18, true, true);
    this.tweens.add({ targets: title, alpha: 0.75, duration: 120, yoyo: true, repeat: -1, repeatDelay: 2600 });

    const story = this.add
      .text(w / 2, h * 0.18 + Math.min(56, w / 8) * 0.8, 'The starship Meridian has been boarded.\nFight deck by deck to the lift before your oxygen runs out.', {
        fontFamily: FONT,
        fontSize: '13px',
        color: '#9fb4c8',
        align: 'center',
        lineSpacing: 6,
        wordWrap: { width: Math.min(460, w - 40) },
      })
      .setOrigin(0.5, 0);

    const start = this.add
      .text(w / 2, story.y + story.height + 34, 'TAP TO START', { fontFamily: FONT, fontSize: '20px', color: '#24f0c8', fontStyle: '700' })
      .setOrigin(0.5);
    this.tweens.add({ targets: start, alpha: 0.3, duration: 700, yoyo: true, repeat: -1 });

    if (run.best > 0) {
      this.add.text(w / 2, start.y + 30, `Best ${run.best}`, { fontFamily: FONT, fontSize: '13px', color: '#ffe28a' }).setOrigin(0.5);
    }

    const legend = [
      ['o2', 'Oxygen'],
      ['keycard', 'Keycard'],
      ['emp', 'EMP'],
      ['chip', 'Data'],
      ['pod', 'Hive pod'],
    ];
    const gap = Math.min(86, (w - 20) / legend.length);
    legend.forEach(([key, label], i) => {
      const x = w / 2 + (i - (legend.length - 1) / 2) * gap;
      this.add.image(x, h * 0.86, key).setScale(key === 'pod' ? 0.7 : 1);
      this.add.text(x, h * 0.86 + 20, label, { fontFamily: FONT, fontSize: '10px', color: '#9fb4c8' }).setOrigin(0.5, 0);
    });

    this.input.once('pointerdown', () => {
      unlockAudio();
      resetRun();
      this.scene.start('game');
      this.scene.launch('ui');
    });
    this.input.keyboard?.once('keydown', () => this.input.emit('pointerdown'));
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
