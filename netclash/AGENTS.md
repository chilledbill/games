# Working on Netclash

Keep the static entry point functional at a nested GitHub Pages path. Use relative imports with explicit extensions, native modules, and the existing Three.js r128 renderer. Keep changes within the prototype's scope. Add a component or attack shape when a concrete mechanic needs it.

## Where changes belong

| Directory under `src/` | Responsibility |
| --- | --- |
| `core/` | `Game` owns an encounter. `app.js` wires its inputs and outputs to the browser frame loop. |
| `entities/`, `components/` | Entity ownership and hooks, transform, health, velocity, impulse and collider data. |
| `player/` | Controller, movement priorities, independent sword, dash and burst modules, player hit reactions. |
| `enemies/definitions/` | Per-type identity, behavior factory and exportable balance data. |
| `enemies/behaviors/` | Per-type decisions and the shared combat state machine. |
| `enemies/` | Registry, instance factory, receiver and locomotion with steering and separation. |
| `combat/` | Shape queries, attack execution, projectile flight and damage resolution. |
| `config/`, `world/` | Player and encounter tuning, arena bounds, pillars, spawn placement and collision. |
| `rendering/` | Three.js scene, models, camera, telegraphs and transient effects. |
| `lab/` | Lab state, encounter actions, the parameter table and JSON import and export. No browser globals. |
| `input/`, `audio/`, `ui/` | Device mappings, sound, menus, HUD and browser controls. |

## Ownership and update order

Use `entity.attach(name, component)` to install a fresh component under a unique slot. The component is available as `entity[name]`. A component can be plain data or implement any of these hooks.

| Hook | Timing |
| --- | --- |
| `init(owner)` | Once on attach, after its slot is assigned. Attach prerequisites first. |
| `update(owner, game, dt)` | Once per entity update, in attachment order. Time is in seconds. |
| `destroy(owner)` | Once on destruction, in reverse attachment order. Release owned resources here. |

`Game` owns the player, enemies and projectiles. `reset()` destroys them and starts a fresh encounter. Enemy death removes the entity immediately. Projectile flight or burst marks shots destroyed and the game removes them during the projectile phase. Destruction is idempotent. Views own their meshes and dispose them when an entity disappears or the encounter resets.

1. The browser clamps frame time to 33 ms, polls the controller and samples movement and attack hold. Input edges dispatch semantic actions, including during hitstop.
2. Hitstop freezes simulation and transient effects. While playing, update the player with real frame time. The controller ticks timers, handles buffered sword input, chooses dash, sword lunge or free movement, integrates impulses, and resolves arena collision.
3. If the wave delay expires in an empty arena, spawn the configured encounter. Each enemy brain runs before its locomotion component. Locomotion consumes this frame's desired velocity, adds knockback, resolves enemy separation, and collides against scenery and the player.
4. Advance shots, including shots released this tick, and prune expired ones. Perfect dash scales enemy and projectile time to 30 percent.
5. Advance eligible effects, synchronize actor and warning views, update camera and HUD, then schedule the next frame. `Game.tick(dt, movement, held)` can run without any browser globals.

Each encounter reads balance values from `game.tuning` (a copy made by `config/tuning.js`) and geometry from `game.arena`. Read them from `game`, not from the config modules, so lab edits apply and survival stays at defaults. To expose a new value in the lab, add one entry to `lab/params.js`; it drives the slider, export and import validation.

## Enemy implementation and tuning

A registry entry contains a stable `id`, a `createBehavior()` factory and a plain-data `config`. Return an independent brain for every spawn. Chaser and brute use the same melee policy with different timings, interruption resistance and area. Shooter adds a preferred distance, retreat threshold and tracking cutoff. Keep type checks out of the game loop, player and locomotion.

The shared brain exposes `mode` and `remaining`. It enters spawn, chase, windup and recover, with stun available on eligible hits. During windup, facing locks according to the behavior. A different brain may supply its own modes and update function. Use `enemy.locomotion.steer(...)` for ordinary approach or retreat, or assign locomotion's desired world-space `vx` and `vz` for a custom maneuver. The locomotion component clears the intent after integrating it.

Create one behavior file and one definition file, then register the definition in `enemies/registry.js`. This annotated example adds a melee enemy which retreats while the player is too close. It uses existing art and damage rules.

