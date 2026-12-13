# Hull Breach

A top-down sci-fi action game for phones, built with [Phaser 3](https://phaser.io) and TypeScript.
The starship *Meridian* has been boarded by aliens. Fight deck by deck to the lift before your suit's oxygen runs out.

## How to play

| | Touch | Keyboard / mouse |
|---|---|---|
| Move | Left thumb (anywhere on the left half) | WASD |
| Aim & fire | Right thumb (anywhere on the right half) | Arrow keys or hold the mouse button |
| EMP (clears the screen) | EMP button | Space |
| Auto-aim on/off | AUTO button | AUTO button |

- **Oxygen** drains slowly all the time, and faster when aliens hit you. Grab O2 tanks.
- **Each deck has one keycard.** The lift stays locked (red) until you've found it.
- **Blast doors** open when you hold against them for a moment (watch the ring fill). What's behind them stays dark until you open them: loot, or a hive. Opening them is optional unless the keycard or lift is behind one.
- **Hive pods** keep spawning aliens until you destroy them. Green pods spawn drones; purple pods spawn acid spitters.
- **Sealed rooms keep breeding.** Aliens build up behind closed doors and pour out when you open them. A door that shudders and thumps has a crowd waiting behind it.
- **Parts** come from salvage on the floor (2 each) and destroyed hive pods (1 each). Spend them in the **armoury** after each deck on damage, fire rate, spread shot and suit plating.
- **The aliens adapt.** The more you upgrade, the tougher they get, and armoured red elites start to appear.
- Choose **Easy, Normal or Hard** on the title screen.

## Running it

```bash
npm install
npm run dev      # local server; open the "Network" URL on your phone (same Wi-Fi)
npm run build    # type-check, then build one self-contained dist/index.html
npm run check-levels   # validate the deck layouts in src/levels.ts
```

## Project layout

```
src/
  main.ts          game setup
  levels.ts        deck maps as text (edit these to design levels)
  textures.ts      placeholder art drawn in code (swap for real sprites later)
  sfx.ts           placeholder synthesised sound effects
  state.ts         score, oxygen, inventory, controls
  scenes/Menu.ts   title screen
  scenes/Game.ts   gameplay: player, aliens, pods, doors, pickups
  scenes/UI.ts     HUD, virtual thumb sticks, buttons, game over
```

## Road to the App Store

1. Make the core loop fun (tune speeds, damage, oxygen drain, level design).
2. Replace placeholder art and sound with real assets.
3. Add more hero classes, more decks, saving, settings and a pause menu.
4. Wrap the web build with [Capacitor](https://capacitorjs.com) to produce an iOS app.
5. Apple Developer Program account, icons, screenshots, privacy policy, then TestFlight and review.
