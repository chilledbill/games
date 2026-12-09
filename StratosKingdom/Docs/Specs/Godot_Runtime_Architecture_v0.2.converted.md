Version 0.2 \| December 2026 \| Proposed architecture

## Purpose

Define state ownership, execution order, movement, hit resolution and
cleanup for the KH2FM base-form prototype in Godot 4 .NET / C#. Start
with a capsule and floating sword; generated models are presentation
only.

## Established project constraints

- Single-player first; future two-player local co-op with independent
  split-screen cameras and controllers. Remote play may use Steam Remote
  Play Together or Parsec. Native networking is out of scope.

- Prioritize human-readable code, fast iteration on a low-end laptop,
  and component-based OOP. Avoid speculative infrastructure and deep
  inheritance.

- Use the existing GAS-Lite specification for ability definitions,
  execution, attributes, tags, effects and cues. This document defines
  runtime coordination; it does not replace that framework.

## Non-negotiable runtime invariants

| **Rule**                     | **Meaning**                                                                                                    |
|------------------------------|----------------------------------------------------------------------------------------------------------------|
| One owner per state          | The AbilitySystemComponent (ASC) owns action arbitration; movement owns body motion; attributes own HP and MP. |
| One simulation               | All actors share a physics world; adding a local player must not create another combat simulation.             |
| One explicit execution order | Gameplay changes happen at defined simulation boundaries, not in arbitrary signal callbacks.                   |
| Scoped runtime ownership     | An execution releases only its own tags, hitboxes, modifiers and motion handles.                               |
| Presentation is a consumer   | Animation, camera, audio and HUD observe results; they cannot authorize hits or damage.                        |

## Reading guide

1\. Ownership and dependencies • 2. Simulation order • 3. Time and
hitstop • 4. Movement and collision • 5. Combat interactions • 6.
Lifetime and split-screen • 7. Tuning, diagnostics and portability • 8.
Implementation and verification • 9. Revision history

Status: architecture proposal aligned with KH2FM Master v2.1 and
GAS-Lite v0.2. Runtime defaults are not verified KH2 behavior or
measured performance.

# 1 Ownership and dependencies

Each character is a CharacterBody3D scene with explicit component
references. The scene is responsible for wiring components together;
component methods own their own data and expose narrow, typed
interfaces.

| **Authoritative owner**      | **State and responsibilities**                                                                               |
|------------------------------|--------------------------------------------------------------------------------------------------------------|
| World / CombatWorld          | World tick, actor registration, simulation phases, contact queue, spawn/despawn queue and arena reset.       |
| InputController (per player) | Device assignment, raw input, command edges and input buffer; never changes HP or activates hitboxes.        |
| EnemyBrain                   | AI decisions and target suggestions; submits the same gameplay requests as player input.                     |
| ASC (per actor)              | Ability grants, exclusive action slot, activation and cancel permissions, execution lifecycle and cooldowns. |
| TagContainer / AttributeSet  | Owned tag grants; authoritative HP, MP and other attributes. ASC and resolver request mutations.             |
| MovementController           | Velocity, grounded state, collision integration, scoped motion requests and actual movement.                 |
| TargetingController          | Current lock-on target, selection and invalidation.                                                          |
| CombatResolver               | Hit validation, duplicate policy, defense, damage/effect outcomes and reaction requests.                     |
| Player presentation / HUD    | Camera, visual poses, sound, displayed attributes and player-specific feedback.                              |

## Dependency direction

Input or AI → ASC → ability execution → movement / targeting / hit
detection → resolver → attributes, effects and reaction requests.
Presentation and diagnostics subscribe to results. Use direct calls for
required operations and local signals for notifications. Do not activate
a new ability from a cue or collision signal.

## Readable contracts

Illustrative C# contracts; align with GAS-Lite v0.2. ASC is the sole
action authority; do not introduce a competing CombatController.

ActivationResult RequestAbility(StringName id, AbilityContext
context);  
void SubmitMotion(MotionRequest request);  
void QueueContact(HitContext contact);  
HitResult ResolveHit(HitContext contact);  
ActorDebugSnapshot GetDebugSnapshot();

# 2 Simulation order

