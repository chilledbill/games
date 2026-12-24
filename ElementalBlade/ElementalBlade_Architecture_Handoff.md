# Elemental Blade — Three.js Architecture & Implementation Handoff
**Version:** 0.1 (architecture brief, not a completed game)  
**Audience:** Astra / coding agent  
**Goal:** Build a small, data-driven, top-down 3D action RPG foundation that is easy to test, expand, and eventually reimplement in Godot.

## 1. Scope

Create a playable engineering testbed, not a complete RPG. The first milestone is a player fighting one or several enemies in a small arena. Prioritize combat rules, reusable components, and tools that let the developer evaluate those rules. Use placeholder geometry initially. Do not design levels, progression, inventory, story, elaborate editor tooling, or a universal engine.

The owner will decide balance through playtesting. Do not silently add mechanics or tune away behavior that has not been evaluated.

## 2. Design decisions and open questions

### Confirmed by the owner

| Subject | Rule |
| --- | --- |
| Technology | Three.js for the prototype; possible Godot migration later. |
| Art | Original geometric heroic fantasy, low-poly, simplified cel-shaded 3D. Prefer animation-light enemies when appropriate. |
| Combat scope | Player fights multiple enemies simultaneously; crowd control matters. |
| Stagger | Player must be able to stagger enemies. A staggered enemy cannot attack. |
| Target coverage | Attacks can hit multiple enemies. |
| Enemy interactions | Enemies can interrupt one another. |
| Attack cancellation | Do not implement voluntary player attack cancels in this version. Reserve for later. |
| Elements | Start with basic effects; no complex reaction/combo system yet. |
| Architecture | Reusable, modular, data-driven, rendering-independent where practical; support debugging, bots and future rewind. |

### Provisional defaults for the testbed — editable, not permanent rules

- Use a 60 Hz fixed simulation step and a world measured in meters, with +Y up and movement on the XZ plane.
- Use attack windup, active and recovery phases. Commit the player to an attack through recovery unless a forced state such as defeat overrides it; test forced hit reactions separately. No voluntary cancel windows.
- Each ordinary swing hits each eligible target at most once per execution. Explicit multi-hit abilities are out of scope initially.
- Ordinary enemies stagger on successful basic hits. Start with no automatic stagger immunity/diminishing returns. Stagger duration is authored per attack and a setting can disable or tune it for tests.
- During stagger, enemies cannot initiate attacks; interrupt an attack already in progress and remove its active hitboxes. Provisional: suppress voluntary AI movement during stagger, while knockback can still displace the victim.
- Initial enemy-on-enemy interactions allow an eligible attack to interrupt or stagger another enemy. Whether that contact also reduces friendly HP is unresolved; make damage and interruption separate policy options, default friendly damage off for the first test.
- Use simple effects (e.g. fire burn and ice slowdown) as examples, not an approved final elemental roster. Begin with physical damage plus at most one status effect, expand only after base combat is evaluated.
- No stamina/mana economy, damage randomness, parry, skill trees, fancy combos or new defensive mechanics unless subsequently approved.

### Questions deliberately left for playtesting

- Should player hits always stagger ordinary targets? Which heavier enemies, if any, resist it?
- Does a hit stagger the player, and what happens to an active player attack? Forced interruption is not the same as voluntary cancellation.
- Should movement be permitted during windup, active or recovery?
- Dodge behavior and invulnerability, if a dodge is added.
- Friendly-fire damage, if any. Distinguish damage from interruption.
- Exact hit ranges, attack durations, damage, recovery, movement speeds, and encounter difficulty.
- Final elemental effects, stacking/refreshing policies, resistances and costs.

Use readily editable values. Mark provisional decisions in a short changelog. Do not pick permanent rules merely because implementation needs a default.

## 3. Architecture at a glance

```text
External content (JSON)
        |
   Load + validate + normalize
        |
        v
Keyboard/gamepad -----> Command source ----+
Scripted replay ------> Command source ----+--> Fixed-tick Simulation
Bot controller -------> Command source ----+           |
                                                       |-- Entity state
                                                       |-- Movement/collision
                                                       |-- Ability runtime
                                                       |-- Hit/damage resolution
                                                       |-- Status/stagger
                                                       |-- Enemy behavior
                                                       |-- Encounter rules
                                                       |
                                    Read-only view + typed gameplay events
                                                       |
                                      +----------------+-----------------+
                                      |                |                 |
                                Three.js renderer   Debug HUD       Recorder/tests
```

