import Phaser from 'phaser';
import { controls, run, resetRun, saveBest, SKILLS, UPGRADES, upgradeCost, saveCheckpoint, restoreCheckpoint, loadCheckpoint, clearCheckpoint, MAX_O2 } from '../state';
import { TOTAL_DECKS } from '../decks';
import { sfx, toggleMute } from '../sfx';

const STICK_R = 56;
const FONT = 'Orbitron, sans-serif';

interface Stick {
  id: number | null;
  bx: number;
  by: number;
  base: Phaser.GameObjects.Arc;
  knob: Phaser.GameObjects.Arc;
}

// Draws the HUD and turns touches, mouse and keyboard into `controls`.
export class UIScene extends Phaser.Scene {
  private bar!: Phaser.GameObjects.Graphics;
  private o2Text!: Phaser.GameObjects.Text;
  private scoreText!: Phaser.GameObjects.Text;
  private invText!: Phaser.GameObjects.Text;
  private toastText!: Phaser.GameObjects.Text;
  private hint!: Phaser.GameObjects.Text;
  private lowO2!: Phaser.GameObjects.Text;
  private alarm!: Phaser.GameObjects.Rectangle;
  private vignette!: Phaser.GameObjects.Image;
  private empBtn!: Phaser.GameObjects.Container;
  private autoBtn!: Phaser.GameObjects.Container;
  private muteBtn!: Phaser.GameObjects.Container;
  private move!: Stick;
  private aim!: Stick;
  private keys!: Record<string, Phaser.Input.Keyboard.Key>;
  private toastTimer?: Phaser.Time.TimerEvent;
  private armoury?: Phaser.GameObjects.Container;

  constructor() {
    super('ui');
  }

  create() {
    this.vignette = this.add.image(0, 0, 'vignette').setOrigin(0);
    this.alarm = this.add.rectangle(0, 0, 10, 10, 0xff0000, 0).setOrigin(0);

    this.add.rectangle(0, 0, 4000, 46, 0x05070b, 0.72).setOrigin(0);
    this.add.text(12, 9, 'O2', { fontFamily: FONT, fontSize: '13px', color: '#7fd4ff', fontStyle: '700' });
    this.bar = this.add.graphics();
    this.o2Text = this.add.text(0, 9, '', { fontFamily: FONT, fontSize: '13px', color: '#ffffff', fontStyle: '700' });
    this.invText = this.add.text(12, 28, '', { fontFamily: FONT, fontSize: '11px', color: '#c9d3df' });
    this.scoreText = this.add.text(0, 9, '', { fontFamily: FONT, fontSize: '15px', color: '#ffe28a', fontStyle: '700' }).setOrigin(1, 0);

    this.toastText = this.add
      .text(0, 70, '', { fontFamily: FONT, fontSize: '16px', color: '#ffffff', stroke: '#000', strokeThickness: 4, align: 'center' })
      .setOrigin(0.5, 0)
      .setAlpha(0);
    this.lowO2 = this.add
      .text(0, 0, 'LOW OXYGEN', { fontFamily: FONT, fontSize: '18px', color: '#ff5a5a', fontStyle: '700', stroke: '#000', strokeThickness: 4 })
      .setOrigin(0.5)
      .setVisible(false);

    const touch = this.sys.game.device.input.touch;
    this.hint = this.add
      .text(0, 0, touch ? 'Left thumb: move   ·   Right thumb: aim & fire' : 'WASD: move   ·   Mouse or arrows: fire   ·   Space: EMP', {
        fontFamily: FONT,
        fontSize: '12px',
        color: '#cfe8ff',
        stroke: '#000',
        strokeThickness: 3,
        align: 'center',
        wordWrap: { width: 320 },
      })
      .setOrigin(0.5, 1);
    this.time.delayedCall(7000, () => this.tweens.add({ targets: this.hint, alpha: 0, duration: 800 }));

    this.empBtn = this.button(30, 'EMP', 0x2f5bff, () => (controls.emp = true));
    this.autoBtn = this.button(22, 'AUTO', 0x1f8a6a, () => {
      run.autoFire = !run.autoFire;
      saveBest();
      this.toast(run.autoFire ? 'Auto-aim on' : 'Auto-aim off: use the right thumb to fire');
    });
    this.muteBtn = this.button(18, 'SND', 0x44505f, () => {
      const m = toggleMute();
      (this.muteBtn.getAt(1) as Phaser.GameObjects.Text).setText(m ? 'OFF' : 'SND');
    });

    this.move = this.makeStick(0x7fd4ff);
    this.aim = this.makeStick(0xff8a5a);

    this.input.addPointer(3);
    this.input.on('pointerdown', this.onDown, this);
    this.input.on('pointermove', this.onMove, this);
    this.input.on('pointerup', this.onUp, this);
    this.input.on('pointerupoutside', this.onUp, this);

    const kb = this.input.keyboard!;
    this.keys = kb.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT,SPACE') as Record<string, Phaser.Input.Keyboard.Key>;
    kb.on('keydown-SPACE', () => (controls.emp = true));

    this.game.events.on('toast', this.toast, this);
    this.game.events.on('gameover', this.showGameOver, this);
    this.game.events.on('armoury', this.showArmoury, this);
    this.game.events.on('victory', this.showVictory, this);
    this.events.once('shutdown', () => {
      this.game.events.off('toast', this.toast, this);
      this.game.events.off('gameover', this.showGameOver, this);
      this.game.events.off('armoury', this.showArmoury, this);
      this.game.events.off('victory', this.showVictory, this);
    });

    this.scale.on('resize', this.layout, this);
    this.layout();
  }