CombatWorld advances at fixed 60 Hz in \_PhysicsProcess(double delta).
Render independently with optional VSync/cap and physics interpolation;
\_Process handles presentation. \_Input captures per-device edges.
Components must not tick themselves a second time.

| **Phase**              | **Required behavior**                                                                                                                                                     |
|------------------------|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| 0\. Begin tick         | Advance world tick; snapshot eligible actors, expire world-time effects and invalidate stale references.                                                                  |
| 1\. Gather intent      | Drain captured controller edges; sample movement input; evaluate AI; enqueue requests in stable order.                                                                    |
| 2\. Arbitrate actions  | Resolve forced reactions already pending, then voluntary requests. Validate before committing costs; reserve the ASC action slot.                                         |
| 3\. Evaluate timelines | Evaluate local tick k and its half-open windows \[start, end); submit motion and schedule hit queries. Frozen actors do not advance their timelines.                      |
| 4\. Move bodies        | Resolve scoped motion, jump/fall and velocity; MoveAndSlide() once per eligible body. Refresh grounded/facing. 30 Hz reference velocity subcadence only where applicable. |
| 5\. Gather contacts    | Use explicit physics queries for active attack volumes after movement; build candidate records without applying damage.                                                   |
| 6\. Resolve combat     | Validate contact batch, compute defense and damage outcomes, commit results in stable order, queue forced reactions and cleanup.                                          |
| 7\. End tick           | Apply forced interruptions and lifecycle changes; complete timelines, advance eligible local clocks, flush cues and trace; process queued despawns.                       |

## Timing convention

An ability starting at tick T evaluates local tick 0 in phase 3 of T. A
window \[6, 11) is active at local ticks 6–10. Completion occurs after
evaluating the final tick. Activation checks read the window for the
current local tick, not a stale tag from the previous tick; keep derived
window tags synchronized at the start of arbitration.

## Engine boundary

Do not assume Area3D overlap notifications reflect movement performed
earlier in the same callback. For precise sword timing, prefer explicit
shape queries or swept tests at the defined contact phase; prototype and
verify query behavior in the pinned Godot version. Area callbacks can
queue contacts for a documented later phase. Render interpolation must
not change collision results.

# 3 Time, pause and hitstop

Use integer tick counters for gameplay durations. At 60 Hz, one tick is
approximately 16.67 ms. Avoid mixing frame counts, elapsed seconds and
independent Timer nodes for the same combat action.

| **Clock**      | **Advances when**                              | **Used for**                                                                     |
|----------------|------------------------------------------------|----------------------------------------------------------------------------------|
| World tick     | Simulation is running; global pause stops it.  | Cooldowns, MP recharge, ordinary timed effects, persistent spell lifetimes.      |
| Actor tick     | World runs and actor is not in hitstop.        | Attack phases, combo and cancel windows, scoped action protection, actor motion. |
| Real / UI time | Even during pause if UI processing is enabled. | Input capture, menu interactions, debug interface and profiling.                 |

## Hitstop policy

- A hit result may request hitstop for its attacker and defender. Apply
  the request starting on the next world tick. Overlapping hitstop
  requests use the maximum remaining duration rather than summing by
  default.

- Frozen actors keep existing state but do not move, progress abilities
  or produce new melee hit queries. They can still receive external hits
  unless protected; reactions are committed according to the same
  resolver rules.

- Capture input edges during hitstop and evaluate them after the freeze.
  Use actor-time expiry for buffered action inputs so a short freeze
  does not consume the entire buffer. Clear input buffers on death and
  full reset.

- Hitstop must not globally freeze an unrelated local player, persistent
  projectile or shared encounter timer. Do not use global engine time
  scale for ordinary hitstop.

## Pause, single-step and slow motion

A world pause stops combat phases and clock advancement while the debug
UI remains responsive. Single-step requests exactly one world tick,
including expiry and hitstop bookkeeping, then returns to pause. Test
pause behavior with physics queries, movement, queued callbacks and
persistent actors. Debug slow motion may reduce simulation pacing; it
must not change authored tick counts or phase order.

## Example: four ticks of hitstop