### Separation of responsibilities

**Simulation:** authoritative gameplay state, commands, rules and timing. No DOM, renderer, frame-rate-dependent timers, Three.js meshes, audio or animation callbacks. Run without a canvas, browser, GPU, or assets.

**Presentation:** map entity IDs to Three.js groups, GLB assets, animation, effects, sound, UI and interpolated visual positions. A visual object is not the gameplay entity. Replacing its mesh with a capsule must not change combat. Do not use mesh contact as combat collision.

**Content:** plain, versioned, readable data. IDs resolve to registered ability, behavior, status and asset definitions. No embedded JavaScript or eval in data. Adding an enemy that uses supported behavior and ability types should only require a definition (and optionally assets) rather than new runtime code.

**Input/AI:** issue commands through the same validation/execution paths. Use plain numeric direction and stable IDs. Neither input nor AI is allowed to directly edit health, force an attack state, or bypass rules.

**Developer tools:** call explicit inspection APIs and queued debug commands. They must never become hidden dependencies of gameplay. Headless tools should use the same simulation as the browser.

## 4. Suggested source tree

Adapt to existing project conventions if any appear. Start simple; each system can be a function or small class. No heavyweight ECS/framework requirement.

```text
ElementalBlade/
  package.json
  README.md
  docs/
    architecture.md
    combat-rules.md
    testing.md
    changelog.md
  content/
    enemies/
    abilities/
    behaviors/
    statuses/
    encounters/
    assets.json
    settings.json
  src/
    sim/
      createSimulation.js
      tick.js
      entities.js
      commands.js
      movement.js
      collision.js
      abilities.js
      combat.js
      statuses.js
      behaviors.js
      encounters.js
      random.js
      snapshots.js
      events.js
    content/
      load.js
      validate.js
    input/
      keyboard.js
      gamepad.js
      bot.js
      replay.js
    render/
      scene.js
      entityPresenter.js
      assetRegistry.js
      effects.js
    debug/
      panel.js
      hitboxOverlay.js
      recorder.js
    main.js
  tests/
    sim/
    scenarios/
```

Do not create dozens of empty abstractions. Add modules when a responsibility actually exists. Keep dependencies one-way: sim never imports render, input adapters, browser or debug UI. Use ES modules (plain JavaScript unless the project already uses TypeScript), explicit interfaces and JSDoc for important data shapes. Lock dependencies and avoid unnecessary packages.

## 5. Simulation contract

Suggested public interface (names illustrative):

```js
const sim = createSimulation({ content, seed: 123, config });
sim.enqueue({ tick: 120, actorId: "player", type: "attack", abilityId: "wide_slash" });
const result = sim.step(); // advances exactly one tick
const state = sim.getView(); // read-only copy or immutable view
const snapshot = sim.saveSnapshot(); // when implemented
sim.restoreSnapshot(snapshot); // when implemented
```

- Keep authoritative time as an integer tick; convert configured seconds to ticks consistently (e.g. round, with positive duration minimum one tick). Publish the conversion behavior and define zero durations separately.
- Browser frame loop accumulates elapsed time and advances fixed ticks with a bounded catch-up limit. Pause explicitly instead of accumulating time while paused; handle hidden-tab time gaps safely. Rendering may interpolate previous/current positions, without affecting combat.
- Headless runner advances ticks directly, not wall time.
- Maintain stable entity and execution IDs. Use canonical ordering for AI, commands, collisions, and hit resolution rather than implicit scene order.
- Start with simple 2D circles/capsules for locomotion and explicit world-space collision shapes for attacks (circle, wedge/cone, line/box as needed). Define geometry, including target radius, range and facing. Detect walls and resolve movement consistently. Prevent high-speed charge tunneling with suitable swept tests/substeps.
- No animation callback determines whether an attack hits. Animation follows authoritative attack phases, with visual offsets and playback speed where helpful.
- No use of Math.random or Date.now inside sim; use a seeded, serializable RNG for gameplay variance. This supports reproducible same-build tests. Do not promise exact determinism across JavaScript and Godot.

### Tick order

