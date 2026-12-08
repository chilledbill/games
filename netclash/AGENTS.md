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

A registry entry contains a stable `id`, a `createBehavior()` factory, a plain-data `config` and a `params` list that builds its lab controls. Return an independent brain for every spawn. The playable roster is Mettaur, Canodumb and Swordy; Classic Mettaur is lab-only until it is added to a wave. Their brains extend `EnemyBrain`, which supplies `immune(enemy)`, `telegraph(enemy, game)`, `debugAreas(enemy, game)` and `cancel()`. Models live in `rendering/models/`. Chaser, shooter and brute are retired: they stay in `retired`, never in `registry`, and only the tests register them. Keep type checks out of the game loop, player and locomotion.

Each brain keeps `mode` and `remaining` and implements `step(enemy, game, dt, toPlayer)`. `EnemyBrain` handles spawn-in, optional stun and `restMode`. Use `enemy.locomotion.steer(...)` for pursuit, or move the pose with `collide` for a fast committed dash.

To add an enemy, create one behavior file and one definition file, then register the definition in `enemies/registry.js`. A variant of an existing enemy needs only overrides:

```js
game.spawn("mettaur", { attack: { windup: 0.35, recovery: 0.4 } });
```

Edit `config/encounters.js` only when something should appear in waves or lab presets.

Use world units for distances, seconds for timings, world units per second for speed, and radians for angles. Facing zero points along +Z. Sector `arc` is a half-angle. Projectile reach derives from launch offset, speed, lifetime, arena bounds and pillars. Keep functions in the behavior or factory so configs can round-trip through JSON.

For a variant, pass overrides as the second argument to `game.spawn`. The factory copies every nested settings group per instance. During an encounter use `configureEnemy(enemy, changes)` from the registry module. It preserves health fraction and relative windup progress and updates the collider. In-flight shots keep their launch configuration. For a headless tuning session, inspect `registry.keys()`, `enemy.brain.mode`, `enemy.collider.radius` and `enemy.brain.debugAreas(enemy, game)`. Set `game.playerDamage = false` to suppress incoming player hits. Export `enemy.config` as JSON. Spawn multiple instances or call `game.reset()` between experiments.

## Bosses and destructible ground

A boss definition sets `boss: true` (kept out of the lab's spawn grid) and its brain sets `boss = true` (HUD health bar and phase through `phaseOf(enemy)`). Ballast is lab-only. `world/terrain.js` holds cracked cells and holes on `arena.terrain`; any enemy can call `crack(...)`. `collide` keeps bodies out of holes and `route` walks around them. A `GroundWave` is stopped by holes; an ordinary `Projectile` flies over them. A telegraph may carry an `origin` for an area centred away from the attacker.

## Attack execution and damage

Use `strikeArea(game, source, targets, area, attack, options)` for instant sectors and circles. The caller supplies eligible targets, the origin's facing, and any target collider padding. The sword uses a close-contact allowance and requests energy gain on hit. Burst uses a full circle. Each enemy brain resolves its own attack, then owns its recovery. Sword timings and restrictions live in its ability, including one strike per swing.

A brain's `telegraph()` returns the same shape it later tests for damage, and the renderer draws only that. Instant attacks use `strikePlayer`, which counts the player's body radius at the edges (`overlaps` in `geometry.js`). Keep shape math in `geometry.js` and mesh construction in `rendering/`. Use `warning.visible` and `warning.color` for presentation. `anchored` enemies are never pushed; the player is moved off them instead.

All hits enter `applyDamage(game, target, origin, attack, gain)`. It rejects destroyed or depleted targets, asks the receiver to accept the hit, resolves an optional `resolveAmount(amount, target, game)` modifier, then applies health loss and impulse. Next it calls the receiver's `onHit`, followed by `onDeath` at zero health. Return values indicate whether damage landed. Spawn protection and perfect dash are receiver gates. Enemy interruption, energy gain, KO healing, player invulnerability and defeat are receiver reactions. Future shields can absorb damage in `resolveAmount`. A status component can react in `onHit`. Keep a single health mutation per accepted hit.

## Battle chips

`config/chips.js` holds each chip's data and lab controls; `player/chips.js` owns the queue, targeting and execution; `ui/chipMenu.js` is the paused editor. A chip's `kind` is `slash`, `shot` or `bomb`. A chip is consumed when its attack happens, so anything that cancels earlier keeps it. Feedback is presentation only: the simulation emits `chipStart`, `chipCall`, `chipFire`, `chipHit` and `explosion`, handled by `rendering/chipFx.js`, `rendering/chipWeapons.js` and `audio/chipSounds.js`. The one exception is the damage-scaled hit-freeze in the enemy receiver. Damage defaults are BN6 values and are not rescaled; for a chip absent from BN6, use its original game's value and document the source beside it.

## Player abilities, input and presentation

Place each ability in `player/`, with numeric tuning in `config/player.js`. Implement its activation and per-frame progression when needed. Route a semantic action through `player/controller.js` and define its movement priority, cancellation and resource cost there or in the ability. Use shared attack and damage functions. Verify the interaction with buffered sword input and dash invulnerability.

Only `input/controls.js` knows device button indices, keys and pointer elements. It supplies world-space movement `{ x, z, len }`, attack hold, action edges and start/retry. Preserve dead zones, normalized diagonals and the isometric axis transform. Add physical bindings there when introducing a new action.

The simulation owns positions and collision dimensions. The renderer reads them and keeps model handles in its own maps. An enemy's `visual` selects its model independently of its behavior. Gameplay emits transient cues through `game.emit`, which the browser adapter routes to audio, effects or the HUD. Headless callers can supply an event recorder. Keep DOM, Web Audio, Three.js and renderer imports outside the simulation dependency graph.

Run `node tools/combat.test.mjs` from `netclash/` after changes. Exercise browser input and presentation through the static entry point as described in the README.
