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
- **Hive pods** keep spawning aliens until you destroy them. Green pods spawn drones; purple pods spawn acid spitters.
- **Keycards** open blast doors (one card per door).
- **Data chips** are worth points. Reach the **lift** to clear the deck.
- After deck 3 the decks repeat, but they're harder.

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