Document and test a single causal order:

1. Read commands assigned to this tick; collect AI intents from the defined pre-action state.
2. Advance timers/state transitions and validate/apply intents.
3. Resolve movement, wall contacts and knockback.
4. Update ability phase/hitbox availability; gather hit candidates from the current collision state.
5. Resolve hits in stable order, applying accepted damage, stagger, knockback and effects; cancel interrupted executions according to rules.
6. Process effect ticks, defeat, spawn/despawn and encounter bookkeeping under consistent timing rules.
7. Emit events, publish read-only state and record a snapshot/checkpoint if enabled.

The implementation may choose equivalent ordering for state boundary semantics, but must document it. Decide and test simultaneous valid strikes (provisional: gather attack contacts before applying same-tick results so valid simultaneous hits may trade; no future hits from an interrupted attack). Do not let iteration order accidentally win a trade. Define exactly when newly spawned actors become active and when newly applied effects first tick.

## 6. Entities, attributes and states

Use plain serializable state with stable IDs rather than storing meshes or functions.

Minimum entity state:

- id, definitionId, faction/team, alive/dead flag
- position, facing, velocity, collision radius
- current/max health, movement speed
- action state and remaining ticks
- active ability execution (if any), cooldowns, hit victims for current execution
- status effects, knockback and behavior state (when relevant)
- spawn metadata and target ID

Suggested initial actions: Idle, Moving, Windup, Active, Recovery, Staggered, Defeated. Keep AI intent/task separate from combat action state. Do not combine every condition into a gigantic state enum (e.g. “burning-staggered-chasing”). Effects, movement constraints and attributes are separate state.

Define a small transition table. Example: an eligible stagger can move an enemy from any non-defeated ordinary action to Staggered, end its attack execution, and restore an allowed neutral state when the timer expires. Defeat is terminal for an encounter. A rejected attack command must not spend resources/start cooldown or restart windup.

Create and destroy entity state with simulation operations; presenters create and dispose corresponding visuals in response. Removing an entity clears references/hitboxes as appropriate.

## 7. Data definitions

JSON files contain authored **definitions**; mutable runtime state lives in the simulation. Load once, normalize, validate ranges and references. Keep a schemaVersion and stable IDs; do not mutate definitions during combat. Runtime debug overrides are copied or applied through explicit test configuration. Values below are examples for tuning, not final balance.

### Enemy definition

```json
{
  "schemaVersion": 1,
  "id": "rune_roller",
  "displayName": "Rune Roller",
  "assetId": "rune_roller_placeholder",
  "faction": "enemy",
  "attributes": {
    "maxHealth": 60,
    "moveSpeedMps": 2.5,
    "radiusM": 0.45
  },
  "abilities": ["roller_charge"],
  "behaviorId": "charge_and_recover",
  "presentationId": "rigid_roller"
}
```

### Ability definition

```json
{
  "schemaVersion": 1,
  "id": "wide_slash",
  "damage": 12,
  "element": "physical",
  "windupSeconds": 0.22,
  "activeSeconds": 0.12,
  "recoverySeconds": 0.35,
  "cooldownSeconds": 0,
  "shape": {
    "type": "cone",
    "rangeM": 1.65,
    "angleDegrees": 120
  },
  "hitPolicy": "once_per_target_per_execution",
  "targetPolicy": "opponents",
  "staggerSeconds": 0.30,
  "knockbackMps": 0.8
}
```

Define how facing is sampled (provisional: lock attack facing at attack start), how cooldown readiness is measured (at start or completion; document one), shape origin and offset, and how damage and responses are resolved. One execution may hit any number of eligible targets, but tracks already-hit IDs. If friendly interruption is enabled, the same-faction contact may trigger interruption without applying HP damage; define that policy explicitly and test it.

### Behavior definition (illustrative)

```json
{
  "schemaVersion": 1,
  "id": "charge_and_recover",
  "rules": [
    { "when": "self_action_locked", "do": "wait" },
    { "when": "target_in_charge_range", "do": "use_ability", "abilityId": "roller_charge" },
    { "when": "target_exists", "do": "approach_target" },
    { "when": "always", "do": "wait" }
  ],
  "parameters": {
    "chargeRangeM": 4.5,
    "preferredDistanceM": 2.5
  }
}
```

