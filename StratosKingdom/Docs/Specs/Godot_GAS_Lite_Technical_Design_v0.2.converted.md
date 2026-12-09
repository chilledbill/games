Reusable C# ability framework for single-player-first action combat

Technical design specification • Version 0.2 • December 2026

## Purpose

Build a small, reusable ability framework inspired by Unreal Engine’s
Gameplay Ability System (GAS). The first consumer is a third-person
combat prototype inspired by Kingdom Hearts II Final Mix, focused on
base-form Sora-style combat, controller input, ground and aerial combos,
defensive actions and magic. Use a capsule character and procedurally
animated floating sword to avoid animation dependencies.

## Design priorities

- Fast iteration: tune attacks and spells through Resources and a live
  Combat Lab, with immediate encounter resets.

- Reuse: player input and enemy AI request abilities through the same
  interface. Keep the framework independent of camera and game-specific
  content.

- Debuggability: explain every rejected request, trace every meaningful
  state change, and guarantee cleanup on interruption.

- Low overhead: Godot 4 .NET / C#, Compatibility renderer, simple
  geometry, fixed physics ticks, no unnecessary dependencies.

## Scope and decisions

Original framework proposal, not Unreal GAS or verified KH2 internals.
Single-player first; independent per-player state supports later local
co-op. No native networking, prediction, rollback or universal
framework. All sample timings are provisional.

## Document map

1 Architecture • 2 Definitions and runtime • 3 Activation and timing • 4
Tags, effects and damage • 5 Ability examples • 6 Debugging and
iteration • 7 Project layout and delivery • 8 Verification and rules • 9
Revision history

# 1 Architecture

Use component-based OOP. The AbilitySystemComponent (ASC) is the sole
authority for exclusive combat actions, activation, cancellation and
ability ownership. Do not add a second independent action state machine;
an internal action slot and phase are sufficient.

Controller input / Enemy AI  
\| RequestAbility(id, context)  
v  
AbilitySystemComponent (per actor)  
\|-- TagContainer + AttributeSet  
\|-- AbilityExecution + Effect instances  
\|-- CombatResolver (shared rules)  
\|-- ComboResolver (game-specific)  
\|  
+--\> Movement / Targeting / Hit detection  
+--\> Cue signals --\> Sword visuals / Camera / Audio  
+--\> Trace events --\> Combat Lab / Diagnostic export

| Module                       | Responsibility                                                                  |
|------------------------------|---------------------------------------------------------------------------------|
| Actor / CharacterBody3D      | Owns physical body, components and lifetime. No ability-specific attack logic.  |
| ASC                          | Registers abilities, checks eligibility, owns active execution and transitions. |
| AbilityDefinition / Resource | Read-only authored parameters, tags, timing, cost and behavior type.            |
| AbilityExecution             | Per-activation runtime state, elapsed ticks, hit records and cleanup handles.   |
| Movement / targeting         | Physics integration, lock-on, facing, motion requests and constraints.          |
| CombatResolver               | Resolves incoming hit, guard, immunity, damage, stagger and impulse.            |
| Cue dispatcher               | Presentation notifications only; visuals never determine damage or eligibility. |
| Input / AI                   | Requests actions, selects targets. Never bypasses ASC rules.                    |

## Dependency rule

Framework depends on explicit actor interfaces, not concrete player or
enemy classes. Game-specific combo selection, revenge rules and spell
behaviors live above the framework. Use direct typed calls for required
operations and signals for observation; avoid a global event bus for
authoritative combat decisions.

# 2 Definitions and runtime

## AbilityDefinition (Resource)

| Field                        | Purpose                                                                                                                   |
|------------------------------|---------------------------------------------------------------------------------------------------------------------------|
| id / behavior                | Stable StringName ID; implementation type or executor resource.                                                           |
| required_tags / blocked_tags | Eligibility predicates. All required tags must exist; no blocked tag may exist.                                           |
| duration / timeline          | Duration in ticks; independent hit, chain, magic, finisher, turn, guard, gravity and protection windows; one-shot events. |
| cancel_windows               | Tick intervals, allowed destination categories and hit/whiff conditions.                                                  |
| cost / cooldown              | Attribute costs, cooldown ticks and explicit commit timing.                                                               |
| targeting / motion           | Range, tracking, lunge, gravity policy and target requirements.                                                           |
| effects / cue IDs            | Payload for hit, healing or other outcome; presentation identifiers.                                                      |

Use specialized resources such as MeleeData and ProjectileData where
parameters diverge. Do not build one giant Resource with dozens of
unrelated fields. Treat .tres definitions as immutable at runtime; the
Combat Lab edits isolated copies and applies them to the next
activation.