```js
// enemies/behaviors/skirmisher.js
import { CombatBehavior } from "./CombatBehavior.js";

class SkirmisherBehavior extends CombatBehavior {
  direction(distance, config) {
    if (distance < config.retreatDistance) return -1;
    return super.direction(distance, config);
  }
}
export const createBehavior = () => new SkirmisherBehavior();
```

```js
// enemies/definitions/skirmisher.js
import chaser from "./chaser.js";
import { createBehavior } from "../behaviors/skirmisher.js";

export default {
  id: "skirmisher",
  createBehavior,
  config: {
    ...chaser.config, // Keep the walker model and melee defaults.
    hp: 32,
    retreatDistance: 1,
    attack: { ...chaser.config.attack, windup: 0.45 },
  },
};
```

In `registry.js`, import `skirmisher` and append it to the definition list used to construct `registry`. Instantiate it with `game.spawn("skirmisher", {}, { x: 2, z: 3 })`. Edit `config/encounters.js` only when it should appear in regular waves.

Use world units for distances, seconds for timings, world units per second for speed, and radians for angles. Facing zero points along +Z. Sector `arc` is a half-angle. `attack.range` controls engagement and melee reach. Projectile reach derives from launch offset, speed, lifetime, arena bounds and pillars. Keep functions in the behavior or factory so configs can round-trip through JSON.

For a variant, pass overrides as the second argument to `game.spawn`. The factory copies attack and warning data per instance. During an encounter use `configureEnemy(enemy, changes)` from the registry module. It preserves health fraction and relative windup progress and updates the collider. In-flight shots keep their launch configuration. For a headless tuning session, inspect `registry.keys()`, `enemy.brain.mode`, `enemy.collider.radius` and `enemyArea(enemy)`. Set `game.playerDamage = false` to suppress incoming player hits. Export `enemy.config` as JSON. Spawn multiple instances or call `game.reset()` between experiments.

## Attack execution and damage

Use `strikeArea(game, source, targets, area, attack, options)` for instant sectors and circles. The caller supplies eligible targets, the origin's facing, and any target collider padding. The sword uses a close-contact allowance and requests energy gain on hit. Burst uses a full circle. The enemy brain calls `release(game, enemy)` at the end of windup, then owns its recovery and cooldown. Sword timings and restrictions live in its ability, including one strike per swing.

`enemyArea(enemy)` supplies both release geometry and the warning renderer. Melee sectors include the prototype's hit tolerances. The shooter projects a rounded corridor along the bolt path until the first obstacle, arena edge or lifetime limit. Projectile flight sweeps its part of that corridor each tick. Keep shape math in `geometry.js` and mesh construction in `rendering/telegraph.js`. Use `warning.visible`, `warning.color` and optional `warning.duration` for presentation. The duration limits the displayed portion at the end of windup.

All hits enter `applyDamage(game, target, origin, attack, gain)`. It rejects destroyed or depleted targets, asks the receiver to accept the hit, resolves an optional `resolveAmount(amount, target, game)` modifier, then applies health loss and impulse. Next it calls the receiver's `onHit`, followed by `onDeath` at zero health. Return values indicate whether damage landed. Spawn protection and perfect dash are receiver gates. Enemy interruption, energy gain, KO healing, player invulnerability and defeat are receiver reactions. Future shields can absorb damage in `resolveAmount`. A status component can react in `onHit`. Keep a single health mutation per accepted hit.

## Player abilities, input and presentation

Place each ability in `player/`, with numeric tuning in `config/player.js`. Implement its activation and per-frame progression when needed. Route a semantic action through `player/controller.js` and define its movement priority, cancellation and resource cost there or in the ability. Use shared attack and damage functions. Verify the interaction with buffered sword input and dash invulnerability.

Only `input/controls.js` knows device button indices, keys and pointer elements. It supplies world-space movement `{ x, z, len }`, attack hold, action edges and start/retry. Preserve dead zones, normalized diagonals and the isometric axis transform. Add physical bindings there when introducing a new action.

The simulation owns positions and collision dimensions. The renderer reads them and keeps model handles in its own maps. An enemy's `visual` selects its model independently of its behavior. Gameplay emits transient cues through `game.emit`, which the browser adapter routes to audio, effects or the HUD. Headless callers can supply an event recorder. Keep DOM, Web Audio, Three.js and renderer imports outside the simulation dependency graph.

Run `node tools/combat.test.mjs` from `netclash/` after changes. Exercise browser input and presentation through the static entry point as described in the README.