Support a small, explicit registry of conditions and actions. Choose the first eligible rule and publish its reason in debug views. Range checks also require ability readiness. Avoid a general-purpose behavior scripting language. Specialized mechanics (e.g. charge moves during active frames and wall-impact stagger) can introduce a new reusable effect or movement module once needed, then be parameterized for other enemies.

### Validation

- Uniqueness, required fields, finite numbers, nonnegative durations, valid units, recognized type/enum values.
- Ability/behavior/status/asset references must exist; validate each registry against content.
- Detect missing unconditional fallback where required, unusable attacks, inconsistent shapes, invalid encounter positions.
- Produce useful errors including file, entity/ability ID, field and value. Reject invalid content early; don't silently guess a replacement. Presentation can intentionally use a registered fallback mesh without masking malformed gameplay data.

## 8. Combat resolution and elements

Use a single combat resolver for player and enemies. Example flow: shape contact -> eligibility/team policy -> already-hit check -> compute damage -> apply eligible effects/interruption -> update state -> emit event. Keep the rule for effects separate from damage (including friendly interruption). Add new mechanics as explicit effect types, not custom scripts for every enemy.

The initial system should support:
- Multiple enemies within a single attack arc. Never cap to one victim by accident.
- Stagger from player attacks and enemy interactions.
- Interrupting and cleaning up an attack when eligible stagger occurs.
- Knockback if enabled, movement through a common collision layer.
- No voluntary player attack cancellation.
- One basic status effect once physical combat works; for example a fire burn with a defined tick interval, duration and refresh rule. No reactions/combination table yet.

Make the elemental system easy to extend, but do not build complex resistance/affinity graphs, stacking frameworks, or elemental damage multiplication unless requested. Use concrete rules and a single place for damage computations. VFX cannot create extra hits.

## 9. Enemy creation philosophy and AI

An enemy's identity should be the combination of its attributes, abilities, movement/task behavior, collision and visual presentation. Add a new runtime module only when a genuinely new mechanic is needed. Reuse functions and parameter settings across definitions.

Starter tasks: wait, acquire target, approach, maintain distance, choose/issue a ready attack, retreat/reposition. Combat state gates execution. Stop evaluating combat actions during stagger/defeat. Use a clear decision priority, small decision interval or per-tick decision if needed, and stable target selection (break equal-distance ties by ID).

Initial enemies:
- **Basic training enemy:** placeholder, approach and attack; proves combat rules and serves as a stable test dummy.
- **Rune Roller:** spherical angular stone construct, animated by rigid rotation. Approaches, winds up, rolls as a charge, becomes vulnerable/staggered on wall contact. Separate shell/core pieces can rotate or spread in presentation; no skeletal rig required. Introduce once common collision and stagger work.
- Future enemy definitions may include hovering crystals, hopping slimes or other non-humanoid constructs. Add one at a time; no roster requirement.

Provide clear attack anticipation and differentiation via color, silhouette, geometry motion and telegraphs. Keep visuals independent of actual shape calculations. Use gameplay-unit scale, consistent up/forward convention and named GLB meshes. An asset mapping table should map stable asset IDs to file paths, visual scale/offset/orientation and optional animation names. Use placeholder capsule/sphere/box until real models are ready. Keep procedural presentation such as rolling, hopping and impact squashing reusable.

## 10. Debug sandbox (early milestone)

The debug arena is a developer-only test interface, separate from progression/game UI. Keep the first version compact and functional.

### Controls
- Spawn enemy by definition (quantity and chosen test position), despawn selected/all enemies, reset arena and restore player.
- Select actor; view and override HP, relevant attributes, facing and status for controlled tests.
- Force actor to attempt a chosen ability through normal rules; distinguish explicit rule-bypassing debug overrides and label them clearly.
- Toggle AI, attack/stagger responses, status effects, knockback, hitstop/VFX only if implemented. Toggles must not leave invalid state; define reset behavior. Do not silently disable damage with a presentation toggle.
- Pause/resume, advance one tick, advance a requested small number of ticks, simulation speed.