## AbilityExecution (runtime object)

Owns execution ID, actor/target, definition snapshot, local tick,
independent windows/events, commit and cleanup state, live attack IDs
and contact confirmation. Target hit ledgers belong to CombatResolver;
shared Resources remain immutable. Persistent actors own their
lifetimes.

## Suggested API contracts (illustrative C# signatures)

ActivationResult RequestAbility(StringName id, AbilityContext ctx);  
ActivationResult CanActivate(StringName id, AbilityContext ctx);  
void CancelActive(StringName reason);  
EffectResult ApplyEffect(EffectData effect, EffectContext ctx);  
ActorDebugSnapshot GetDebugSnapshot();

These are interface proposals, not runnable code. Use typed
result/context classes as needed, stable IDs, and explicit reason codes
such as MISSING_TAG, CANCEL_CLOSED, NO_TARGET, INSUFFICIENT_MP and DEAD.

# 3 Activation and timing

## Activation lifecycle

1.  Request: capture input or AI intent, target and request tick.
    Optionally buffer a failed transient request until expiry.

2.  Validate: check grant, actor lifetime, target, tags, costs, cooldown
    and transition permissions without side effects.

3.  Transition: reserve the exclusive action slot; if a legal cancel is
    required, terminate the previous action and release its owned state.
    Revalidate relevant conditions before starting.

4.  Start: create execution, grant owned tags, initialize phase and
    motion. Commit cost/cooldown at the defined tick; default is
    activation.

5.  Tick: advance timeline, activate hit windows, apply motion, dispatch
    cues and evaluate permitted follow-up requests.

6.  End: complete or interrupt once. Disable hitboxes, release tags and
    motion overrides, disconnect callbacks and clear the slot. Emit end
    reason.

## Simulation and input

Fixed 60 Hz combat in CombatWorld; independent rendering and
interpolation. Integer local ticks, half-open windows \[start, end).
Per-player input edges captured during hitstop; actor-time buffer
expiry. Default cooldowns/effects use world ticks. See Runtime v0.2 for
phases.

Runtime v0.2 owns phase order: begin → intent → arbitration → timelines
→ movement → contacts → resolve → end. Resolve forced reactions before
voluntary transitions. Never re-enter activation inside hit callbacks;
new contact flags affect the next legal arbitration.

## Combo and movement policy

ComboResolver chooses a move using ordered contextual rows, ability
gates, target geometry, counters, anti-repeat and fallback (Master
v2.1). Ground whiffs do not advance count without Combo Master; air
whiffs do per reported observation. ASC alone validates/commits
transitions; MovementController alone writes motion.

# 4 Tags, effects and damage

## Gameplay tags

Use StringName identifiers and exact-match queries initially. Dotted
names organize categories; do not assume automatic parent matching.
Track each tag grant by owner or handle; multiple grants of the same tag
must coexist. Remove only the grant owned by the ending ability or
effect. Derive grounded/airborne from movement; do not let an ability
silently overwrite physical truth.

State.Grounded State.Airborne State.Attacking  
State.Guarding State.Invulnerable State.Staggered  
Window.Combo Window.DodgeCancel Window.GuardCancel  
Ability.Attack.Melee Ability.Magic Ability.Defense

## Attributes and effects

| Type              | Initial behavior                                                                                                    |
|-------------------|---------------------------------------------------------------------------------------------------------------------|
| Attributes        | HP/max HP, MP/max MP, attack power and stagger resistance as needed. Clamp resource values and emit old/new values. |
| Instant effects   | Damage, heal, MP spend, stagger and impulse; use explicit payload and source context.                               |
| Timed effects     | Add when needed for protection, status or buffs. Instance owns expiry, modifiers and tags.                          |
| Modifiers         | Start with flat additions and explicit multipliers in a documented order. Avoid a general formula language.         |
| Persistent actors | Projectile, magnet field or barrier scene with source, lifetime, hit policy and cleanup rules.                      |

## Incoming hit resolution

Hitboxes report candidate contacts, not damage. A HitContext carries
source, target, execution ID, hit ID, damage, element, stagger, impulse
and defense flags. Resolver checks validity and duplicate-hit policy,
then invulnerability and guard/reflect interception, then resistance and
damage. Apply stagger/launch/knockback according to the outcome; emit a
HitResult describing blocked, immune, hit or rejected. Update boss
revenge only from qualifying confirmed outcomes.

Use live attack/event IDs and target ledgers: group eligibility,
consecutive-hit variants and explicit re-hit intervals. Zero interval
means once per live event/target. Registration of ineffective contacts
follows game policy. Persistent attacks may outlive cast if declared.

# 5 Ability examples

