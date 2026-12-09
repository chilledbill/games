# Wind Ninja

A browser 2D beat 'em up prototype. You are a wind mage/ninja. You do not hit enemies: you move them with
**Gust** (push), **Updraft** (lift), **Pull**, and **Dodge**, and let walls, spikes, barrels and other
enemies do the damage.

No build step. Plain ES modules, so it runs as-is on GitHub Pages.

## Run it locally

ES modules do not load from `file://`, so serve the folder:

```
cd wind-ninja
python -m http.server 8000      # or: npm run serve
```

Open http://localhost:8000. Start in a mode with the page address: `#lab`, `#fight`, `#b`, `#c`
(default is test fight A).

Controls: move WASD or arrows, Gust J, Updraft K, Pull L, Dodge I, U switches UI style. Touch buttons
appear on phones. The SLIDERS button shows the tuning panel.

## Tests

```
npm test                                  # fast logic tests (node --test, Node 18+)
node tests/replay/replay.mjs check        # full-game replay against a saved recording (needs Playwright)
```

`npm test` checks rules one at a time: config, combat damage, abilities, every enemy type, physics,
spikes, barrels and arrows. The replay check plays scripted fights in a browser and compares positions,
health, states and a hash of the screen with `tests/replay/golden.json`. That recording came from the
single-file version before the refactor. Only run `record` after a change in behaviour you intended.

## Folder structure

```
index.html            page markup, loads style.css and src/main.js
style.css             all styles
assets/               images (ui/, scenery/)
classic/              frozen copy of the older pre-painted-UI build, do not edit
docs/                 design briefs and reference art
tests/                node tests; replay/ holds the browser replay check
src/
  main.js             wiring and the frame loop
  config/             Balance.js (all tuning numbers), Stages.js (test arenas)
  core/               GameState (shared state), Game (modes + per-frame update), Input, Audio, MathUtil
  entities/           Player, Enemy base class, Thug/Brute/Monk/Archer, EnemyTypes constants, EnemyRegistry
  abilities/          Gust, Updraft, Pull, Dodge, Targeting
  systems/            Combat (damage, launch), Physics, AttackCoordinator, Hazards, Spikes, Wind, Cloth, Ambient, Effects
  rendering/          Renderer, Sprites, Scenery, HazardView, Effects, HUD, Canvas
  tools/              TuningPanel (the sliders)
```

## Architecture

Layers only import downwards, with no circular imports:

1. **config, core leaves** (Balance, Stages, MathUtil, EnemyTypes): data and tiny helpers.
2. **core/GameState**: the single shared `game` object (player, enemies, barrels, spikes, arrows, stats).
3. **entities, systems**: rules and behaviour. These never touch the canvas.
4. **abilities**: the player's wind moves. They use systems; systems do not import them.
5. **rendering**: reads `game` and draws. Nothing in the simulation depends on it.
6. **main.js**: connects input, simulation and rendering.

`game` is a deliberate singleton: one game at a time, easy to find. Tests reset it with `resetGame`.

Coordinates: `x` across, `y` depth lane (the belt), `z` height off the ground. The scene is 320x180 pixels
drawn to a hidden canvas, then scaled up to the visible one. The painted UI is drawn at screen resolution.

## Game loop

`main.js` runs `requestAnimationFrame`. Each frame:

1. `updateGame(dt)` in `core/Game.js`: advance time and hit-stop, update the player, the attack
   coordinator (only one enemy attacks at a time), each enemy (AI then physics), hazards (barrels, arrows,
   spikes), cloth, leaves and scenery, then chain and win/lose bookkeeping.
2. `draw()` in `rendering/Renderer.js`: scenery, shadows, sprites sorted by depth, effects, HUD.

`dt` is capped by `MAX_FRAME_TIME`, so a slow tab never skips through a wall.

## Where config lives

`src/config/Balance.js`:

- `BALANCE`: fixed numbers grouped by topic (player, dodge, gust, updraft, pull, physics, collision,
  enemies, hazards). Each has a unit comment (px, px/s, seconds).
- `TUNING_GROUPS`: the slider definitions (label, range, default, step). The panel is built from this.
- `tuning`: the live slider values gameplay reads. Moving a slider writes to this same object, and it is
  saved to localStorage under `windlab`. The UI style is saved separately under `windui`.

`src/config/Stages.js`: the test arenas and the fight-mode starting enemies.

## How to add an enemy

1. Add an `ENEMY_TYPE_*` id in `entities/EnemyTypes.js` (and a helper like `isBrute` if code needs to ask).
2. Create `entities/MyEnemy.js` extending `Enemy`. Override `think` / `thinkSpecial` for behaviour. Look at
   `Brute.js` (simplest) or `Thug.js`.
3. Register it in `ENEMY_CLASSES` in `entities/EnemyRegistry.js`.
4. Add its health and mass to `BALANCE.enemies`, and any attack numbers as a new group there.
5. Add a sprite in `rendering/Sprites.js` and handle it in `rendering/Renderer.js`.
6. Put it in a test arena (`config/Stages.js`) and add a test in `tests/enemies.test.js`.

## How to add a wind ability

1. Create `abilities/MyWind.js` exporting a `castMyWind()` that checks `game.player.canAct` and a cooldown,
   then calls `addWind` (systems/Wind.js) for the visuals and `launch` / `hurt` (systems/Combat.js) for effects.
2. Add a cooldown field in `entities/Player.js` and tick it in `update`.
3. Put its numbers in `BALANCE` and, if you want sliders, `TUNING_GROUPS`.
4. Bind a key and touch button in `main.js` (`bindControls`) and `core/Input.js`.
5. Add a test in `tests/abilities.test.js`.

## How to add a hazard

1. Add its state to `GameState` and its rules in `systems/Hazards.js` (or a new file in `systems/`),
   called from `updateHazards`.
2. Draw it in `rendering/HazardView.js`.
3. If wind should move it, see how barrels react in `abilities/Gust.js`.
4. Add numbers to `BALANCE.hazards`, a test in `tests/hazards.test.js`, and place it in a test arena.

## How to add a test arena

1. In `config/Stages.js`, add an entry to `TEST_FIGHTS` with `name`, `foes`, `spikes` and `barrels`
   (formats are in the comment above it).
2. Add a mode button in `index.html` (`data-m="D"`) and a start-hash entry in `main.js` if wanted.
3. Check `isTestMode` in `core/GameState.js` treats the letter as a test mode.
4. Run `npm test` and the replay check (record a new golden if you added a mode to it).
