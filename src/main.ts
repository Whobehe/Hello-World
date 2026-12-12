import Phaser from 'phaser';
import { MenuScene } from './scenes/Menu';
import { GameScene } from './scenes/Game';
import { UIScene } from './scenes/UI';

function start() {
  document.getElementById('loading')?.remove();
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    backgroundColor: '#05070b',
    scale: { mode: Phaser.Scale.RESIZE, width: '100%', height: '100%' },
    physics: { default: 'arcade', arcade: { debug: false } },
    input: { activePointers: 4 },
    scene: [MenuScene, GameScene, UIScene],
  });
  // Phone browsers resize the visible area when toolbars show/hide or the phone rotates.
  const refresh = () => setTimeout(() => game.scale.refresh(), 50);
  window.visualViewport?.addEventListener('resize', refresh);
  window.addEventListener('orientationchange', refresh);
}

// Wait briefly for the display font so text renders in it from the first frame.
const fontReady = document.fonts
  ? Promise.all([document.fonts.load('700 20px Orbitron'), document.fonts.load('900 40px Orbitron')])
  : Promise.resolve();
Promise.race([fontReady, new Promise((r) => setTimeout(r, 2000))]).finally(start);