Start with a few behavior implementations and reusable operations: face
target, request movement, activate hitbox, spawn projectile, apply
effect, grant scoped tag, dispatch cue and wait for tick. Plain
functions are sufficient until repeated behavior justifies a task class.

| Ability                  | Implementation and reusable pieces                                                                                                |
|--------------------------|-----------------------------------------------------------------------------------------------------------------------------------|
| Ground Slash             | Authored root displacement, legal tracking windows, swept logical hitbox, reaction and combo window.                              |
| Aerial Slash             | Melee behavior with aerial eligibility and scoped gravity/motion policy.                                                          |
| Guard                    | Active frontal interception, guard cue, optional counter window; no separate damage pipeline.                                     |
| Dodge Roll               | Motion request, timed invulnerability tag, recovery; release state on interruption.                                               |
| Blizzard                 | Spawn a projectile with lifetime and hit payload; uses shared resolver on contact.                                                |
| Cure                     | Spend MP per authored commit; heal via shared resolver and enter KH2-style MP Charge when appropriate. Master spell rules govern. |
| Magnet                   | Spawn persistent area; select valid enemies, apply attraction and periodic effects; release movement handles on expiry.           |
| Fire / Thunder / Reflect | Later: orbiting fire hitboxes, targeted strike, and interception-triggered retaliation.                                           |

## Example data: Ground Slash 01

id = ground_slash_01  
startup_ticks = 6; active_ticks = 5; recovery_ticks = 14  
damage = 10; stagger = 15; root_distance = 1.5  
combo_window = \[12, 22); dodge_cancel = \[16, 25)  
required_tags = \[State.Grounded\]  
blocked_tags = \[State.Staggered, State.Dead\]

These numbers are a standalone framework test fixture, not KH2 data or
the master prototype defaults. Use the master provisional action table
for integrated gameplay. New behaviors still require code; reuse the
same behavior with different Resources.

## Presentation contract

The floating sword follows the execution timeline through curves or
procedural transforms. Use swept queries or explicit collision volumes
for gameplay. Cues include execution ID and phase; canceling an action
also cancels its looping presentation. Visual changes must not alter hit
timing.

# 6 Debugging and fast iteration

## Combat Lab: main development scene

Launch directly into a small arena. Include stationary/moving/airborne
dummy, aggressive enemy, multi-enemy preset and wall/camera test. Reset
positions, health, abilities, effects, buffers, timers and spawned
entities without restarting the engine. Seed encounter randomness for
repeatability.

| Tool              | Minimum implementation                                                                                                        |
|-------------------|-------------------------------------------------------------------------------------------------------------------------------|
| Actor inspector   | Action/tick, owned tags, HP/MP, windows, hit ledger, row selection and rejected requests.                                     |
| Event trace       | Bounded ring buffer of requests, rejection codes, activation, cancel, phase, hit, effect, tag grants/releases and cleanup.    |
| Diagnostic export | F8 or button writes local JSON/text: build ID, scenario, seed, input history, definition snapshots, actors and recent events. |
| Hit visualization | Toggle hitboxes, hurtboxes, target range and movement direction.                                                              |
| Pause and step    | Advance one simulation tick; distinguish engine time, world tick and actor action tick.                                       |
| Live tuning       | Edit selected Resource copy, apply at next activation, reset or explicitly save changes. Never silently modify shared assets. |

## Trace example

tick=420 actor=P1 request=dodge result=CANCEL_CLOSED  
active=ground_slash_02 phase=recovery local_tick=8  
next_dodge_window=\[12,25) execution=E041  
tick=424 actor=P1 tag_grant=Window.DodgeCancel owner=E041  
tick=424 actor=P1 cancel=E041 reason=DODGE_TRANSITION  
tick=424 actor=P1 start=dodge execution=E042

The example is illustrative. Export logs with execution IDs and sources
to make a bug reproducible for the AI coder. Do not log every physics
tick by default. Refresh visible UI at a limited rate; disable verbose
tracing and visualization in release builds. Use Godot’s normal debugger
and profiler for engine-level issues.

## Iteration targets (measure on the laptop)

Arena reset under 1 second; restart under 5 seconds; modify a parameter
without restart; core headless tests under 10 seconds. These are goals,
not benchmark results. Start with Compatibility renderer, simple meshes,
one light, modest resolution and no costly post-processing.

# 7 Project layout and delivery