Hit resolves at world tick 100. Actor freezes during ticks 101–104 and
resumes its action at tick 105. Other actors and world-time effects
continue. Input captured during the freeze remains eligible according to
its buffer rules. This is a proposed example, not KH2 frame data.

# 4 Movement and collision

## One writer for body motion

MovementController is the sole gameplay writer of CharacterBody3D
velocity and position during normal simulation. Abilities submit typed,
scoped MotionRequests. Teleports, spawns and resets use explicit world
operations, never arbitrary transform writes inside attack scripts.

| **Motion source**               | **Default policy**                                                                                                                                                                  |
|---------------------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Death / scripted immobilization | Suppress voluntary movement; allow explicitly approved death motion.                                                                                                                |
| Forced hit reaction / grab      | Overrides voluntary ability and locomotion movement. Release on end or interruption.                                                                                                |
| Attack or dodge motion          | Authored displacement curves or explicit air pursuit; no unrestricted ground homing. Overrides locomotion only for its owned interval.                                              |
| External forces (e.g. Magnet)   | Add bounded acceleration or a scoped override as defined by the effect; cannot silently defeat a higher-priority grab.                                                              |
| Normal locomotion               | Camera-relative intent when permitted. Base Sora starts/stops immediately; turn separately. Reported velocity recomputation at 30 Hz holds across two 60 Hz ticks where applicable. |
| Gravity / vertical velocity     | Separate vertical channel; use KH2-style jump/fall curves. Scoped overrides and collision/floor constraints apply.                                                                  |

Resolve horizontal and vertical channels separately. For equal-priority
requests, choose a documented stable ordering or reject conflicting
exclusive requests. Do not rely on whichever script happens to write
velocity last. Use actual displacement to detect blocked lunges; never
force passage through walls.

## Collision categories

| **Category**            | **Use**                                                      |
|-------------------------|--------------------------------------------------------------|
| World / bodies          | Movement, terrain, walls and character spacing.              |
| Attack hitbox / hurtbox | Damage candidate queries only; no physical pushing.          |
| Targeting / awareness   | Lock-on and AI detection; separate from physical collisions. |
| Interaction / trigger   | Doors, pickups and arena boundaries; not combat damage.      |

## Project conventions

Use meters, m/s, Y up, local -Z forward and integer combat ticks. C#
angles use radians unless labeled degrees. Convert source units and
Y/forward conventions at import. Document layer masks; team checks
govern friendly fire.

# 5 Combat interaction policy

These are proposed runtime defaults, not confirmed KH2 rules. KH2
gameplay policy in Master v2.1 takes precedence. CombatResolver owns hit
outcomes; HitResult records source, target, execution/hit IDs, damage,
reaction, impulse and reason.

| **Situation**                | **Proposed resolution**                                                                                                                                                                                                                                                                |
|------------------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Simultaneous valid attacks   | Collect contacts before applying reactions. Eligibility and defenses use the pre-resolution snapshot; allow trades. Sort outcomes by stable actor/execution/hit IDs. Aggregate same-tick damage and reactions before committing death; do not let iteration order erase a valid trade. |
| Guard on contact tick        | An eligible guard established in phase 2 is active for phase 6 if its timeline permits. Test incoming direction against the defender’s facing; blocked hits produce a distinct result.                                                                                                 |
| Invulnerability / Reflect    | Check eligibility and duplicate policy, then immunity, then guard/reflect interception. Reflect retaliation is queued, not recursively resolved inside the current hit.                                                                                                                |
| Repeated contacts            | Stable live attack/event ID and target ledger; apply group eligibility, consecutive-hit row selection and re-hit interval. Immune/rejected registration follows explicit KH2 policy; no repeated overlap damage.                                                                       |
| Multiple staggers / launches | Choose strongest qualifying reaction for the tick, with stable tie-breaker. Default refresh stagger to max remaining duration; cap or modify via game-specific rules.                                                                                                                  |
| Target dies or disappears    | Invalidate target handle. A committed attack follows its documented whiff/retarget policy; no automatic warp to a new target.                                                                                                                                                          |
| Cost / cancellation          | Commit once at authored tick; default activation. No generic melee cooldown. Cure/MP Charge follow master spell policy; failures spend nothing.                                                                                                                                        |
| Wall / ledge                 | Collision limits movement; do not teleport through obstacles. Define arena boundary or fall recovery separately.                                                                                                                                                                       |