### Visualization
- Collision bodies, attack hitboxes by phase, hit victims, AI target/range and facing vectors.
- Actor panel: ID, action, phase remaining, cooldowns, health, effects, selected AI rule and why other actions were disallowed.
- Event log with tick, actor/target IDs, execution ID and event type: attack start, phase changes, hit candidate, accepted/rejected hit reason, damage, status, interrupted attack, defeat, collision. Filter by actor or type. Bound log size.
- Distinguish current simulation state from interpolated rendered positions; pause should show actual state. Draw debug geometry using same shape definitions as combat.
- Editable attack values and enemy attributes for experiments. Initially support a few key fields; distinguish test overrides from persistent content edits. Export/import a JSON test preset later as useful, not a mandatory complex editor.

Example log:
```text
tick 744 | roller_02 | ability_started roller_charge | target player
tick 771 | roller_02 | wall_contact | charge ended
tick 771 | roller_02 | stagger_applied durationTicks=48 reason=wall
tick 779 | player | ability_started wide_slash
tick 793 | player -> roller_02 | hit_accepted execution=91 damage=12
```
Use events as observation, not as hidden mutable callbacks driving required game rules.

## 11. Automated bots, replay and stop/rewind

### Stage A — testability from the start

Expose a fixed-step simulation that accepts command streams and scenario setup, and produces inspectable state/events. Build headless tests that don't load Three.js. A scripted player can issue move/attack commands at known ticks. Later an autonomous bot can choose actions from the same allowed player command set. AI/controller state must be serializable or inputs must be recorded.

### Stage B — replay and repeatable experiments

Record simulation version, content/config fingerprint (include actual debug overrides), seed, initial state, tick-indexed inputs, and debugging operations affecting state. Include any externally generated AI/bot commands, or deterministically reproduce them, but never both. Record periodic state hashes as a diagnostic. A replay runs from its initial state with the recorded commands and compares outcomes. Use a bounded tick limit and fixed seed/scenario list for automated runs. No real-time browser waiting or rendering.

A runner can execute 10–100 short encounters initially, report seed, outcome/timeout, time in ticks, damage, hits, interruption count, ability uses, stuck/no-progress warnings and invariant failures. Increase scale only if useful. Bots are mechanical checks, not substitutes for human playtesting or proof of challenge/fun.

### Stage C — bounded snapshot rewind (later)

Implement pause and single-tick stepping first. Then add replay. Only after these are correct, add a ring buffer of snapshots or keyframes plus commands for reconstructing ticks. E.g. 10 seconds of history, with one checkpoint every 15 ticks, plus commands; tune after profiling. A small combat test can also use full per-tick snapshots initially if cheap.

Snapshots include tick, all mutable entity/ability/effect/AI states, hit sets, next ID counters, RNG, pending commands/scheduled operations, encounter state and active runtime overrides. Do not serialize real object references, meshes, timers, audio objects or functions. Immutable content is referenced by known version/fingerprint.

When rewinding:
- Restore state at a known tick and reconstruct necessary presentation from state (no duplicate attacks/spawns from old events).
- Inspect without automatically playing backwards audio or re-emitting presentation side effects.
- Step forward via historical recorded input. Choose an explicit “resume original recording” or “branch from this tick” action. Branching truncates later history or creates a new recording, never silently mixes timelines.
- Verify restoring then replaying the same commands gives identical same-build state hash/outcomes within the chosen numeric policy.
- Keep rewind developer-only; this is not yet a player ability.

## 12. Tests and acceptance checks

Use automated tests for pure math/state and scenario integration. Tests must fail clearly if expected gameplay rules regress.

| Scenario | Expected result |
| --- | --- |
| Ordinary attack hits one enemy | Damage and configured stagger occur exactly once; attack lifecycle completes. |
| Wide slash intersects three enemies | Every eligible enemy is hit once, not just nearest; outside arc is unaffected. |
| Enemy is hit during windup | Stagger interrupts the attack, no later active hitbox from that execution. |
| Enemy is staggered and tries to attack | Rejected until allowed state returns. |
| Friendly interruption enabled | Another enemy can be interrupted; friendly damage follows separate setting. |
| Player requests another attack during committed phases | No voluntary attack cancellation/restart. |
| Status duration ends | Effect is removed and attributes return correctly. |
| Enemies collide/spawn/despawn | No invalid positions, orphan references or presenter leaks; fast charge does not pass through walls. |
| Same seed and command sequence | Same authoritative outcome/state at chosen checkpoints on same build. |
| Pause then single step | Tick advances by exactly one; no catch-up on resume. |
| Render at different frame rates | Identical authoritative simulation inputs/outcomes for same tick sequence. |
| Invalid content | Loader rejects data with useful diagnostic. |
| Rewind (when added) | Restored snapshot and matching replay reproduce state; branch intentionally differs. |