res://  
Scripts/Core/ CombatWorld.cs, identity  
Scripts/Input/ device routing, buffer  
Scripts/Abilities/ AbilitySystemComponent.cs  
AbilityDefinition.cs, AbilityExecution.cs  
ActivationResult.cs, TagContainer.cs, AttributeSet.cs  
EffectData.cs, EffectInstance.cs, CueDispatcher.cs  
Scripts/Characters/ MovementController.cs, actors  
Scripts/Combat/ CombatResolver.cs, ComboResolver.cs  
Scripts/Targeting/ targeting; Scripts/Camera/  
Scripts/Enemies/ AI; Scripts/Presentation/  
Scripts/Debug/ Combat Lab, trace, tuning  
Scenes/ Lab, Characters, Enemies, Camera, UI  
Data/ Actions, ComboRules, Abilities, Loadouts  
Tests/ pure C# and Godot integration  
Docs/ synchronized specs and reference notes  
AGENTS.md

## Incremental implementation plan

| Stage                  | Deliverable / exit condition                                                                                 |
|------------------------|--------------------------------------------------------------------------------------------------------------|
| 1\. Foundation         | Master phases 0–2: actor, movement, camera, ASC and one basic combo; no magic or defense scope creep.        |
| 2\. Combat core        | Master phases 2–3 then 5: hit resolver, contextual rows, later guard/dodge, hitstop and cleanup.             |
| 3\. Aerial             | Master phase 4: launcher/pursuit and air combo; release motion/gravity on interrupt.                         |
| 4\. Magic              | Master phase 8: MP, casting and shared resolver; no native spell VM.                                         |
| 5\. Persistent effects | Master phase 8: Magnet, Reflect and projectile lifetimes, interception, multi-hit.                           |
| 6\. Reuse              | Master phases 6–7: physical abilities, enemy actions and boss retaliation; extract modules only when reused. |

Master v2.1 phases are the controlling schedule: first build phases 0–2
only. The framework stages above indicate dependencies, not approval to
add defense, spells or co-op early. Test and tune each milestone.

# 8 Verification and implementation rules

## Regression tests and acceptance criteria

| Test                 | Expected result                                                                                 |
|----------------------|-------------------------------------------------------------------------------------------------|
| Invalid activation   | Rejected with correct reason; no costs, tags or motion changes.                                 |
| Combo / cancel       | Ordered selector, counter/whiff rules, anti-repeat, valid windows and one ASC transition.       |
| Hit detection        | Per-target live attack ID, group and interval prevent duplicate damage; valid re-hits allowed.  |
| Guard / dodge        | Directional protection and invulnerability produce correct outcomes; tag expires.               |
| Interruption / death | All owned hitboxes, tags, timers and motion handles cleaned; no duplicate end event.            |
| Shared definitions   | Two actors using one Resource cannot modify each other’s runtime state.                         |
| Magic                | Insufficient MP rejects; successful cast spends once; Cure clamps HP; projectile uses resolver. |
| Persistent effects   | Field/projectile lifetime and owner-death policies verified; attraction releases correctly.     |
| Reset / diagnostics  | Reset clears runtime state; export includes enough context to identify failure.                 |

Use pure C# tests (e.g., dotnet test with the selected test project) and
a Godot .NET headless test scene with explicit exit status. Document
actual commands after pinning the toolchain. Manual
controller/camera/feel tests remain required.

## Rules for AI implementation (AGENTS.md)

- Do not redesign working architecture or introduce dependencies without
  approval. Keep changes small and testable.

- Use C#/.NET, typed Resources and one ASC action transition path. Never
  bypass CombatResolver; separate gameplay from presentation.

- Every rejection has a reason; every tag has an owner; every execution
  cleans up exactly once.

- Add relevant regression tests and Combat Lab controls with new
  mechanics. Report changes, test results and known failures.

## Open decisions

Open: exact per-attack windows/curves and full selector table, MP
charge, boss-specific revenge, controller mapping and laptop benchmarks.
Use Master v2.1 source-confidence labels; no claim of tested fidelity.

# 9 Revision history and document authority

## December 2026 — v0.1

Original architecture proposal: reusable ability framework and runtime
coordination for a capsule-based action combat prototype.

## December 8, 2026 — v0.2

- Migrated API examples and project layout to strongly typed C# and
  Godot 4 .NET.

- Retained ASC as sole authority; ComboResolver selects,
  AbilityExecution owns its timeline, MovementController writes motion,
  CombatResolver resolves hits.

- Expanded independent action windows/events, contextual row selection,
  whiff counters, authored root movement and group/re-hit records.

- Aligned clocks, rendering separation, per-player ownership, spell
  lifetimes, tests and milestone boundaries.

- Retained illustrative attack values as provisional; no exact timing
  inferred from examples.

## Cross-document contract

GAS-Lite owns ability grants, eligibility, active execution,
transitions, tags/effects and cleanup. The game-specific selector and
movement/hit policy follow the master; world scheduling follows the
runtime companion.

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