  private button(r: number, label: string, color: number, onTap: () => void) {
    const circle = this.add.circle(0, 0, r, color, 0.55).setStrokeStyle(2, 0xffffff, 0.6);
    const text = this.add.text(0, 0, label, { fontFamily: FONT, fontSize: r > 24 ? '12px' : '10px', color: '#fff', fontStyle: '700' }).setOrigin(0.5);
    const c = this.add.container(0, 0, [circle, text]);
    circle.setInteractive({ useHandCursor: true }).on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
      e.stopPropagation();
      onTap();
      this.tweens.add({ targets: c, scale: 0.88, duration: 70, yoyo: true });
    });
    return c;
  }

  private makeStick(color: number): Stick {
    return {
      id: null,
      bx: 0,
      by: 0,
      base: this.add.circle(0, 0, STICK_R, color, 0.12).setStrokeStyle(2, color, 0.5).setVisible(false),
      knob: this.add.circle(0, 0, 24, color, 0.45).setVisible(false),
    };
  }

  private layout() {
    const { width: w, height: h } = this.scale;
    this.vignette.setDisplaySize(w, h);
    this.alarm.setSize(w, h);
    this.scoreText.setX(w - 12);
    this.toastText.setX(w / 2);
    this.lowO2.setPosition(w / 2, h * 0.3);
    this.hint.setPosition(w / 2, h - 18);
    this.empBtn.setPosition(w - 44, 92);
    this.autoBtn.setPosition(w - 44, 150);
    this.muteBtn.setPosition(w - 44, 198);
  }

  // ---------- Input ----------

  private onDown(p: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) {
    if (over.length) return;
    if (run.over || this.armoury) return;
    if (!p.wasTouch) {
      controls.mouseDown = true;
      controls.mouseX = p.x;
      controls.mouseY = p.y;
      return;
    }
    const stick = p.x < this.scale.width / 2 ? this.move : this.aim;
    if (stick.id !== null) return;
    stick.id = p.id;
    stick.bx = p.x;
    stick.by = p.y;
    stick.base.setPosition(p.x, p.y).setVisible(true);
    stick.knob.setPosition(p.x, p.y).setVisible(true);
    this.tweens.add({ targets: this.hint, alpha: 0, duration: 400 });
  }

  private onMove(p: Phaser.Input.Pointer) {
    controls.mouseX = p.x;
    controls.mouseY = p.y;
    for (const s of [this.move, this.aim]) {
      if (s.id !== p.id) continue;
      let dx = p.x - s.bx;
      let dy = p.y - s.by;
      const len = Math.hypot(dx, dy);
      if (len > STICK_R) {
        // Let the base follow the thumb so the stick never "runs out".
        s.bx = p.x - (dx / len) * STICK_R;
        s.by = p.y - (dy / len) * STICK_R;
        dx = p.x - s.bx;
        dy = p.y - s.by;
        s.base.setPosition(s.bx, s.by);
      }
      s.knob.setPosition(s.bx + dx, s.by + dy);
      const v = Math.min(1, Math.hypot(dx, dy) / STICK_R);
      const ang = Math.atan2(dy, dx);
      if (s === this.move) {
        const m = v < 0.15 ? 0 : v;
        controls.moveX = Math.cos(ang) * m;
        controls.moveY = Math.sin(ang) * m;
      } else {
        controls.aiming = v > 0.3;
        controls.aimX = Math.cos(ang);
        controls.aimY = Math.sin(ang);
      }
    }
  }

  private onUp(p: Phaser.Input.Pointer) {
    if (!p.wasTouch) controls.mouseDown = false;
    for (const s of [this.move, this.aim]) {
      if (s.id !== p.id) continue;
      s.id = null;
      s.base.setVisible(false);
      s.knob.setVisible(false);
      if (s === this.move) controls.moveX = controls.moveY = 0;
      else controls.aiming = false;
    }
  }

  update(time: number) {
    const k = this.keys;
    if (this.move.id === null) {
      controls.moveX = (k.D.isDown ? 1 : 0) - (k.A.isDown ? 1 : 0);
      controls.moveY = (k.S.isDown ? 1 : 0) - (k.W.isDown ? 1 : 0);
    }
    if (this.aim.id === null) {
      const ax = (k.RIGHT.isDown ? 1 : 0) - (k.LEFT.isDown ? 1 : 0);
      const ay = (k.DOWN.isDown ? 1 : 0) - (k.UP.isDown ? 1 : 0);
      controls.aiming = !!(ax || ay);
      if (controls.aiming) {
        controls.aimX = ax;
        controls.aimY = ay;
      }
    }

    // HUD
    const o2 = Math.max(0, run.o2);
    const bw = Math.min(150, this.scale.width * 0.3);
    const low = o2 < 150 && !run.over;
    this.bar.clear();
    this.bar.fillStyle(0x1a2330).fillRect(40, 11, bw, 12);
    this.bar.fillStyle(low ? 0xff4a4a : o2 < 300 ? 0xffb02e : 0x34c8ff).fillRect(40, 11, bw * Math.min(1, o2 / SKILLS[run.skill].o2), 12);
    this.bar.lineStyle(1, 0x7fd4ff, 0.6).strokeRect(40.5, 11.5, bw, 12);
    this.o2Text.setText(String(Math.ceil(o2))).setX(48 + bw);
    this.scoreText.setText(String(run.score));
    this.invText.setText(`Parts ${run.parts}    EMP ${run.emps}    Keycard: ${run.keys > 0 ? 'found' : 'missing'}${this.scale.width < 600 ? '\n' : '    '}${run.deck}`);
    this.lowO2.setVisible(low && Math.floor(time / 400) % 2 === 0);
    this.alarm.setFillStyle(0xff0000, low ? 0.08 + 0.06 * Math.sin(time / 150) : 0);
    (this.empBtn.getAt(0) as Phaser.GameObjects.Arc).setFillStyle(0x2f5bff, run.emps > 0 ? 0.6 : 0.15);
    (this.autoBtn.getAt(0) as Phaser.GameObjects.Arc).setFillStyle(run.autoFire ? 0x1f8a6a : 0x44505f, 0.6);
  }

  private toast(msg: string) {
    this.toastText.setText(msg).setAlpha(1);
    this.toastTimer?.remove();
    this.tweens.killTweensOf(this.toastText);
    this.toastTimer = this.time.delayedCall(1800, () => this.tweens.add({ targets: this.toastText, alpha: 0, duration: 500 }));
  }

  private releaseSticks() {
    for (const st of [this.move, this.aim]) {
      st.id = null;
      st.base.setVisible(false);
      st.knob.setVisible(false);
    }
    Object.assign(controls, { moveX: 0, moveY: 0, aiming: false, mouseDown: false });
  }

  private txt(x: number, y: number, t: string, size: number, color: string, bold = false) {
    return this.add.text(x, y, t, { fontFamily: FONT, fontSize: `${size}px`, color, fontStyle: bold ? '700' : '400', align: 'center' });
  }

  /** A full-screen panel with a title, a message and a row of buttons. */
  private modal(title: string, color: string, body: string, buttons: [string, number, () => void][]) {
    this.armoury?.destroy();
    this.releaseSticks();
    const { width: w, height: h } = this.scale;
    const c = this.add.container(0, 0).setDepth(50);
    this.armoury = c;
    c.add(this.add.rectangle(0, 0, w, h, 0x05070b, 0.92).setOrigin(0).setInteractive());
    const t = this.txt(w / 2, 0, title, 24, color, true).setOrigin(0.5, 0);
    const b = this.txt(w / 2, 0, body, 14, '#d8e2ee').setOrigin(0.5, 0).setLineSpacing(8);
    const bw = Math.min(220, (w - 40) / buttons.length - 12);
    const total = t.height + 18 + b.height + 28 + 46;
    let y = Math.max(12, (h - total) / 2);
    t.setY(y);
    b.setY((y += t.height + 18));
    y += b.height + 28;
    c.add([t, b]);
    buttons.forEach(([label, fill, onTap], i) => {
      const x = w / 2 + (i - (buttons.length - 1) / 2) * (bw + 12);
      const r = this.add.rectangle(x, y, bw, 46, fill).setOrigin(0.5, 0).setInteractive({ useHandCursor: true });
      r.on('pointerdown', onTap);
      c.add([r, this.txt(x, y + 23, label, 14, '#ffffff', true).setOrigin(0.5)]);
    });
    c.setAlpha(0);
    this.tweens.add({ targets: c, alpha: 1, duration: 350 });
  }

  private closeModal() {
    this.armoury?.destroy();
    this.armoury = undefined;
  }

  /** Between decks: spend parts on upgrades, then continue. */
  private showArmoury() {
    this.armoury?.destroy();
    this.releaseSticks();
    const { width: w, height: h } = this.scale;
    const twoCols = w >= 640;
    const perCol = twoCols ? Math.ceil(UPGRADES.length / 2) : UPGRADES.length;
    const rowH = Phaser.Math.Clamp(Math.floor((h - 150) / perCol), 44, 64);
    const colW = twoCols ? Math.min(380, (w - 36) / 2) : Math.min(500, w - 24);
    const gridW = twoCols ? colW * 2 + 12 : colW;
    const gx = (w - gridW) / 2;
    const top = Math.max(6, (h - (82 + rowH * perCol + 54)) / 2);
    const c = this.add.container(0, 0).setDepth(50);
    this.armoury = c;
    c.add(this.add.rectangle(0, 0, w, h, 0x05070b, 0.95).setOrigin(0).setInteractive());
    c.add(this.txt(w / 2, top, 'ARMOURY', 22, '#24f0c8', true).setOrigin(0.5, 0));
    c.add(this.txt(w / 2, top + 30, `Deck ${run.level} of ${TOTAL_DECKS} cleared. The aliens adapt as you upgrade.`, 11, '#9fb4c8').setOrigin(0.5, 0));
    const partsT = this.txt(w / 2, top + 50, '', 15, '#ffe28a', true).setOrigin(0.5, 0);
    c.add(partsT);

    const refreshers: (() => void)[] = [];
    UPGRADES.forEach((u, i) => {
      const x0 = gx + (twoCols ? Math.floor(i / perCol) * (colW + 12) : 0);
      const y = top + 78 + (i % perCol) * rowH;
      const big = rowH > 54;
      c.add(this.add.rectangle(x0, y, colW, rowH - 6, 0x111a24).setOrigin(0).setStrokeStyle(1, 0x2a3a4d));
      c.add(this.txt(x0 + 10, y + (big ? 7 : 4), u.name, 13, '#ffffff', true).setOrigin(0, 0));
      c.add(this.txt(x0 + 10, y + (big ? 28 : 22), u.desc, 10, '#9fb4c8').setOrigin(0, 0));
      const pips = this.add.graphics();
      c.add(pips);
      const bw = 76;
      const btn = this.add.rectangle(x0 + colW - bw - 6, y + 5, bw, rowH - 16, 0x24f0c8).setOrigin(0).setInteractive({ useHandCursor: true });
      const btnT = this.txt(x0 + colW - bw / 2 - 6, y + (rowH - 6) / 2, '', 11, '#05070b', true).setOrigin(0.5);
      c.add([btn, btnT]);
      const refresh = () => {
        const lv = run.up[u.id];
        const cost = upgradeCost(lv);
        const maxed = lv >= u.max;
        const afford = !maxed && run.parts >= cost;
        pips.clear();
        const pw = Math.min(8, Math.floor(90 / u.max) - 2);
        for (let k = 0; k < u.max; k++) {
          pips.fillStyle(k < lv ? 0x24f0c8 : 0x2a3a4d).fillRect(x0 + colW - bw - 14 - (u.max - k) * (pw + 2), y + (rowH - 6) / 2 - 5, pw, 10);
        }
        btn.setFillStyle(maxed ? 0x2a3a4d : afford ? 0x24f0c8 : 0x3a4656);
        btnT.setText(maxed ? 'MAX' : `${cost} parts`).setColor(afford ? '#05070b' : '#c9d3df');
      };
      refreshers.push(refresh);
      btn.on('pointerdown', () => {
        const lv = run.up[u.id];
        const cost = upgradeCost(lv);
        if (lv >= u.max || run.parts < cost) return sfx.denied();
        run.parts -= cost;
        run.up[u.id]++;
        sfx.upgrade();
        this.tweens.add({ targets: btnT, scale: 1.2, duration: 80, yoyo: true });
        refreshAll();
      });
    });
    const refreshAll = () => {
      partsT.setText(`Parts: ${run.parts}`);
      refreshers.forEach((f) => f());
    };
    refreshAll();

    const cy = top + 78 + perCol * rowH + 2;
    const go = this.add.rectangle(w / 2, cy, Math.min(280, gridW), 44, 0x2f5bff).setOrigin(0.5, 0).setInteractive({ useHandCursor: true });
    c.add([go, this.txt(w / 2, cy + 22, `Continue to deck ${run.level + 1}`, 15, '#ffffff', true).setOrigin(0.5)]);
    go.on('pointerdown', () => {
      this.closeModal();
      run.o2 = Math.min(MAX_O2, run.o2 + 80 * run.up.tank);
      saveCheckpoint(); // a retry after dying starts here
      this.scene.get('game').scene.restart();
    });
    c.setAlpha(0);
    this.tweens.add({ targets: c, alpha: 1, duration: 300 });
  }

  private showGameOver() {
    const cp = loadCheckpoint();
    const canRetry = !!cp && cp.level === run.level;
    const body = `Died on deck ${run.level + 1} of ${TOTAL_DECKS} (${SKILLS[run.skill].name})\nScore ${run.score}    Best ${run.best}`;
    const buttons: [string, number, () => void][] = [];
    if (canRetry) buttons.push([`Retry deck ${run.level + 1}`, 0x1f8a6a, () => this.restartFrom(true)]);
    buttons.push(['New game', 0x2f5bff, () => this.restartFrom(false)]);
    this.modal('SUIT FAILURE', '#ff5a5a', body, buttons);
  }

  private showVictory() {
    clearCheckpoint();
    run.over = true;
    saveBest();
    this.modal(
      'SHIP RECLAIMED',
      '#24f0c8',
      `You fought through all ${TOTAL_DECKS} decks of the Meridian on ${SKILLS[run.skill].name}.\nFinal score ${run.score}    Best ${run.best}`,
      [['Title screen', 0x2f5bff, () => this.toTitle()]],
    );
  }

  private restartFrom(checkpoint: boolean) {
    this.closeModal();
    this.releaseSticks();
    if (!checkpoint || !restoreCheckpoint()) resetRun();
    this.scene.get('game').scene.restart();
  }

  private toTitle() {
    this.closeModal();
    this.scene.stop('game');
    this.scene.start('menu');
  }
}