## Forced reaction arbitration

Death outranks all actions; then forced interruption (stagger, launch or
grab), then legal voluntary cancellation and normal transitions. Resolve
same-tick hit outcomes before executing forced reactions. The ASC ends
the old execution exactly once, releases its handles and starts any
eligible reaction. Guard-break, boss revenge and combo-specific
modifiers belong to game policy, not generic GAS-Lite infrastructure.

# 6 Lifetime and local co-op readiness

## Spawn, reset and despawn

CombatWorld maintains an actor registry with stable runtime IDs. Scene
instances are registered after wiring their components. Iterate a
snapshot of the registry each tick; defer structural changes to the
end-of-tick phase. References to destroyed or reset actors must be
checked before use; IDs must not silently refer to a new actor in the
same encounter.

- Ability execution: owns temporary tags, hit windows, timers, motion
  handles and callbacks. End exactly once on completion, interruption,
  death or reset.

- Persistent projectile or spell field: owns its own lifetime and hit
  records. Its definition explicitly states whether it survives caster
  death or interruption. Store source identity/team and required effect
  data independently of a live caster reference.

- Reset: stop new requests; terminate all executions and persistent
  actors, clear contacts/commands/effects/timers, restore preset actors
  and seed, then resume. Reset does not restart the engine or silently
  alter authored Resources.

## Future two-player split screen

| **Shared once**                                                                                                  | **Independent per player**                                                                             |
|------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------|
| CombatWorld, 3D world and physics simulation; enemy registry; encounter progression; collision and hit resolver. | Device ID, input buffer, character/ASC, HP/MP, lock-on, camera rig, viewport, HUD and camera feedback. |

Use a player-session/controller assignment layer, not a global Player
singleton. Filter controller events by device and retain per-device
action state; do not assume global Input polling distinguishes two
controllers. On disconnect, clear held inputs and pause or disable the
affected slot according to the eventual co-op policy.

Future rendering: two SubViewports viewing the same World3D, each with
its own active Camera3D and HUD. Keep the simulation outside the
viewport-specific presentation branches. Disable or omit the second view
in single-player. Test camera isolation and device routing early with a
second actor controlled by scripted inputs; actual split-screen UI and
joining are deferred.

## Co-op decisions still open

Join/leave behavior, respawn/revive, camera layout orientation, enemy
aggro, tethering or arena boundaries, friendly fire, loot, progression
and pause ownership require design choices later. Steam/Parsec handle
streaming and input transport, not these gameplay rules; host rendering
cost and latency must be measured.

# 7 Tuning, diagnostics and portability

## Definition versus runtime state

Treat shared ability Resources as authored definitions. The Combat Lab
edits an isolated working copy and snapshots relevant values at
activation. Apply changes to future executions by default; never
silently change an active attack or another character’s settings. Show
which definition version is active.

| **Tool action**   | **Behavior**                                                                                                                                                                                       |
|-------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Apply / compare   | Validate values, apply override for future activations, show differences from saved definition.                                                                                                    |
| Save / revert     | Explicitly save to the selected project definition in development mode, or export a patch for manual review. Revert restores the prior authored version.                                           |
| Diagnostic export | Local bounded log: build ID, engine version, preset/seed, actor IDs, relevant definition values, input edges, world and actor ticks, requests, tags, movement overrides, hit outcomes and cleanup. |
| Reproduction      | Restore preset, seed and tuning snapshot; replay recent inputs if supported. Label replay as best-effort, not deterministic physics.                                                               |

## Project portability

- Pin Godot 4 .NET and compatible .NET SDK in README and diagnostics.
  Commit project.godot, .csproj, source scenes, C# scripts and
  Resources. Ignore .godot/ caches and local build outputs.

- Use res:// and user://; no machine-specific paths. Document launch,
  dotnet build and C# test/headless scene commands for the pinned
  toolchain.

- Maintain low-end and desktop graphics presets. Keep Compatibility
  renderer support and 60 Hz combat as initial targets. Benchmark one
  view and two views separately when co-op is implemented.

