import Phaser from 'phaser';

export const TILE = 32;

// All art is drawn in code for now, so the prototype needs no image files.
// Each texture can later be replaced by a real sprite sheet with the same key.
export function makeTextures(scene: Phaser.Scene) {
  const g = scene.make.graphics({}, false);
  const tex = (key: string, w: number, h: number, draw: () => void) => {
    g.clear();
    draw();
    g.generateTexture(key, w, h);
  };

  // Tileset: 0 floor, 1 floor with vent, 2 hull wall, 3 wall with light strip.
  tex('tiles', TILE * 4, TILE, () => {
    const floor = (ox: number, vent: boolean) => {
      g.fillStyle(0x0f141b).fillRect(ox, 0, TILE, TILE);
      g.fillStyle(0x161d27).fillRect(ox + 1, 1, TILE - 2, TILE - 2);
      g.lineStyle(1, 0x222b38).strokeRect(ox + 0.5, 0.5, TILE - 1, TILE - 1);
      g.fillStyle(0x2a3546);
      [[4, 4], [TILE - 5, 4], [4, TILE - 5], [TILE - 5, TILE - 5]].forEach(([x, y]) => g.fillRect(ox + x - 1, y - 1, 2, 2));
      if (vent) {
        g.fillStyle(0x121820).fillRect(ox + 8, 8, 16, 16);
        g.fillStyle(0x2b3747);
        for (let i = 0; i < 4; i++) g.fillRect(ox + 9, 10 + i * 4, 14, 1);
      }
    };
    floor(0, false);
    floor(TILE, true);
    const wall = (ox: number, lit: boolean) => {
      g.fillStyle(0x7a8699).fillRect(ox, 0, TILE, TILE);
      g.fillStyle(0x97a3b5).fillRect(ox, 0, TILE, 4);
      g.fillStyle(0x4b5465).fillRect(ox, TILE - 7, TILE, 7);
      g.fillStyle(0x323946).fillRect(ox, TILE - 2, TILE, 2);
      g.lineStyle(1, 0x3a4250).strokeRect(ox + 0.5, 0.5, TILE - 1, TILE - 1);
      g.fillStyle(0x5d6779).fillRect(ox + 3, 11, TILE - 6, 2);
      g.fillStyle(0x5d6779).fillCircle(ox + 5, 6, 1.2).fillCircle(ox + TILE - 5, 6, 1.2);
      if (lit) {
        g.fillStyle(0xff3b3b).fillRect(ox + 10, 17, 12, 3);
        g.fillStyle(0xff9a8a).fillRect(ox + 13, 18, 6, 1);
      }
    };
    wall(TILE * 2, false);
    wall(TILE * 3, true);
  });

  tex('door', TILE, TILE, () => {
    g.fillStyle(0xf2b705).fillRect(0, 0, TILE, TILE);
    g.lineStyle(5, 0x1a1a1a);
    for (let i = -TILE; i < TILE * 2; i += 11) g.lineBetween(i, TILE, i + TILE, 0);
    g.fillStyle(0x1a1a1a).fillRect(0, 0, TILE, 3).fillRect(0, TILE - 3, TILE, 3);
    g.lineStyle(2, 0x111111).strokeRect(1, 1, TILE - 2, TILE - 2);
  });

  tex('player', 32, 32, () => {
    g.fillStyle(0x000000, 0.35).fillEllipse(16, 18, 26, 22);
    g.fillStyle(0x30343c).fillRect(18, 13, 14, 6); // rifle
    g.fillStyle(0x55ddff).fillRect(29, 14, 3, 4);
    g.fillStyle(0xd4d8de).fillCircle(14, 16, 11); // armour
    g.fillStyle(0xe8612c).fillRect(6, 9, 6, 14); // backpack
    g.fillStyle(0x9aa3ae).fillCircle(15, 16, 7); // helmet
    g.fillStyle(0x34e0ff).fillRect(17, 12, 5, 8); // visor
    g.fillStyle(0xbff6ff).fillRect(19, 13, 2, 3);
  });

  tex('drone', 28, 28, () => {
    g.lineStyle(2, 0x2e6b2a);
    [[-1, -1], [1, -1], [-1, 1], [1, 1], [-1, 0], [1, 0]].forEach(([sx, sy]) =>
      g.lineBetween(14, 14, 14 + sx * 13, 14 + sy * 11 + (sy === 0 ? 0 : sy * 2)));
    g.fillStyle(0x5fbf3a).fillEllipse(14, 14, 18, 14);
    g.fillStyle(0x8fe85a).fillEllipse(16, 12, 8, 5);
    g.fillStyle(0xff2e63).fillCircle(21, 11, 2).fillCircle(21, 17, 2);
  });

  tex('spitter', 32, 32, () => {
    g.fillStyle(0x3a1d52).fillEllipse(16, 16, 28, 24);
    g.fillStyle(0x7d3cb5).fillEllipse(15, 16, 24, 20);
    g.fillStyle(0xb7ff3c).fillCircle(9, 10, 4).fillCircle(9, 22, 4).fillCircle(6, 16, 3);
    g.fillStyle(0xe4ff9a).fillCircle(8, 9, 1.5).fillCircle(8, 21, 1.5);
    g.fillStyle(0x1b0b29).fillCircle(26, 16, 4);
    g.fillStyle(0xffd23c).fillCircle(21, 12, 2).fillCircle(21, 20, 2);
  });

  // Brute: a hulking armoured alien that soaks up fire and hits hard.
  tex('brute', 40, 40, () => {
    g.fillStyle(0x000000, 0.35).fillEllipse(20, 23, 38, 30);
    g.fillStyle(0x4a1f12).fillEllipse(19, 20, 36, 32);
    g.fillStyle(0x8a3a1c).fillEllipse(17, 20, 28, 26);
    g.fillStyle(0xc4642c);
    [[11, 9], [11, 31], [6, 20]].forEach(([x, y]) => g.fillEllipse(x, y, 10, 8)); // armour plates
    g.fillStyle(0x2a0f08).fillRect(27, 8, 10, 6).fillRect(27, 26, 10, 6); // claws
    g.fillStyle(0xffe14a).fillCircle(29, 16, 2.5).fillCircle(29, 24, 2.5);
  });

  tex('pod', 36, 36, () => {
    g.fillStyle(0x000000, 0.35).fillEllipse(18, 22, 34, 22);
    g.fillStyle(0x4b1e3f).fillEllipse(18, 18, 34, 32);
    g.fillStyle(0x7a2e5f).fillEllipse(18, 17, 28, 26);
    g.fillStyle(0xa8437e).fillEllipse(15, 13, 12, 9);
    g.lineStyle(2, 0x2c0f24);
    g.lineBetween(18, 4, 18, 31).lineBetween(6, 12, 30, 24).lineBetween(6, 24, 30, 12);
    g.fillStyle(0xc6ff4a).fillCircle(18, 18, 5);
    g.fillStyle(0xf4ffc9).fillCircle(17, 17, 2);
  });

  tex('bolt', 14, 6, () => {
    g.fillStyle(0x2bb8ff, 0.5).fillEllipse(7, 3, 14, 6);
    g.fillStyle(0xbff4ff).fillEllipse(8, 3, 9, 3);
  });

  tex('acid', 12, 12, () => {
    g.fillStyle(0x8dff2e, 0.45).fillCircle(6, 6, 6);
    g.fillStyle(0xd8ff7a).fillCircle(6, 6, 3.5);
  });

  tex('keycard', 22, 16, () => {
    g.fillStyle(0xff8a1f).fillRoundedRect(0, 0, 22, 16, 3);
    g.fillStyle(0xffd2a1).fillRect(3, 3, 8, 6);
    g.fillStyle(0x6b3500).fillRect(3, 11, 16, 2);
  });

  tex('o2', 18, 24, () => {
    g.fillStyle(0xe8edf2).fillRoundedRect(1, 3, 16, 21, 5);
    g.fillStyle(0x8a96a3).fillRect(6, 0, 6, 4);
    g.fillStyle(0x2f80ed).fillRect(1, 10, 16, 7);
    g.fillStyle(0xffffff).fillRect(4, 12, 10, 3);
  });

  tex('emp', 20, 20, () => {
    g.fillStyle(0x1e2a5a).fillCircle(10, 10, 10);
    g.fillStyle(0x4f7cff).fillCircle(10, 10, 7);
    g.fillStyle(0xd6e2ff).fillTriangle(11, 3, 6, 11, 10, 11).fillTriangle(10, 9, 14, 9, 9, 17);
  });

  tex('chip', 18, 18, () => {
    g.fillStyle(0xd9a400);
    for (let i = 0; i < 4; i++) {
      g.fillRect(3 + i * 4, 0, 2, 18);
      g.fillRect(0, 3 + i * 4, 18, 2);
    }
    g.fillStyle(0x10331f).fillRect(3, 3, 12, 12);
    g.fillStyle(0x3cffb0).fillRect(6, 6, 6, 6);
  });

  tex('lift', 64, 64, () => {
    g.fillStyle(0x0d2a2a).fillCircle(32, 32, 30);
    g.lineStyle(3, 0x24f0c8).strokeCircle(32, 32, 27);
    g.lineStyle(2, 0x24f0c8, 0.5).strokeCircle(32, 32, 19);
    g.fillStyle(0x24f0c8);
    for (let a = 0; a < 6; a++) {
      const r = (a / 6) * Math.PI * 2;
      g.fillCircle(32 + Math.cos(r) * 23, 32 + Math.sin(r) * 23, 2.5);
    }
    g.fillTriangle(32, 20, 24, 32, 40, 32).fillRect(29, 32, 6, 10);
  });

  tex('px', 4, 4, () => g.fillStyle(0xffffff).fillRect(0, 0, 4, 4));

  tex('ring', 64, 64, () => g.lineStyle(4, 0xffffff).strokeCircle(32, 32, 29));

  g.destroy();

  // Soft dark edges around the screen, drawn with a canvas gradient.
  if (!scene.textures.exists('vignette')) {
    const c = scene.textures.createCanvas('vignette', 256, 256)!;
    const ctx = c.getContext();
    const grad = ctx.createRadialGradient(128, 128, 60, 128, 128, 182);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, 'rgba(0,0,0,0.78)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
    c.refresh();
  }
}