Manual combat matrix: one foe, three foes, six foes, ten foes, and mixed behaviors when available. Assess crowd control, ability choice, positioning, readability, tempo, unfair interruptions, stun-locks, and whether attacks hit where expected. Include training dummies and moving foes. Do not add stagger resistance until the tests reveal a need; player stagger is deliberately generous to evaluate the group-combat fantasy.

## 13. Migration to Godot

No promise of direct JavaScript-to-GDScript/C# portability. Transfer the documented behavior/rules, JSON definitions, assets, test scenarios, command schema, units and state/ability models; reimplement engine-specific movement, collision, rendering, input, shader and animation adapters.

Keep a documented coordinate convention (+Y up, XZ ground plane, forward axis explicitly mapped). Keep duration authoring in seconds and simulation timing policy documented. Avoid Three.js-specific vectors, scenes or resources in content. GLB files and animations can be imported into a future Godot project subject to material, rig, animation and coordinate checks. A Godot equivalent may convert data to engine Resources later without changing gameplay semantics. Compare equivalent scenarios after port; cross-engine bitwise determinism is not assumed.

## 14. Build order and milestone gates

Work on one milestone at a time. Commit only approved scope. Ask for feedback rather than auto-expanding a prototype into a feature-complete game.

| Milestone | Deliverable / gate |
| --- | --- |
| M0 — Contracts | Project setup, README, content loading/validation, sim interface, fixed tick, headless smoke test; placeholder arena. |
| M1 — Core melee | Movement, collision, one player wide slash, one basic enemy approach/attack, multiple-target hits, stagger/interruption, basic HP. Tests for phase rules and multi-hit prevention. Playtest. |
| M2 — Combat lab | Spawn/despawn/reset, selectable test actors, AI toggle, hitboxes, event log, pause/single step and key parameter overrides. Test basic crowd control before adding enemies. |
| M3 — Reusable variety | Rune Roller charge/wall stun, reusable behavior and movement modules, one additional attack or status ONLY as approved. Verify a new definition works without new code for existing mechanic types. |
| M4 — Automated checks | Scripted/headless encounters, seeded run, basic bot/controller, metrics, input recording/replay and regression tests. |
| M5 — Optional rewind | Snapshot/restore, bounded history, inspect/branch/replay and verification. Implement only after M1–M4 work and user approves. |
| Later | Expanded combat/enemy content, art, Godot migration, optional cancel mechanics. |

If a simpler version suffices, cut scope. Never postpone playable M1 until all advanced infrastructure exists.

## 15. Coding-agent operating instructions

- Start by reading project files and any applicable AGENTS.md. Keep everything inside the explicitly supplied Elemental Blade project directory. Do not read/write unrelated projects, remove unknown files, overwrite existing work, change machine-wide settings, or use broad recursive deletion/moving operations.
- Before any nontrivial change, summarize scope, files to create/edit, relevant decisions, and expected tests. If the workspace already contains code, inspect and adapt; do not rebuild or overwrite it automatically.
- Work in small, reviewable changes. Use Git status/diffs if already under Git. Do not reset history or force push; don't push/upload project files unless requested.
- Keep the implementation understandable for a solo developer. Name things clearly; comment rules and edge cases rather than obvious code. Do not overengineer generic systems.
- Provide launch instructions, headless-test command, controls and debugging instructions in README. Record tests actually run and failures/limitations. Keep rules and content schema documentation current.
- Start with M0 and M1, then stop for player evaluation. Prepare interfaces for future capabilities without implementing M2–M5 wholesale. Ask the owner before expanding scope or making permanent balance choices.
- Deliver a playable arena, inspectable code, example data, and passing tests — not merely an elaborate architecture diagram.

**Success criterion:** the developer can test multiple-foe combat, understand any hit or interruption, and create a variation of an enemy by editing a definition without touching core combat code. Future bots and timeline tools should operate on the same simulation rather than demanding a rewrite.

