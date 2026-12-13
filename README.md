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

- **100 decks.** The first three are hand-built; the other 97 are generated from the deck number, so every player gets the same ship. Decks run from small and cramped to huge, across ten colour-coded sections (crew quarters, hydroponics, reactor core, bridge and more) and four layouts (cabins, halls, a central spine, a ring).
- **Oxygen** drains slowly all the time, and faster when aliens hit you. Grab O2 tanks.
- **Each deck has one keycard.** The lift stays locked (red) until you've found it.
- **Blast doors** open when you hold against them for a moment (watch the ring fill). What's behind them stays dark until you open them: loot, or a hive. Opening them is optional unless the keycard or lift is behind one.
- **Hive pods** keep spawning aliens until you destroy them. Green pods spawn drones, purple pods spawn acid spitters, and from deck 12 red pods spawn armoured brutes.
- **Sealed rooms keep breeding.** Aliens build up behind closed doors and pour out when you open them. A door that shudders and thumps has a crowd waiting behind it.
- **Parts** come from salvage on the floor (2 each) and destroyed hive pods (1 each). Spend them in the **armoury** after each deck on damage, fire rate, spread shot, suit plating, an oxygen reserve and servo boots. Each level costs about 55% more than the last, so maxing everything takes most of the game.
- **The aliens adapt.** They get tougher, faster and more numerous with every deck and every upgrade you buy, and armoured red elites start to appear.
- **Checkpoints.** The game saves when you leave the armoury. If you die you can retry that deck, and the title screen offers to continue a saved run.
- Choose **Easy, Normal or Hard** on the title screen.

## Running it

```bash
npm install
npm run dev      # local server; open the "Network" URL on your phone (same Wi-Fi)
npm run build    # type-check, then build one self-contained dist/index.html
npm run check-levels   # validate all 100 decks (add --list for per-deck stats)
```

## Project layout

```
src/
  main.ts          game setup
  levels.ts        the three hand-built decks as text
  gen.ts           seeded generator for decks 4 to 100
  decks.ts         picks a hand-built or generated deck by number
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
3. Add more hero classes, boss decks, settings and a pause menu.
4. Wrap the web build with [Capacitor](https://capacitorjs.com) to produce an iOS app.
5. Apple Developer Program account, icons, screenshots, privacy policy, then TestFlight and review.