- Separate authored ability IDs from runtime actor/execution IDs. Follow
  the master folder layout (Scripts/Abilities, Scripts/Combat,
  Scripts/Core, Data, Tests, Docs), or existing agreed equivalents;
  never duplicate frameworks.

## Human-readable implementation

Prefer named functions for phases and explicit typed references. Keep
one short coordinator method showing the execution order; delegate
actual work to components. Add comments explaining priorities and
unusual rules, not obvious syntax. No generic event bus, custom
scripting language or dependency injection framework is required.

# 8 Implementation and verification

Follow Master v2.1 phase gates. First build is phases 0–2 only;
implement the smallest coordinator and runtime handles required for
movement and basic melee. Later stages below are cross-references, not
authorization to expand scope.

| **Stage**                 | **Exit criterion**                                                                                                       |
|---------------------------|--------------------------------------------------------------------------------------------------------------------------|
| 1\. Runtime skeleton      | Master phases 0–1: one actor and dummy, tick phases, movement/camera, reset and interpolation.                           |
| 2\. Melee / defense       | Master phases 2–3, then 5–6: basic melee, contextual combos, later guard/dodge and cleanup.                              |
| 3\. Aerial / magic        | Master phase 4 then phase 8: gravity handles, later spell lifetime/MP and shared resolver.                               |
| 4\. Multi-actor readiness | Cross-cutting isolation tests: scripted second actor; actual split screen deferred.                                      |
| 5\. Deferred co-op        | Only after core combat is approved: actual split-screen, device join/leave, per-view feedback and performance profiling. |

## Required regression tests

| **Test**                    | **Pass condition**                                                                                           |
|-----------------------------|--------------------------------------------------------------------------------------------------------------|
| Same-tick guard / hit trade | Guard uses active window; proposed stable trade policy survives reversed actor order.                        |
| Hitstop isolation           | Frozen actor resumes on expected tick; unrelated actor and world effects continue; buffered inputs survive.  |
| Motion interruption         | Cancel a lunge or gravity override; no stale motion handle or second velocity writer remains.                |
| Collision / hit policy      | No duplicate damage, group/interval rules pass, wall stops root movement, whiff exits normally.              |
| Lifetime / reset            | Death, projectile expiry and repeated resets leave no orphaned tags, queries, callbacks or pending commands. |
| Two-actor isolation         | Both use the same authored Resource yet have independent HP, MP, targets, cooldowns and inputs.              |
| Pause / tuning              | One step advances exactly one world tick; applying a tuning change affects only intended future executions.  |

## Approval gate

Run relevant headless tests and personally test controller feel before
committing a mechanic. Record exact engine version, test failures,
performance measurements and unresolved policy choices. The
specification is not evidence of implemented behavior; validate it
against a minimal playable prototype before treating defaults as final.

# 9 Revision history and document authority

## December 2026 — v0.1

Original architecture proposal: reusable ability framework and runtime
coordination for a capsule-based action combat prototype.

## December 8, 2026 — v0.2

- Migrated runtime contracts, callbacks and toolchain to Godot 4 .NET /
  C#.

- Separated fixed 60 Hz combat from interpolated, independently rendered
  frames; limited 30 Hz velocity subcadence to applicable reference
  behavior.

- Aligned immediate ground movement, authored displacement, jump/fall,
  group hit records and MP/cancel policy with master behavior.

- Clarified single ASC action authority, explicit simulation phases,
  per-player inputs and deferred co-op.

- Aligned milestones, regression tests, diagnostics and repository
  conventions with the master.

## Cross-document contract

Runtime rules define proposed same-tick resolution, clock and lifetime
policy. They do not establish original KH2 frame data; replace
provisional policies only with documented evidence and tests.

The KH2FM Master Specification v2.1 governs gameplay behavior and phase
scope; GAS-Lite v0.2 governs ability ownership and contracts; Runtime
Architecture v0.2 governs world scheduling, physics and lifecycle. No
document may introduce a competing action state machine. If a conflict
remains, stop and record it before implementation.

## Verification status

Documentation revision only. No Godot project build, runtime tests or
independent KH2 game-data extraction were performed. Exact unverified
parameters remain provisional. Pin the Godot .NET version, SDK and
upstream reference commit before implementation.
