# Elemental Blade — Combat Presentation and Gameplay Improvement Handoff

**Date:** December 24, 2026  
**Status:** Design proposal and implementation roadmap for the next development pass  
**Audience:** Coding agent / game developer  
**Project:** Elemental Blade (Three.js prototype; planned Godot migration)  
**Baseline:** Existing M2 combat lab and architecture handoff. Do not start over.

## 1. Purpose

Bring Elemental Blade toward the visual and combat feel of the reference prototype while retaining its own identity, reusable simulation architecture, and low-poly geometric heroic fantasy art style.

Reference: [Claude gifted me 2x usage and this is what I built in 2 days](https://www.reddit.com/r/aigamedev/comments/1ysgiv4/claude_gifted_me_2x_usage_and_this_is_what_i/) (r/aigamedev).

The attached reference was a 50.4-second clip reviewed visually. It is a presentation benchmark, not a specification to clone. Do not reproduce the reference game's models, level, UI, attack effects, or other specific assets. Develop original assets and mechanics compatible with Elemental Blade.

The reference looks more developed because attacks, characters, camera, enemies, impacts, and environments reinforce each other. It does not necessarily demonstrate deeper combat. The player ends the sampled clip near 82% HP (1,212/1,479), and many ordinary enemies appear easy to defeat. The video cannot establish exact inputs, cooldowns, AI logic, collision shapes, responsiveness, challenge, or attack cancellation rules. The creator also describes iterating extensively on animations with Blender and AI. That iteration is an important lesson.

### Goals

- The sword should feel like a substantial weapon rather than a colored hitbox.
- The player should be able to read where attacks hit without debug overlays.
- Enemies should visibly react to damage, interruption, knockback, and defeat.
- Element switching should change the tactical purpose of attacks, not just damage type or color.
- A small encounter should be enjoyable and readable before expanding content.
- Preserve the ability to test combat independently of rendering and to port it to Godot.

## 2. Reference observations

| Approximate time | Visible observation | Lesson for Elemental Blade |
|---|---|---|
| 0:00 | Character with an oversized sword and cape crosses a decorated, stone-paved area; elevated view follows the action. | Ensure the hero has a strong silhouette, readable orientation and locomotion. |
| 0:05 | Bright cyan sweeping arc, several affected enemies, floating damage values and particles. | Make broad melee attack coverage visually obvious. |
| 0:10 | Bright impact flashes, cyan attack shape and a circular ground indicator around a fight. | Differentiate hit confirmation from enemy warnings. |
| 0:20 | Golden sweeping attack during close combat. | Distinct visual language for separate attacks. Color alone does not prove different elements. |
| 0:25 | Defeated enemies remain visible amongst rubble, torches and vegetation. | Preserve a sense that a battle happened instead of immediately hiding defeated actors. |
| 0:30 | Wide golden arc and visibly reacting enemies. | Sell multi-target impact with individual reactions. |
| 0:35 | Cyan energy streaks and different approaching enemies, including a staff carrier. | Add visually distinct threat roles and directional abilities. |
| 0:40 | Multiple hit numbers and stark white impact silhouettes. | Synchronized flashes and effects can convey simultaneous hits. |
| 0:45 | A larger enemy named Orc Champion has a dedicated health bar. | A tough enemy should be visually identifiable and create different tactical demands. |
| 0:50 | Long cyan linear attack cuts across the encounter. | Directional line attacks can make enemy alignment important. |

The clip demonstrates a useful combination of silhouettes, attack arcs, particles, local lighting, terrain variation, and visual damage feedback. It should not be used as proof of sophisticated enemy behaviors or exact attack animation timing.

## 3. Existing project audit

Read the current files before implementing; this handoff describes the inspected snapshot, and the repository may evolve.

| File | Current role and relevant finding |
|---|---|
| ElementalBlade_Architecture_Handoff.md | Original architecture brief. Confirmed requirements include fixed simulation, multi-target attacks, enemy interruption, stagger restrictions, editable content and no voluntary attack cancellation. |
| README.md | M2 combat lab controls, positioning, attack settings, tests and standalone build workflow. |
| content/arena.json | Schema 2. One hero (knight), one sentinel (guardian), a wide slash and an enemy cleave. Actor definitions, hitboxes, effects, AI rules, and spawns are data-driven. |
| src/sim.js | Authoritative 60 Hz simulation, commands, actor state, events, defeat and read-only snapshots. |
| src/combat.js | Attack phases, movement allowances, sector/circle contacts, one hit per target per execution, and same-tick contact gathering. |
| src/effects.js | Damage, stagger, push, interruption, periodic damage and hit events. Damage and interruption policies are separate. |
| src/ai.js and src/positioning.js | Enemy approach, attack choice, preferred combat slots, local avoidance and spacing. Reuse these. |
| src/render.js | Orthographic camera framing the whole arena; procedural primitive meshes; phase-dependent body rotation and scale; ground rings and basic impacts. Actors with no HP are removed from the presenter map. |
| src/main.js | Input, aiming, lab integration, fixed-step clock, event recording and render calls. |
| src/lab.js and src/debug.js | Existing combat testing tools, live timing/range/effect overrides and debug actions. |
| tests/combat.js, tests/positioning.js, tests/parity.js | Existing rules/positioning tests and parity check. |
| build.js | Standalone HTML generation. Verify this still works when adding GLB or other assets. |

### Baseline values (not new design decisions)

- Hero: 100 HP, speed 5.6 m/s, collision radius 0.4 m.
- Sentinel: 36 HP, speed 1.85 m/s, collision radius 0.47 m.
- Wide slash: 2.4 m sector, 150 degrees; windup 0.15 s, active 0.12 s, recovery 0.24 s, zero cooldown; 12 damage, 0.32 s stagger and push speed 3 m/s.
- Cleave: 1.55 m sector, 95 degrees; windup 0.65 s, active 0.1 s, recovery 0.55 s, cooldown 0.3 s; 9 damage.
- Default policies: enemy stagger on, player stagger off, friendly damage off, friendly interruption on.

The hero can currently kill a full-health sentinel in three ordinary hits. The large speed and attack reach advantage, short player attack commitment and longer enemy windup make regular enemies vulnerable to repeated slashes. This is a concrete balance concern already noted by the developer. Do not silently change all these values during the presentation pass. Measure baseline and tune combat separately.

Existing debug overlays are useful engineering tools. Their presence should not dictate the appearance of normal play.

## 4. Scope and architecture guardrails

Keep the current simulation. The renderer must consume authoritative views and game events; it must not apply damage, alter actor positions, decide collision, or trigger hitboxes from animation callbacks. A capsule must remain a perfectly valid visual substitute.

- Keep the simulation at 60 Hz with frame-rate-independent rules and canonical ordering.
- Keep simulation movement on the XZ plane, world units in meters and facing from +Z toward +X.
- Preserve the existing multi-target and single-hit-per-target-per-execution contract.
- Preserve enemy-on-enemy interruption and the rule that a staggered actor cannot attack.
- Do not add voluntary attack cancellation yet. Player stagger and forced interruption are separate policies; retain their existing configurability.
- Preserve lab pause, tick stepping, spawn/despawn, HP restoration, timing/range edits, and debug toggles.
- Do not introduce dependency on an external AI service, paid asset generation, or a massive new engine framework.
- Prefer small reusable modules with plain data and explicit contracts. No empty abstraction layers.
- Maintain a standalone build or clearly document and verify any required packaging change.
- Keep source files and tests portable to the eventual Godot implementation.
- Use original owned assets or appropriately licensed assets with recorded attribution.
- Avoid changing art files unrelated to this work.

Proposed module separation (adapt to existing conventions, not mandatory names):

| Concern | Suggested location |
|---|---|
| Camera and screen-to-world picking | src/render/camera.js |
| Actor presentation and model swapping | src/render/actorPresenter.js |
| Asset registration and fallback | src/render/assets.js |
| Slash trails and effect pools | src/render/impactFx.js |
| Defeat visual lifecycle | src/render/defeatFx.js |
| Presentation presets | content/presentation.json |

These are suggested extractions from src/render.js. Do not reorganize the entire codebase before implementing a working vertical slice.

## 5. Milestone P1 — Camera and readable battlefield

### Design

Normal play should frame the player and nearby threats more closely than the current full-arena view. Keep an elevated, fixed-direction orthographic camera; do not require an expensive dynamic cinematic camera.

Use configurable zoom, pitch, following and optional restrained impact shake. Keep the existing full-arena camera as a lab/debug mode. The player should remain near center except where camera bounds or look-ahead require a small offset.

### Implementation

1. Maintain a camera target based on the authoritative hero position. Apply exponential smoothing using real render delta and a user-adjustable time constant; snap on reset or teleport.
2. Use a configurable orthographic view height instead of deriving framing solely from arena size. Recompute aspect and projection when the viewport or lab width changes.
3. Keep camera direction stable so WASD and existing aiming conventions remain predictable. If a future azimuth is adjustable, convert screen-relative movement to world direction explicitly.
4. Update the camera transform before raycasting. Calculate pointer normalized coordinates using the WebGL canvas bounding rectangle, including its left/top offset and current size. Do not use window dimensions alone; a lab panel or responsive layout can invalidate them.
5. Use small, decaying shake offsets independent of gameplay. Avoid changing aim direction or authoritative combat state when shaking.
6. Provide full-arena / follow modes, zoom slider, smoothing slider and shake toggle. Use defaults that work for keyboard/mouse and test mobile framing later.

Acceptance: attacks target the same visible world point at all zoom levels, in both camera modes and with the lab open. No abrupt camera jump on ordinary strikes. The player can see approaching enemies before they enter attack reach.

## 6. Milestone P2 — A real actor presenter and animation pipeline

### Design

Use the original geometric heroic fantasy direction: a dreadlocked, athletic hero with exaggerated elemental sword, faceted armor, slate-blue ruins, cyan crystals and magenta foliage. Use distinct silhouettes. Enemy creation should remain animation-light wherever possible.

Start with one hero, the sentinel and a Rune Roller. Do not attempt a complete roster or a finished level.

### Implementation

- Separate the entity root transform (authoritative XZ position/facing) from visual root, model scale, skeleton, sword attachment, VFX anchors and health indicators.
- Support the existing procedural model as a fallback. Extend the asset ID validator/registry deliberately; it currently accepts only knight and guardian. Unknown presentation assets must fail safely or fall back, never change collision.
- Support original GLB/GLTF assets with named animation clips, consistent scale and axes. When using Three.js AnimationMixer, drive clip selection from current actor phase and execution ID. Avoid playing the same transition repeatedly on each draw.
- Use in-place locomotion and animation authored around the current authoritative movement allowances. Do not let authored root motion alter world movement. Visually match facing and stance.
- Map idle, moving, windup/active/recovery, stagger and defeated states to clips or procedural poses. Blend locomotion, but do not smooth away attack readability. Short attack windups must remain short as tuned in the lab.
- Align the strike section to the actual active phase, including debug-modified timings. Calculate normalized phase progress from remaining ticks and the execution's settings. Use visual playback rate, pose blending or segmented clips to match the authoritative timeline. No animation callback determines contact.
- Use independent procedural animation for Rune Roller: angular shell rotation proportional to distance moved, anticipatory wobble, brighter core during charge, rigid shell plates separating or shaking during stun. Rigid-body style animation avoids humanoid rigging overhead.
- Explicitly support lab step/pause: presentation state follows simulation ticks, render-only interpolation does not advance simulated actions, and visual effects can be inspected at a fixed tick. Handle repeated draws without duplicated triggers.
- On reset, despawn, actor ID reuse or definition/asset replacement, dispose or recycle old mixers, effects and visuals. Clear trails and event deduplication.

### Minimum original animation list

| Hero | Sentinel | Rune Roller |
|---|---|---|
| Idle / run | Idle / approach | Idle spin / roll |
| Single slash windup | Anticipation pose | Charge anticipation |
| Slash active pose / follow-through | Cleave | Charge roll |
| Recovery / stagger | Hit recoil / stagger | Crash or stagger |
| Defeat | Defeat | Defeat / core extinguishes |

Start with one swipe and one locomotion cycle. A well-timed strike is more valuable than ten poorly synchronized attacks. A future three-hit combo may reuse the same rig with two additional attack clips; combo progression is a separate design/logic task.

Acceptance: changing the model or disabling animation does not change combat outcomes. Phase stepping, interruption and reset all remain visually correct. A hit never occurs solely because a clip reaches a marker.

## 7. Milestone P3 — Slash trails and distinct attack presentation

### Design

The normal visual should communicate attack direction, reach, force and timing. Debug rings remain available for collision inspection, but they should not be the primary effect during ordinary play.

### Implementation

- Attach two or more sockets to the weapon visual (e.g., blade base and tip). Sample them over the strike phase and generate a short-lived ribbon strip. Fade by age with vertex color/alpha; use an original tapered texture or simple procedural material. Reset the trail between swings and following teleports.
- For the placeholder weapon, generate animated arc strips from attack-facing, sector range/angle and phase progress instead of relying on skeleton sockets. Use eased sweep, tapered ends and a core/edge color treatment. Use the exact sector as the developer overlay.
- Separate windup visuals from active slash visuals. Enemy warning arcs should have consistent readable contrast; player attacks may use anticipation pose/warm-up glow and the stronger trail during the active phase.
- Maintain a visual preset per ability (color, width, duration, shape type, impact variant) independent of gameplay definitions. The visual trail can be stylized without pretending a bigger effect changes reach.
- Emit a directional flash at the attack contact/follow-through point. Use pooled effect geometry; no unnecessary mesh or material allocation every frame.
- Keep normal view uncluttered. Existing lab hitboxes remain an explicit toggle.

Test with one target, two aligned targets, five enemies grouped to one side, and targets outside the sector. The trail must not imply a target is hit through walls or beyond the simulated reach. Verify with the actual contact overlay.

## 8. Milestone P4 — Hit feedback, damage readability, and defeat

### Current event contracts

Existing events include attack (actor id, ability, execution), phase, hit (attacker id, target id, execution, damage), stagger (target id, by, duration), interrupted, status and defeat. Use these as the presentation event bus. A hit can have zero damage under friendly interruption policy, so do not equate every hit event with HP loss.

The existing src/main.js records events and sends them to scene.impact; src/render.js currently stores flash ticks. Extend this boundary instead of using direct gameplay mutation from visual code. Where a richer impact position, incoming direction or ability ID is needed, add optional event metadata from authoritative contact resolution, or use the corresponding view and tracked execution. Do not invent a bone-contact collision system.

### Impact stack

| Layer | Initial approach |
|---|---|
| Contact | Small directional star/fragment burst aligned to incoming strike. |
| Hit flash | Brief material flash on affected actor; restore exact base material values. Use per-instance overrides if materials are shared. |
| Reaction | Recoil pose or procedural body offset; use actual stagger/interruption events for strong reactions. A zero-damage friendly interrupt should read differently from damage. |
| Knockback | Actor visual follows real simulation displacement; optional secondary animation cannot move the real entity. |
| Damage number | Optional value near target; show actual resolved damage, no fabricated critical hit or arbitrary huge numbers. Merge/limit clutter in crowds. |
| Camera | Small amplitude on confirmed heavy impact, one blended response per multi-hit execution rather than additive shaking from five victims. |
| Hitstop | Begin with visual hit pause/recoil emphasis only; true simulation hitstop changes gameplay and requires separate approval/tests. |
| Audio | Optional event hookups for future owned/licensed or generated SFX; visual milestone must work muted. |

Suggested tunable starting visual values (not approved balance): 50–90 ms flash, 100–220 ms particles, 300–500 ms number fade and tiny optional camera impulse. Tune via lab, not hard-coded everywhere.

### Defeat lifecycle

Actors with no HP already leave gameplay collision immediately. Preserve that rule.

Instead of the current immediate disposal, create an independent defeat presentation record from the defeat event/last actor transform. Play a short fall, collapse, fade or construct-shatter effect. For Rune Rollers, dim the core and settle shell pieces. The remains are purely visual: no movement, targeting, hitboxes, AI, pathfinding obstruction or extra damage events. Pool and cap corpses/debris, fade oldest when needed.

Important: the terminal result stops normal simulation and many draw calls. Provide a clearly separate visual update path for short finishing animations/FX when an encounter ends, while lab pause/step remains inspectable. Reset must clear all remnants. Lab revives must retire the corresponding defeat visual and restore its live presenter rather than duplicating the actor.

Avoid graphic gore as a requirement. Magical dust, stone fragments, sparks, cloth settling and defeated silhouettes fit the original fantasy direction.

Acceptance: confirmed hits, legitimate interrupts and deaths produce consistent responses. A three-target attack yields three target reactions but one controlled camera impulse. No long-lived orphan effects after repeated reset or revive. Normal play remains readable at 5–10 actors.

## 9. Milestone P5 — Enemy variety and tactical pressure (separate gameplay pass)

The reference visually features several threat silhouettes. Elemental Blade needs enemies that change the player's decisions, not just higher HP. Introduce one new threat at a time after visual fundamentals are satisfactory.

| Enemy candidate | Purpose | Behavior / counterplay | Animation burden |
|---|---|---|---|
| Sentinel (existing) | Basic melee pressure | Approach through preferred combat slots, telegraph and cleave. A shorter windup or modestly longer step-in reach may punish continuous attacks; test one tuning change at a time. | Low |
| Rune Roller | Displacement and lane pressure | Approach, commit to a clearly telegraphed straight charge, recover or become stunned after impact/wall collision. Avoid charge by moving laterally; exploit recovery. Use existing collision/separation and deterministic swept/substep handling if necessary. | Very low |
| Crystal Caster (later) | Force repositioning | Keep a preferred range, show ground warning, resolve a delayed area attack. Interrupt if caught. | Low |
| Stone Bulwark (later) | Demand target selection / repositioning | Readable front guard or limited stagger resistance, exposed recovery or rear. Do not add arbitrary immunity; test as explicit rules. | Low |
| Large Guardian (later) | Durable elite challenge | Large telegraphed attack, meaningful recovery and tested stagger policy. Dedicated HP bar only when relevant. | Medium |

Implementation note: schema 2 currently supports circle/sector hitboxes, effect types damage/push/stagger/periodicDamage, and a small set of pursue rules. Do not assume the richer behavior, charge, projectile, guard or stat modifiers already exist. Implement minimal new schema and deterministic systems only as needed, update content validation, and add headless tests first.

Keep the current slot/separation system. Do not force enemies into a perfect static circle, add an artificial attacker cap, or eliminate friendly interruption. Reuse preferred positions for approach while permitting ordinary tactical pressure.

Difficulty evaluation:
- Baseline: compare standing still/holding slash, approaching without moving defensively, and intentional repositioning.
- Test 1 sentinel, 3 sentinels, 5 sentinels, and mixed sentinel + Rune Roller encounters.
- Measure player damage taken, time to clear, attacks attempted/landed, interruptions, and how often enemies become stuck or cluster.
- A 3-hit KO for a regular enemy can be appropriate if enemies create pressure; do not simply multiply enemy HP.
- Test timings, reach and mobility in isolation before permanently changing defaults.
- Do not make unavoidable contact damage, arbitrary stagger immunity, or compulsory dodge/parry the default solution.

## 10. Proposed elemental fighting styles (design proposals, not locked rules)

The user wants the Elemental Blade to change elements and have different effects. The core combat decision should be choosing the element based on what the player wants to accomplish against a group of enemies.

Keep the sword model unchanged across elements; alter its emissive channels, trail, impact and ability behavior. Reuse animations where practical.

| Element | Tactical role | Proposed attack geometry/effect | Tradeoff |
|---|---|---|---|
| Fire | Group damage | Wide forward cleave; possible burn using the existing periodicDamage effect. | Requires enemies to cluster in the arc; less control. |
| Lightning | Alignment and reach | Narrow forward line or piercing energy slash across multiple enemies. | Less coverage when surrounded; reward positioning. |
| Ice | Crowd control | Close frost burst with a proposed movement slow, or a short stagger-based prototype using the existing effect system. | Less direct damage; creates time to reposition. |
| Earth | Space creation | Close shockwave with push and possibly stagger. | Pushes foes apart, potentially reducing follow-up cleave coverage. |

### Suggested first test

Start with Fire and Earth only because existing sector/circle hitboxes and periodicDamage/push/stagger effects already support prototypes. Assign their abilities explicit IDs. Fire: wide forward damage, Earth: short-range circle push. Establish the difference through player decisions before adding more elements.

Lightning requires a new line/box hitbox (or narrowly tapered sector as a temporary approximation, clearly labeled). For a true line test, extend src/combat.js contact geometry and src/content.js validation; test near edges, target radius, orientation, multiple targets, and misses. Ice slow requires a real status modifier affecting voluntary movement, with stacking/refresh rules and tests; the existing periodic damage system does not implement slow.

### Element switching implementation

Use a small data-driven elemental mapping: selected element, ability ID, presentation preset, optional explicit effects. Prototype switch input before adding a full ability wheel. Changes must enter through sim.enqueue or another explicit validated authoritative command. The current command queue keeps the last command per actor per tick, so include switch and attack in a single command or define and test their ordering; never silently overwrite movement.

Proposed rule: lock the selected ability/element to the current execution when the attack begins. Switching changes the next attack, without altering a live execution or bypassing recovery/cooldown. This is a proposal for approval, not an existing rule. Keep the ability ID and execution ID stable in the event log. Preserve current phase commitment and one hit per target. Ensure switch selection is visible through the sword and compact HUD.

Do not implement elemental reactions, resistances, stamina, skill trees, crafting, mana or complex cooldown economies in the first elemental prototype unless the owner approves a clear tactical reason.

Example encounter decision: two sentinels approach together and a roller charges from the flank. Fire can hit the clustered sentinels, but Earth may create enough space to avoid being trapped. Later, Lightning rewards lining enemies along a lane and Ice can slow pursuit. Each element should solve a different positioning problem.

## 11. Milestone P6 — Original environment and presentation polish

Build one small Crystal Ruins combat encounter first. This is a presentation test, not level-generation work.

- Replace the test floor appearance with original modular slate-blue stone paving, darker soil, angular grass/magenta foliage, cyan crystals, ruined pillars, low walls and small decorative props.
- Keep traversable areas and actual colliders obvious; decorative objects must not secretly block the player or let enemies exploit invisible collisions.
- Use simple flat-shaded materials, modest directional shadows, ambient fill and localized magical glow. Preserve contrast between characters/telegraphs and the environment. Avoid overly dark backgrounds, excessive postprocessing and bright noisy floor markings.
- Match the established geometric heroic fantasy style rather than reproducing the reference's stone courtyard.
- Reuse meshes/materials and instance decorative modules where practical. Budget for the owner's GTX 1650 and eventual Godot port; measure performance rather than adding effects indiscriminately.
- Keep a clean debug arena toggle for repeatable combat test cases.
- Default to a readable HP bar and compact elemental indicator. Optional enemy HP bars should aid decisions without covering the scene. Separate boss bar from regular foe UI only when a boss exists.

Acceptance: normal play reads immediately at top-down scale, enemy warnings remain distinct from allied effects, and the debug arena still supports the original tests.

## 12. Recommended work order

| Milestone | Deliverable | Completion proof |
|---|---|---|
| Baseline | Audit and record current controls, test outputs and sample encounter results. | Existing tests and build results documented. |
| P1 | Follow camera and correct aiming with debug framing retained. | Aim and lab tests at different zoom/layouts. |
| P2 | Hero/one enemy presentation abstraction, animation and fallback. | Same simulation outcomes with/without models. |
| P3 | Original slash trails and readable windup/active effects. | Active-phase and multi-target visual test. |
| P4 | Event-driven impact, recoil and defeat rendering. | Multi-target hit/defeat/revive/reset tests. |
| P5 | Mixed encounter with sentinel + Rune Roller, tuned baseline. | Repeatable measured playtest and distinct counterplay. |
| Element proof | Fire vs Earth; test switching and tactical differences. | Simulation regression tests and owner feedback. |
| P6 | One polished Crystal Ruins test area. | Stable performance, readable combat, preserved clean lab. |

P1–P4 are primarily presentation and should not rebalance the game. P5 and element proof contain new gameplay and require explicit proposed rules and verification. The owner can choose later to switch the order of P5 and element proof.

## 13. Testing and Godot migration

Run npm test, npm run positioning, npm run parity, and npm run build when appropriate (npm.cmd equivalents on Windows if needed). Report pre-existing failures rather than hiding them. Verify ElementalBlade.html and the development build after source changes. Update packaging explicitly if introducing external assets.

Keep existing lab options and expose presentation controls: camera mode/zoom, trails on/off, flash intensity, particles, damage numbers, shake, defeat remnants and visual mode. Preserve visual debugging and step-through.

Required regressions:
- Single, multiple and missed attacks; sector/circle boundary checks.
- Same-tick trades and enemy-on-enemy interruption.
- Stagger prevents attack initiation and ends interrupted execution.
- Model/VFX/camera mode does not alter authoritative outcomes for equivalent command streams.
- Aim correctness while zooming, resizing and opening the lab.
- Spawn/despawn, reset, revive, game over and clean arena restart.
- 1, 3, 5, 10 enemies; verify readable visuals and bounded resource use.
- Runtime timing, range and effect overrides remain reflected by presentation.
- Any new line shape, status, ability-switch or enemy behavior receives targeted headless tests.

Godot mapping for later:
- Simulation actor/definition/event structures -> equivalent pure gameplay classes/resources and typed signals.
- Entity presentation -> Node3D with interchangeable model/skeleton/AnimationPlayer/AnimationTree.
- Camera -> orthographic Camera3D following the actor.
- Attack ribbon -> mesh/particle presentation driven by authoritative phases.
- Impact/defeat visuals -> pooled scenes driven by hit/stagger/defeat events.
- Keep navigation, collision shapes, world units and combat math independent of visuals.

Don't port to Godot during this pass. Avoid sacrificing the current web prototype's testability.

## 14. Instructions to the receiving coding agent

1. Read the architecture handoff, README, and actual source/tests. Reconcile this proposal with the current code rather than assuming stale details.
2. Establish baseline; do not delete or replace the project. Identify files and subsystems affected.
3. Start with P1 and implement one milestone at a time. Use existing systems wherever possible.
4. For each milestone, document changes, assumptions, new controls, verification, known limitations and a quick 2-minute playtest.
5. Keep tuning values editable and distinguish presentation choices from gameplay rules. Do not invent permanent game rules merely to complete an implementation.
6. Test and rebuild before reporting completion. Do not claim visual polish without inspecting a rendered playtest.
7. Provide a clean rollback path and avoid unrelated changes.
8. Do not copy the reference project's particular asset designs, models, animations, UI or levels.

### Success criterion for the next iteration

The player can enter a small encounter, move naturally in a readable player-centered camera, swing the existing sword with a convincing wide trail, strike multiple enemies, observe individual reactions and defeats, and repeat the same scenario in the combat lab. The system remains testable and modular. The result should look and feel like the player's actions have consequences, while the elemental mechanic remains an original tactical identity.

A visually polished fight is necessary but not sufficient. Before expanding beyond the first encounter, verify that the player must make meaningful choices about attack direction, positioning, enemy priority and elemental switching.
