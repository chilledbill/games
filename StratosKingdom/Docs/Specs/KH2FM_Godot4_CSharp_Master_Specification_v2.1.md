# KH2 Final Mix Combat Recreation
## Master technical specification — Godot 4 .NET / C#

**Revision 2.1 | December 8, 2026 | Project StratosKingdom**

**Status:** Approved direction; implementation and calibration pending. This document supersedes the earlier `KH2FM_Godot4_Combat_Reference.md` whenever their instructions differ. In particular, C# replaces GDScript, root-motion curves replace unrestricted homing, and the newly located Rust project supplies more precise behavioral references. The earlier file can be retained as historical research, not as a competing implementation contract.

**Companion documents:** `Godot_GAS_Lite_Technical_Design_v0.2.docx` defines ability ownership and contracts; `Godot_Runtime_Architecture_v0.2.docx` defines simulation scheduling, motion and lifetime. This master governs KH2 gameplay and implementation phase scope. All three use one ASC action authority. Record and resolve conflicts before coding.

## 1. Objective and boundaries

Reproduce the gameplay behavior of Kingdom Hearts II Final Mix (KH2FM), base-form Sora, in a small third-person 3D combat laboratory. Prioritize the decisions, responsiveness, distance management, contextual attacks, air combat, defensive commitment and enemy reactions of the reference. Do not introduce an original combat system until the reference foundation is satisfactory.

Confirmed choices:

| Area | Decision |
|---|---|
| Engine | Godot 4 .NET edition; pin a tested minor/patch version and compatible .NET SDK in the project README |
| Language | C#, human-readable object-oriented code with small reusable components |
| Ability architecture | Lightweight Gameplay Ability System (GAS-Lite), not Unreal GAS itself |
| Player presentation | Visible capsule, original floating sword, simple direction marker and ground shadow; generated character model may replace these later |
| Input | Controller-first; keyboard optional for lab and accessibility |
| Simulation | Fixed 60 Hz combat logic and kinematic character motion; render independently |
| Platform | Initially desktop PC; lightweight rendering for an underpowered laptop |
| Future multiplayer | Design for two local players and independent cameras/input; do not implement multiplayer in first prototype |
| Primary technical reference | PM2CRAZY/KH2-Combat-in-KH1, standalone Rust libraries and technical notes |
| Fidelity | Match observable behavior, not original character meshes, skeletons, animations, sounds or textures |

In scope eventually: default melee, contextual combo abilities, growth abilities, six magic families, guard, dodge, recovery, targeting, camera, enemy reactions, Revenge Value and a small Reaction Command framework. Defer Drive Forms, summons, Limits, party members, story, leveling/equipment progression, large worlds, complex animation, network synchronization and full enemy roster. Unlock systems are unnecessary; loadouts are directly selectable in the lab.

Do not add stamina, a separate heavy attack, automatic attacks, perfect-parry rewards, unlimited cancels or generic cooldown-driven melee. These would change the reference design. Use a single attack button with contextual choices and deliberate commitment.

## 2. Evidence and source policy

The primary source is [KH2 Combat in KH1](https://github.com/PM2CRAZY/KH2-Combat-in-KH1). Its README describes an engine-independent Rust implementation, Bevy playground, loaders and automated tests. The repository reports reading original numerical data from a legally owned installation at runtime; it deliberately does not contain the complete extracted attack tables or motion assets. The user is not expected to extract original files or provide exact values. Gameplay footage is sufficient to refine missing values gradually.

Use the following labels in code comments, data records and research notes:

- **REF-DATA:** original game table value reported in the source, not independently extracted by us.
- **REF-EXE:** behavior the reference author reports checking in the original executable.
- **REF-OBS:** community or reference-author gameplay observation.
- **PROVISIONAL:** our explicitly adjustable design/measurement approximation.
- **OPEN:** unresolved behavior or parameter; cannot claim fidelity yet.
- **PORT-ONLY:** change made specifically for the KH1 mod or standalone host; do not copy as KH2 behavior without evidence.

Source priority: comparable KH2FM gameplay for externally observable behavior, corroborated original data/research for exact parameters, reference source implementation, community documentation, then our provisional values. Record conflicts instead of silently picking a convenient answer. A single video cannot establish hidden rules or absolute world units. Reference claims are not official specifications or independent verification by us.

Before implementation, record the exact upstream commit SHA and inspection date in `Docs/reference_sources.md`. The current research used the public main branch; a commit was not pinned in this document. Preserve the licenses and relevant attribution for any adapted code (the README identifies the standalone core as MIT OR Apache-2.0; some format/data crates include Apache-2.0 OpenKH ports). Review notices at the pinned revision. Do not import KH2 game assets or require the user to own a game installation to run our prototype. Do not download or bundle extracted data from unauthorized sources. Implement behavior using original placeholder content. Use video to validate, not to distribute copyrighted footage or assets.

## 3. Timing, frame rates and motion ownership

### 3.1 Separate simulation from rendering

The game is **not capped at 60 FPS**. Set Godot physics ticks per second to 60 for the first implementation. Render at the user's selected refresh rate or uncapped (optional VSync and frame cap). Use Godot physics interpolation in a supported .NET engine version, plus explicit interpolation of custom sword presentation if needed. Never write interpolated transforms back into gameplay state.

`_PhysicsProcess(double delta)` advances authoritative simulation once per physics tick. `_Process(double delta)` handles presentation, debug UI and camera presentation; `_Input(InputEvent e)` or a player-specific input router captures edge events for consumption at the next simulation tick. Avoid processing the same edge in both callbacks. A 30-tick attack lasts 0.5 seconds at 60 ticks/sec; rendering at 30, 60, 120, 144 or 240 FPS does not change that result when simulation keeps up. At low FPS multiple simulation steps can occur per rendered frame; profile catch-up and do not skip gameplay ticks to hide slowdowns.

KH2 reference reports action logic at 60 Hz and velocity recomputation at 30 Hz, holding the result across two game ticks. [REF-EXE] Represent the latter as a 2-tick subcadence in the movement model, NOT as rendering throttling. Do not indiscriminately halve the update rate for attack events or hit detection. Whether the exact phase of the velocity tick matters is a validation question.

Use integer action-local ticks and half-open windows `[StartTick, EndTickExclusive)`. All timings are defined at 60 Hz. Define tick zero as action entry; process tick-zero events once. A clip of length N evaluates ticks 0 through N−1 then completes. Explicitly define motion delta from sample i to i+1. Store source frame timebase alongside data. Convert only at the boundary between reference units and engine units. No independent `Timer`, coroutine or animation signal may own a combat-critical transition. Hitstop semantics are specified below.

### 3.2 Kinematic, not rigid-body combat

Use `CharacterBody3D` and controlled velocity/displacement with collision queries. No force-based sword, ragdoll or physically simulated knockback in the prototype. Gameplay computes intended motion; physics constrains it against geometry. `MoveAndSlide()` expects velocity in m/s, so convert per-tick displacement to velocity using the fixed delta when appropriate; do not multiply by delta twice. A motion resolver combines locomotion, action root motion, scripted hops, gravity and reaction motion according to the active state, then calls the body movement method once per tick. Sweeps may be added for fast paths. Use actual post-collision position for subsequent targeting and hits. Never teleport through walls to satisfy an attack target.

Godot physics is not guaranteed deterministic across machines, builds, backends or platforms. Fixed ticks and controlled ordering aid reproducibility but do not promise rollback or lockstep compatibility. Replay tests compare the same build and fixtures with tolerances for spatial values, and exact checks for action IDs and event ticks where appropriate.

## 4. Architecture and code conventions

Suggested project folders (adapt existing agreed structure if one already exists; do not create duplicate frameworks):

```text
project.godot
StratosKingdom.csproj
Scenes/
  Lab/  Characters/  Enemies/  Camera/  UI/
Scripts/
  Core/                 # Tick scheduler, commands, entity identity
  Input/                # Per-player input sources and buffering
  Characters/           # Actor root, movement, state and ownership
  Abilities/            # GAS-Lite activation, effects, attributes, tags
  Combat/               # Action runtime, combo resolution, hit resolution
  Targeting/  Camera/   # Selection vs camera presentation
  Enemies/              # Simple AI, reaction policies, revenge
  Presentation/         # Sword curves, trails, model adapter, feedback
  Debug/                # Lab controls, traces, replay
Data/
  Actions/  ComboRules/  Abilities/  Loadouts/  Enemies/  Spells/
Tests/                  # Pure C# tests plus Godot scene integration checks
Docs/                   # Master spec, reference sources, deviations, measurements
```

Recommended player scene:

```text
Player : CharacterBody3D
  CollisionShape3D
  ActorComponents
    MovementController
    AbilitySystemComponent
    ComboResolver
    TargetingController
    AttributeSet / TagContainer
  Hurtboxes
  VisualRoot
    PlaceholderCapsule
    FacingMarker
    WeaponPivot / FloatingSword
    GroundShadow / Effects
  CameraAnchor
```

`PlayerContext` binds owner ID, device input, pawn, target selector and camera. A separate camera rig follows `CameraAnchor`; it is not a combat authority. Enemies share combat and damage components but use their own command sources, not player input. For current single player, the session can own one context; never assume a globally unique player in combat logic. Future split screen can assign one camera/viewport and gamepad device per context. Steam Remote Play Together or Parsec can transmit inputs as local players if configured, but they do not implement split screen, input routing or native network gameplay. Do not build networking now.

### 4.1 Responsibilities

| Type | Responsibility |
|---|---|
| `ActorController` | Owns references to actor components and receives commands; coordinates state, not every gameplay rule |
| `CombatWorld` (world clock and tick coordinator) | Stable simulation order, pause, single-step, trace tick |
| `ICommandSource` | Produces input snapshots from controller, test script or enemy AI |
| `MovementController` | Camera-relative movement intent, jump, collision-constrained displacement |
| `AbilitySystemComponent` (ASC) | Sole authority for action grants, eligibility, activation, cancellation, exclusive slot and transitions; coordinates per-actor tags/attributes/effects |
| `ComboResolver` | Pure ordered selection given current combo, ability set and target geometry |
| `AbilityExecution` | Per-activation timeline, local ticks, windows, event state, contact flag and scoped cleanup; owned by ASC, never a separate transition authority |
| `CombatResolver` | Validates contacts and resolves defense, damage and reactions; per-instance hit records |
| `TargetingController` | Soft/hard target acquisition, maintenance, switch and target snapshots |
| `CameraRig` | Follow, yaw, distance, occlusion, framing; no gameplay authority |
| `EnemyBrain` | Small state machine producing action commands; no direct HP or velocity mutation |
| `SwordPresenter` | Visual-only interpolation and transforms sampled from action state |
| `CombatLab` | Spawn fixtures, live parameter overrides, trace, replay, validation |

Prefer clear methods, descriptive enums, composition, early returns, small explicit state transitions and comments explaining why. Avoid global service locators, ECS, reflection-heavy dispatch, giant inheritance hierarchies, generic event buses for synchronous hit logic and unnecessary packages. Signals/events are useful for presentation after authoritative state commits. Inject dependencies with scene references or explicit setup; validate missing references early. Use C# naming conventions and nullable references consistently. Separate pure rule code from Godot node glue where it aids testing, not merely to add layers.

### 4.2 GAS-Lite — minimum viable system

Use shared reusable ability definitions and per-actor runtime state. A Godot `[GlobalClass]` Resource can contain editable data; instances must never store mutable player state in shared Resources. Cache immutable definitions, create a distinct `AbilityExecution` for each activation and store runtime tags/effects per actor. Define only needed exact-match StringName tags: `State.Dead`, `State.Grounded`, `State.Airborne`, `State.Attacking`, `State.Guarding`, `State.Dodging`, `State.Staggered`, `State.Invulnerable`, `State.MpCharging`. Use `Window.*` for derived action permissions where needed. Physical grounded/airborne truth belongs to MovementController; the current action and owned grants belong to ASC. Avoid redundant tags that can disagree with the authoritative action state.

Activation pipeline: resolve command → check ownership/equipped ability → check actor state and action-specific window → check target constraints and resource cost → commit activation atomically → advance action timeline → resolve effects/hits → complete or interrupt and clean up. ComboResolver chooses a move; the ASC validates and commits the transition; its AbilityExecution evaluates the timeline. No independent CombatController or action state machine. Do not duplicate the combo algorithm inside abilities. Failures return an explicit reason for debugging. No generic cooldown on normal melee. MP belongs to attributes, not an ability-specific timer. Support instant and timed effects with explicit cleanup; prevent a cancelled move from leaving invulnerability, guard or hitboxes enabled.

Illustrative pure C# contracts (design examples, not tested production code):

```csharp
public enum ActionWindowKind
{
    Hit, Chain, MagicChain, FinisherChain, TurnToTarget,
    Guard, Invulnerable, NoGravity, AllowMovement, ReactionCommand
}
public readonly record struct ActionWindow(
    ActionWindowKind Kind, int StartTick, int EndTickExclusive)
{
    public bool Contains(int tick) =>
        tick >= StartTick && tick < EndTickExclusive;
}
public readonly record struct ActivationResult(bool Allowed, string Reason);
```

Use concrete Godot Resource subclasses for Inspector-serializable lists of windows, curves and hit events; plain C# records can serve the runtime/pure test model. Confirm serialization support rather than assuming arbitrary C# records are exportable. Keep editor resources as data, not Nodes.

## 5. Controls, targeting and camera

Controller mapping follows the English-region KH2FM reference; bind to semantic input actions and verify physical buttons. Suggested: left stick move; right stick camera; Cross/A Attack; Circle/B Jump and Aerial Recovery; Square/X contextual defense or alternate combo action; Triangle/Y Reaction Command; R1/RB lock toggle; R2/RT modifier plus right stick target switch; R3 recenter; L1/LB plus face button magic shortcut; D-pad command menu later. The lab can use a separate pause menu and direct spell bindings. Modifier consumes the corresponding face-button action. For early builds keep input limited to implemented features; clearly mark unavailable abilities.

Capture press/release separately from held state, analog magnitude and direction. Route by owner/device ID. Snapshot camera-relative intent at simulation consumption. Buffer at most one continuation command initially; provisional expiry and replacement priority must be explicit. Do not chain repeated held Attack as if it were a new edge. Do not lose input during hitstop; reject or buffer according to the active window and an explicit bounded queue. Record why each input was accepted, rejected or expired.

### 5.1 Targeting

Soft target is the candidate for an attack without a hard lock. Hard lock persists until released, invalid or outside release range. Target selection and attack range are separate. Use stable entity IDs and explicit feet, target and camera anchor positions. Filter invalid/dead targets; use configurable occlusion rules and deterministic tie-breaks. Do not equate nearest target selection with verified KH2: reference describes its auto-selection as approximate. Start with nearest eligible target with facing and visibility checks; log candidates and ranking. Verify stick/camera influence later. A hard lock takes precedence where valid; area-selection rows can still examine other foes as specified by the original selector. Do not copy the KH1-port-only special case restricting certain kind-2 rows to locked target without evidence.

At action entry capture target identity and geometry for selection; use move-specific turn windows for subsequent steering. Keep a legal whiff if target disappears. Never snap to a new enemy midway through an arbitrary active hit. At the next valid action, re-evaluate. Test target death, switch, occlusion, out-of-range, identical distances and two players with separate locks.

### 5.2 Camera

Reference camera is a distance/yaw follow camera rather than unlimited modern pitch orbit. Right stick yaw and zoom change camera distance; camera height follows a distance-dependent curve. Start with field row parameters below; camera is not tied to weapon transforms. Implement target framing, smoothing, collision correction and optional manual camera. Maintain camera-relative movement while locked; do not force strafe-only movement.

| Reference parameter | Reported value | Approx. Godot conversion |
|---|---:|---:|
| Default distance | 420 units | 4.20 m |
| Lock/reset distance | 380 | 3.80 m |
| Field distance range | 250–500 | 2.50–5.00 m |
| Look point above feet | 170 | 1.70 m |
| Vertical FOV derived from 4:3 reference | 69.9° | ~70° |
| Manual yaw at full tilt | 3°/tick | 180°/s |
| Manual zoom at full tilt | 8 units/tick | 4.8 m/s |
| Yaw goal cap | 10°/tick | 600°/s |

[REF-EXE] Height above look point in original units is `0.008*(dist-250)^2-150`. Convert distance into original units before applying formula, then convert height back to meters. Reference reports roughly 16% look-point and 9% eye error closure per 60 Hz frame; render-rate-independent smoothing can use `1-(1-alpha60)^(delta*60)`. Lock camera look point is ~30% from chest to target camera anchor with exceptions for steep high targets. Keep camera yaw if player and target remain within framing bounds; adjust when either exits. Use a collision ray or spring arm approach tested for walls; a generic spring arm alone is not the exact original camera. Camera movement and interpolation must not affect combat tick rate. Use a logical camera yaw snapshot for simulation input and separate rendered camera smoothing.

## 6. Movement and aerial physics

The primary reference reports units approximately centimeters and game frames at 60 Hz. For initial scale, 100 units = 1 Godot meter [PROVISIONAL mapping]; use one conversion helper. Do not confuse visual scale with the map collision shape. Below values are reported, not independently extracted; timings still require comparison.

| Parameter | Original reference | Initial engine equivalent |
|---|---:|---:|
| Walk | 2 units/tick | 1.2 m/s |
| Run | 8 units/tick | 4.8 m/s |
| Turn cap | 15°/tick | 900°/s |
| Normal jump apex | 185 units | 1.85 m |
| Jump takeoff | Frame 4 | ~67 ms from press |
| Full jump apex / landing | 33 / 65 frames | ~0.55 / 1.08 s from press |
| Fall cap | 16 units/tick | 9.6 m/s |
| Gravity parameter | 20/49 units/tick² | ~14.69 m/s² if converted directly |
| Air input retention / no-input drag | 0.9 / 0.95 per velocity tick | Apply at original update cadence |
| First ground swing displacement | 150 units | 1.50 m |
| Dodge Roll total root displacement | 435 units | 4.35 m |
| Map collision reference | sphere radius 90, center 115 above feet | 0.90 m / 1.15 m; do not confuse with humanoid mesh capsule |

Ground velocity starts/stops immediately (base form acceleration/brake zero), separate from capped facing rotation. [REF-EXE] Tilt threshold for walk/run is uncertain; start at 0.5 [PROVISIONAL]. Do not add smoothing to authoritative ground velocity just to look natural. Use presentation smoothing instead. When using a Godot capsule, make its visual and physical dimensions explicit; do not assume it duplicates KH2's reported two-sphere wall behavior. Start flat; defer stairs/ledges until ground and air combat pass.

Jump model [REF-EXE]: `T=sqrt(2*h/g)` in reference units/ticks. Rising arc `y=h*sin(pi/2*sin(pi/2*t/T))`; falling arc `y=h-g/2*(t-T)^2`, capped downward displacement per tick. Evaluate relative height from jump origin, using differences between samples; collision may truncate motion and transition into fall/landing. Apply rise only after takeoff event. Hold to full height; early release after sufficient rise shortens remaining ascent (reference describes more than 6 rise frames and more than 5 remaining to apex, then ~5.1 units of additional height). Verify exact frame boundaries, short taps and release during takeoff; the Rust port explicitly deviates for takeoff release. Air steering at velocity updates: `v=0.9*v+0.1*target`; no input `v=0.95*v`. Air target speed is uncertain. No unrestricted velocity reset at every attack. On landing, discard air momentum according to state; landing may hold walking briefly (~14 frames in reference, observation-based), jumping can interrupt, other command gates need verification.

Growth abilities are equipped independently of their original unlock system. High Jump reported heights 235/310/385/585 units; Aerial Dodge only after eligible jump, once per airtime, no horizontal movement with neutral stick (reported behavior); Dodge Roll grounded and root-driven with invulnerability values by level; Quick Run held ground dash; Glide separate descent/steering mode. Do not treat all growth actions as available with no abilities. Wall collision, ceilings and ledges later: reference reports ceiling command lock of 16 frames, step geometry and special ledge behavior; these are optional after flat arena fidelity.

## 7. Action data and procedural presentation

Every action is defined independently of skeletal animation. Use three tracks: (1) authoritative body displacement and vertical policy, (2) action timeline and hit/command events, (3) original floating-sword presentation. A later generated model may consume the same action state and timeline, but never control hits by visual animation callbacks.

| Resource or runtime model | Fields |
|---|---|
| `AbilityDefinition` (action data) | Stable ID, display name, duration, motion profile, ordered windows/events, required ability, domain, end state, reference/confidence |
| `MotionProfile` | Cumulative local displacement curve, optional hop/air pursuit parameters, facing windows, allowed locomotion and gravity policy |
| `HitDefinition` | Stable attack ID, shape/anchor, power, element/stat source, guard/reflection behavior, reaction, knockback, per-event RV, re-hit interval |
| `ComboRule` | Ordered ID, row kind, required ability, flags, combo offset, motion, fallback/sub ID, ranges, elevation/angle bounds, speed/jump fields |
| `AbilityExecution` | Owner, unique instance ID, local tick, target ID, hit records, completion/interrupt status, contact confirmation |
| `AbilityLoadout` | Equipped flags/counts, growth levels, shortcut assignments, lab HP/MP profile |
| `SwordMotion` | Position and rotation curves, trail windows, impact marker, presentation-only offsets |

Use stable readable string IDs (e.g. `ground_slash_a`) plus optional reference motion IDs. Preserve source raw fields in metadata without assuming unknown meanings. Root profile stores cumulative local position samples; per-tick movement = next − current sample, rotated to legal facing and collision-constrained. Use six reusable sword primitives: vertical, horizontal, thrust, rising, spin, descending. Separate logical swept hit volume from rendered trail. Anchor weapon to `VisualRoot`, visible capsule and facing marker; add shadow, hit flash, restrained sound/particles. Enemy visuals can be simple shapes with tilt and displacement. No skeleton required.

Ground attacks in reported original Sora tables have zero dynamic lunge-speed window, so displacement comes from root motion. [REF-EXE] Do NOT implement every ground attack as target-seeking movement with guaranteed stop distance. Slide Dash etc. need their own measured displacement profiles. Generic fallback curves are provisional. Jump rows with positive jump use target height clamped to row min/max and horizontal speed based on gap/uptime clamped by speed window (no-target uses row defaults). Ground launch row resets count according to the reference. Exact per-action curves and windows are absent without extraction; approximate manually and mark as such. Do not infer collision shape from full sword trail; use explicit geometry and sweep previous/current logical blade anchors or substep to avoid tunneling.

## 8. Combo selection and state machine

Baseline three actions: two normal hits and one finisher, both domains. Combo Plus adds one ground action; Air Combo Plus adds one air action; Negative Combo subtracts from both; Finishing Plus adds a finisher; Combo Master advances the counter on whiffs. Preserve first-step count = 1 convention from Rust reference; do not mix it with a zero-based completed-normal count.

Reported selector algorithm (source `combo.rs` and `docs/movement-model.md`):

1. On attack from non-attack state initialize count and finisher count to 1. On a connected swing, increment count; if previous finisher connected and another finisher allowed, advance finisher counter. Ground whiff does not advance count, but may still permit alternating normal swings in valid windows. Air whiffs advance count according to gameplay reports; executable path not found by author. Combo Master makes misses count. This corrects the earlier assumption that a ground miss always blocks chaining.
2. Reject row with no motion, missing required ability, wrong ground/air domain. Finisher row requires `count + combo_offset >= max_count`. Normal-row eligibility follows finisher count rule in reference, not a generic fixed string.
3. Row kind 1 checks primary target; kind 2 checks candidate targets; kind 3 condition-only; kind 0 only reached by explicit contextual route. Planar gap uses distance minus target radius; near inclusive, far exclusive. Convert original y-down height bounds carefully into Godot y-up; use flags for jump-height and target-height adjustment. Dot bounds in reference are lower exclusive and upper inclusive; facing basis is primary target direction where applicable.
4. Collect passing rows in original table order. First whose motion differs from current wins (or self-repeating sub row). Save first repeated row's alternate `sub`; use only if no other eligible row wins. Score field is not used in reported selector. If none, add fallback row 5 ground or 9 air and re-run ordered walk. Explicit Square/Counterguard routes are separate.
5. Return move and candidate; log each row failure. No weighted scoring between eligible combo rows. Do not claim a complete 37-row implementation without the original table.

Reference sample sequences (reported): no target grounded 151↔153, count stays 1; target 120 units ahead connected 151→153→155; target 250 units ahead 153→151→155; air no target 181↔182 then finisher as observed. Motion IDs are reference IDs, not our resource names; confirm mapping before assigning them to named moves. Build fixture tests for these reported cases. Port-only changes to target filtering, air-combo persistence through falls, square gating, magic timing and combo direction need individual validation. Later notes supersede older notes (e.g. ground idle ends combo, not a 60-frame grace). Do not copy all reference implementation behavior blindly.

### 8.1 Action transition and hitstop

States: FreeGround, JumpRise, Fall, Action, Guard, GuardRecoil, Dodge, QuickRun, Glide, Hitstun, Launched, Recovery, Land, Dead. Prefer one active action instance with domain/policy, rather than dozens of overlapping booleans. Use explicit transition tables or readable methods. `ActionWindow` gates chaining, magic, alternate actions, turn, guard, movement, invulnerability and gravity independently. No universal cancel. Input held or buffered cannot bypass active restrictions. On interruption clean up windows and pending inputs according to policy; death clears all. Return to neutral after final finisher recovery, landing and other relevant state transitions. Air combo continuation through fall is an open fidelity detail; prohibit indefinite aerial reset loops in initial fixture.

Runtime v0.2 tick phases [PROVISIONAL]: (0) begin world tick, expire world effects and snapshot actors; (1) gather per-player/AI intents; (2) ASC arbitration, pending forced reactions before voluntary transitions; (3) evaluate independent action windows/events at current local tick; (4) MovementController resolves motion and calls MoveAndSlide once; (5) collect explicit contacts; (6) CombatResolver resolves stable batches against pre-resolution eligibility/defense, aggregates damage and reaction requests; (7) ASC commits forced interruptions, completion and cleanup, advances eligible clocks, publishes cues and flushes queued despawns. New actions evaluate tick zero once. Contact flags affect next legal arbitration. Stable same-tick trade policy is a project default, not verified KH2 behavior.

Hitstop is a per-participant gameplay freeze duration, initially provisional: freeze action-local clock, attack motion and relevant reaction progression for attacker/victim; don't freeze input capture, UI, unrelated enemies or global lab tick. Suppress repeated hit processing during freeze; a hit event cannot fire twice. Cosmetic timers may use real render delta. Decide exact KH2 hitstop durations and timer interactions by footage; keep configurable and test with hitstop disabled first. Use clear separate counters for session tick, action tick, hitstop and per-target re-hit timers. Apply freezes starting next world tick; overlapping requests take maximum duration by default. World-time cooldowns, MP charge and persistent effects continue; actor-time action windows, motion and buffer expiry freeze. Frozen actors produce no new melee queries but may receive external hits. Never use global `Engine.TimeScale` for ordinary hitstop; lab slow motion is separate. These clock choices are provisional, per Runtime v0.2.

## 9. Physical move catalog

Qualitative catalog from community documentation and prior research; selection thresholds, exact frame windows, hit counts, reference motion IDs and multipliers are not assumed. Abilities must be explicitly equipped. IDs below are project labels, not original table IDs.

| Move family | Context / role | Proxy motion |
|---|---|---|
| Vertical Slash | Default ground normal | Downward arc |
| Horizontal Slash (ground) | Default ground normal | Lateral arc |
| Thrust | Ground follow-up family | Stab then sweep |
| Rotating V-Slash | Ground single-target finisher | Rotating chop |
| Rotating H-Slash | Ground crowd finisher | Horizontal rotation |
| Air Upper Slash | Air normal | Rising cut |
| Air Down Slash | Air normal | Descending cut |
| Air V-Rotate | Air single-target finisher | Vertical rotation |
| Air H-Rotate | Air crowd finisher | Orbit sweep |
| Slapshot | Close ground modifier | Short snap cut |
| Flash Step | Medium approach modifier | Step/thrust |
| Slide Dash | Distant ground approach | Low advance and strike |
| Dodge Slash | Crowd multi-hit, not defensive roll | Repeated sweeps |
| Vicinity Break | Ground crowd attack | Circular cut |
| Guard Break | Piercing finisher | Thrust |
| Explosion | Magic-based radial finisher | Energy burst |
| Upper Slash | Contextual Square, opponent launch | Rising cut |
| Finishing Leap | Contextual Square finisher, user rises too | Rising radial hit |
| Aerial Sweep | Elevated target transition | Rising sweep |
| Aerial Dive | Lower/distant air target | Descending pursuit |
| Aerial Spiral | Distant air pursuit, multi-hit | Repeated spins |
| Horizontal Slash (air) | Contextual Square air attack | Lateral cuts |
| Aerial Finish | Equipped air finisher | Rapid cuts and final blow |
| Magnet Burst | Air crowd finisher | Attraction then burst |
| Counterguard | Attack in eligible guard-recoil window | Fast radial counter |
| Retaliating Slash | Eligible launched recovery | Recovery spin; verify command routing |

Default loadout excludes optional abilities. Test presets: Basic (none), Early (Guard and selected close/range mods), Mid (launchers and growth), Endgame (advanced mods and max growth), Custom (all independently toggleable). These are lab configurations, not canonical progression lists. Equip individual abilities in isolation before combining. Include Combo Boost, Air Combo Boost and Berserk Charge when damage/MP systems mature; verify exact modifiers and interactions. No additional attack families until default behavior and contextual selector pass.

## 10. Defense, recovery and hit resolution

Square is contextual, not a universal dodge button. Reference notes report the following order after applicable combo-specific and aerial command routes: stationary with Guard equipped → Guard; moving with Dodge Roll equipped → roll; moving with Quick Run equipped → dash if roll does not take priority; otherwise Guard if equipped. A stationary character without Guard can use an equipped roll or Quick Run along facing. With both equipped, holding Square through the roll's frame-10 check can enter Quick Run; a fresh tap is not necessarily the same as a held press. Verify all ability combinations. Guard does not require a directional stick input; with no growth dodge abilities Guard can work while moving. Guard recoil may allow Counterguard by Attack. Retaliating Slash and Aerial Recovery are separate launched-state commands. Confirm Retaliating Slash button in actual KH2FM rather than copying the reference host's alternate mapping.

| Action | Authoritative behavior | Evidence/uncertainty |
|---|---|---|
| Guard | Timed directional guard volume; blocks qualifying incoming hits, can enter recoil | REF-EXE; exact activation windows absent |
| Counterguard | Only available in appropriate guard-recoil follow-up, requires ability | REF-EXE; exact timing OPEN |
| Dodge Roll | Grounded motion profile; reported total 435 units; invulnerability by growth level | REF-DATA: 10/16/24/32 frames; timer timebase and cancel edge require verification |
| Quick Run | Hold to continue; release or limit enters recovery; no free attack/jump cancel while active | REF-EXE; growth parameters OPEN |
| Aerial Dodge | Eligible jump only, once per airtime, direction from stick | REF-EXE/OBS; invulnerability and movement profile OPEN |
| Aerial Recovery | Jump input while eligible launched state; interrupt reaction per ability rules | REF-OBS; timing OPEN |
| Retaliating Slash | Equipped attack from eligible launched recovery | REF-OBS; exact command and timing OPEN |
| Glide | Equipped air traversal, altitude and descent conditions | REF-EXE/OBS; exact initiation/release rules OPEN |

Use guard and weapon-clash volumes separate from damage volumes. Attacks declare normal/pierce/guard/superguard/special/heal behavior, deflection rules, guard direction, hit reaction, power, re-hit interval and knockback. Do not turn all blocks into a parry; some attacks recoil, deflect or ignore guard. Keep guard contact vs damage contact distinct for combo counting. Handle incoming damage during action, projectile hits, immunity, armor, guard success, weapon clash, multi-hurtbox overlap, death and interrupted active hitboxes. A guard is not permanent invulnerability.

Initial hit pipeline: validate attack instance and target/team → resolve hit-record eligibility → check immunity and directional guard/clash → compute damage and effect → apply HP/reaction and contact flags → add eligible revenge → resolve death and feedback. The order of concurrent contacts and trade policy is provisional; maintain explicit tests. The source `combat-core` describes per-target consecutive hit records and re-hit slots, including attack-group filtering. Do not apply damage once per physics overlap on each active tick. Each live event has a unique attack instance ID; each target has a hit ledger. Interval zero means once per live attack event per target; nonzero interval permits re-hit after elapsed permitted ticks. Track target last group, consecutive effective hits, group timer and re-hit slots separately from the execution. Ineffective registered contacts are distinguished from successful hits; do not substitute a generic successful-hit set for KH2 hit-group rules. Multi-hit moves may have multiple distinct events. Use stable IDs instead of array indices for targets.

### 10.1 Damage model

Reference combat notes report: select Strength or Magic from attack data, subtract Defense (and qualifying Defender bonus), clamp the base term to attacker/defender bounds, then multiply by power and elemental/general weaknesses and round up. Apply difficulty and relevant boosts and low-HP reduction in documented order. Zero elemental weakness can produce zero damage; do not force minimum one after resistance. For full formula and rounding refer to `docs/combat-model.md`. Reference reports critical damage dealt by player side ×1.25 and damage taken ×2, with Standard unchanged; not independently verified. Start on Standard with simple fixed fixture attributes and no progression. Implement pure damage calculator with tests before adding difficulty or boosts. Distinguish hit registration from actual positive damage and from stagger. Record all three for combo/retaliation decisions. Do not equate damage to hitstun or automatically launch enemies based on damage magnitude.

## 11. Enemies and Revenge Value

Start with deterministic hand-placed test enemies, not procedurally generated encounters. All enemy actions use the same hit/action data contract as player actions; AI issues commands. Author simple states: Idle, Approach, Windup, Attack, Recovery, Hitstun, Launch, Knockdown, Death. Enemy profile controls target anchor, weight, hurt shapes, armor and guard arcs, reaction eligibility, launchability, recovery, attack definitions and optional boss revenge policy. Separate visual reaction from actual state/velocity. Do not create an AI system that needs full animation assets.

| Fixture | Implementation | Purpose |
|---|---|---|
| Stationary dummy | HP reset, configurable collision and hit reaction | Baseline contact, exact range and frame tests |
| Shadow-like melee | Approach, telegraphed short attack, recovery | Groups, stagger and normal offense/defense |
| Armored enemy | Frontal resistance, turn, committed attack | Flank, guard break, recoil and positioning |
| Flyer | Fixed or patrol height, telegraphed attack | Aerial target selection and pursuit |
| Humanoid test boss | Authored punish windows and retaliatory action | Guard/counter, air and ground strings, anti-stunlock |

These are original lab enemies inspired by roles, not verified reproductions of specific KH2 enemy AI. The Rust project itself uses simplified enemy timers in its playground. Use deterministic attack intervals and authored encounter formations; add enemy coordination only after evidence or practical need. Test enemy body collision and attacks separately from player targeting.

Revenge Value is a community-documented boss anti-stunlock mechanic. Attacks add eligible RV; a boss can escape stagger and retaliate when its threshold is reached. The attack table supports a revenge field, and some attacks/events contribute differently. Community examples from prior research include basic opener ~1, Upper Slash ~3, standard ground finisher ~3, Explosion ~6, standard air finisher ~3.5; treat these as reported examples, not complete or universal values. Track per-hit eligibility (not per button or every multi-hit overlap) and boss-specific threshold, decay/reset and state transitions. Use fractional values in a clearly defined numeric representation. A normal boss attack after recovery is not a forced revenge.

PROVISIONAL test boss: threshold 10, mark pending retaliation once crossed; commit authored retaliation at eligible transition, bypassing normal stagger as specified; reset on commitment for the fixture. This is not a KH2 boss profile. Test multiple simultaneous hits, repeated hits during retaliation, death before retaliation, phase transition and attack immunity. Lab displays RV and pending state; ordinary gameplay may hide it. Choose a real reference boss later and replace fixture parameters with measured behavior.

## 12. Magic, MP and Reaction Commands

Magic follows physical combat milestones, but design the shared action timeline and attributes now so spells do not require a rewrite. Use L1 shortcuts first, full command menu later. Keep magic effect lifetime separate from cast action lifetime; a projectile or field may continue after caster regains control. Spell definitions include MP cost, cast and finisher clips, target policy, event timings, hit shapes, power/re-hit, effects, interruption policy and optional status effect. Use the same CombatResolver and ability activation pipeline as melee. No original scripts, extracted effects or audio are required.

| Family | Base behavior / intended original approximation |
|---|---|
| Fire | Close-range surrounding fire offense, normal/finisher variants |
| Blizzard | Directed projectile, normal/finisher variants |
| Thunder | Targeted lightning volume, normal/finisher variants |
| Reflect | Brief defensive barrier and conditional retaliatory burst |
| Magnet | Attraction/crowd manipulation field with finisher behavior; target eligibility matters |
| Cure | Restore HP, consume remaining MP and trigger charge; Leaf Bracer interaction later |

Reported reference project has spell execution support using original scripts at runtime; our C# version must implement observable behavior directly. Do not embed a BDX virtual machine merely to recreate six spells. Most offensive spells participate in combo strings; Magnet and Cure have special rules. Exact spell sequencing, finisher requirements and action windows are not fully confirmed; recent reference notes describe host-specific combo logic. Validate physical→magic, magic→physical, spell finisher, multiple finishers, interruption and landing. Prevent buffer from creating a free action through a completed finisher. MP Charge locks ordinary casting, has its own timer and recovers MP; MP Haste and Berserk Charge are later modifiers. Reference playground uses an approximated 10-second recharge, not verified original duration. Keep charge time provisional; do not add per-spell cooldowns. Document whether MP is committed on activation or cast event and what happens on interruption.

Reaction Commands: generic `ReactionOffer` with source actor, command ID, eligibility window, target/range requirement, priority, expiration and action definition. Triangle accepts only a currently legal offer. Validate against source-specific flags before claiming exact behavior. Start with one authored enemy offer and visible prompt, not the full original catalog; no bespoke animations. Defer until physical defense and enemy fixtures work.

## 13. Provisional data, calibration and video workflow

Missing per-action frames and root curves must not block progress. Maintain editable `Data/Actions` resources with evidence labels for individual fields, plus a measurement log. Keep values actually reported by the reference separate from invented defaults. The following are disposable bootstrap examples for testing the architecture, not KH2 measurements or a recommended final balance. The chosen blade length/physical reach must be validated together with capsule dimensions and target radius. Do not use these to assert fidelity.

| Move | Length ticks | Active window [start,end) | Chain window [start,end) | Root motion |
|---|---:|---|---|---|
| First ground normal | 30 | [8,12) | [19,25) | 1.5 m total reported displacement; curve provisional |
| Second ground normal | 30 | [9,13) | [20,26) | 0.8 m provisional |
| Ground finisher | 46 | [16,21) | No normal chain; extra finisher only | 0.6 m provisional |
| First air normal | 28 | [8,13) | [18,23) | Short pursuit/vertical profile provisional |
| Air finisher | 44 | [14,19) | Extra finisher only | Provisional |
| Guard | 24 | guard [2,14) | Counter only after guard recoil | None provisional |

For each action store separate optional input-accept vs execution windows if necessary; the table uses chain eligibility only, not verified cancel timing. Prototype hitstop normal 3 / finisher 5 ticks, guard recoil and hitstun provisional and tunable. Start with hitstop off. Do not invent exact original acquisition range from the Rust `Default` implementations: these are host defaults unless confirmed by source. Choose temporary soft/hard/release distances such as 3/12/15 m and label them PROVISIONAL. Likewise tune actual target gap and overlap checks rather than treating sample range bands as original rows. Avoid huge sliders unrelated to real tuning; expose min/max and a reset-to-default button.

Measurement workflow: user can provide accessible gameplay links or clips, preferably unedited 60 FPS with known version, loadout, visible target and unobstructed camera. Record frame rate, timestamp, attack name if known, first input/visible onset (distinguish them), movement onset, visible contact, recovery and next action start. Count video frames and convert to seconds; only convert to game ticks when source rate and capture cadence are known. Estimate displacement from a consistent spatial reference; camera movement and perspective make raw pixels unreliable. If input isn't visible, don't infer its exact timestamp. Record multiple trials, uncertainty range, confidence and comparable setup. Prioritize no-ability ground combos, near/far variants, one air chain, then guard/roll. Test against prototype; change one parameter at a time and record result. Do not ask the user to extract game files. If no footage is available, leave the value provisional and keep the build testable.

Suggested log fields: source URL, timestamp interval, KH2FM version/platform, loadout, scene, target type/geometry, action ID, observed result, measured quantity/units, uncertainty, confidence, fixture ID, old/new prototype value, verification status. Maintain `Docs/KnownDifferences.md` rather than repeatedly editing claims of fidelity.

## 14. Combat laboratory and iteration workflow

One small scene with reusable fixture presets is sufficient; do not build six entirely different level scenes or a full editor. Use simple meshes, default materials, restrained shadows, optional trails and a low-cost rendering configuration. Provide a clearly visible player capsule and sword. Target laptop responsiveness; expose renderer and graphics quality options only as needed. Godot .NET scripts require compilation after code changes; use editable resources and runtime overrides to avoid rebuilds for every attack tune. Keep scene startup fast. Prefer quick restart/reset over returning to main menu. Pin engine, SDK and project settings. Do not add paid dependencies, heavy models, asset extraction pipelines or unrelated frameworks.

Lab functions (introduce incrementally): restart/reset arena; spawn targets at exact distance/angle/elevation; toggle stationary/attacking enemy and lock target; choose ability loadouts; pause, slow motion, single-tick advance; show hitboxes, guard volumes, hurtboxes, target ranges, root path; edit current attack's timing, movement, damage, reaction, hitstop and rule fields; save/load local tuning presets separate from baseline assets; show action trace and rejection reasons; record/replay controller inputs and initial fixture state; export lightweight JSON/CSV diagnostics if helpful. Runtime tuning changes apply to next action or explicit reset, not partially rewrite an active action. Debug overlay can be toggled and has no influence on authoritative state.

Overlay fields: simulation tick and render FPS; actor/owner ID; state and local action tick; selected action and source row; domain, combo count, finishers, contact flag; queued input and expiry; each candidate row and rejection reason; hard/soft target ID and distance/elevation; intended/actual displacement; hit event IDs and active windows; guard/immunity; HP/MP/charge; last damage/reaction; enemy RV and pending retaliation. Display local time in ticks and ms; keep original units identifiable. Save a short rolling trace and first divergent tick for failed replay. Tests do not require complex rendering.

## 15. Development milestones and exit gates

Do not implement the entire document in one AI coding pass. Each phase ends in a controller-playable scene and an explicit list of tests, observed results and open deviations. Stop and correct an unsatisfactory foundation before adding the next phase. Work in small commits, preserve the last working build and avoid refactoring unrelated systems. Use the synchronized companion v0.2 documents and the agreed project structure. Their capability stages are subordinate to the master phase gates; first build phases 0–2 only.

| Phase | Deliverable | Acceptance gate |
|---|---|---|
| 0 — Skeleton | Godot .NET project, empty flat arena, capsule/sword, input, tick counter, reset and minimal overlay | Builds and launches; pad recognized; 60 Hz state ticks; render uncapped/interpolated; no dependencies on original assets |
| 1 — Locomotion | Walk/run, separate turning, jump model, follow camera, soft/hard lock | Immediate movement response, correct measured fixture jump, wall blocking, stable lock and target loss |
| 2 — Basic melee | Two normals + finisher, data timelines, root motion, hit ledger, contact count, three stationary targets | Ground connected chain, whiff alternation, valid input windows and no duplicate hit; independently testable attack data |
| 2.5 - Sparring | Passive pursuit, circling and one telegraphed ground swing through ASC, with walk-in Lab layouts and wide tuning ranges | Approach and orbit spacing, interruptible windup and recovery, unchanged player regressions, and owner playtest before phase 3 |
| 3 — Contextual ground | Ordered combo rows, Slapshot/Slide Dash, crowd finisher, ability toggles | Correct provisional selection in distance/crowd fixtures; trace explains why; no unrestricted homing |
| 4 — Aerial | Launch, jump/pursuit, normal air chain and air finisher | Correct whiff progression; target elevation tests; return to ground; no infinite air loop |
| 5 — Defense | Guard, recoil, Counterguard, Dodge Roll, recovery; Quick Run/Aerial Dodge after base | Correct Square priority and guard direction, no free cancels, invulnerability windows and interrupt cleanup |
| 6 — Additional physical | Remaining move families, growth and combo modifiers | Individual move fixtures and competing-rule tests; data additions need no controller rewrite |
| 7 - Encounters | Expand the sparring foundation with armored, flyer and retaliation boss roles | Authored encounter playability; damage/reaction, punish/retaliation and group fixtures |
| 8 — Magic / RC | Six spell families, MP charge, shortcuts, generic ReactionOffer | Mixed combo, spell lifetime, guard magic, healing/charge, one reaction command |
| 9 — Fidelity pass | Compare clips, calibrate remaining values, regressions and performance | Known differences logged; distinguish playable from validated; do not claim full recreation prematurely |

**First build is phases 0–2 only.** No spell effects, boss, Drive Forms, generated model, full menu, split-screen implementation or progression. A player fighting a few test targets must feel responsive before increasing scope. Real attacking mobs follow basic contact tests. A visual upgrade may happen after the motion/ability contract is stable, not before.

## 16. Acceptance tests

Use pure C# tests for selector, timing windows, counters, jump curve, activation and damage; Godot integration tests for collision, input, camera and actual contacts. Pick a lightweight test approach compatible with the pinned .NET/Godot version. A simple command-line C# test project or a Godot headless test scene is acceptable; do not add multiple frameworks. Report exact command, pass/fail counts, and unexecuted manual cases. These are required tests, not results already obtained.

| ID | Scenario | Expected result |
|---|---|---|
| T01 | Ground run/stop and turn | Immediate target velocity, capped facing separately, 30 Hz cadence where applicable |
| T02 | Tap/hold jump and land | Measured reference-like arc, no floor clipping, configurable takeoff and early release |
| T03 | Camera lock, move and release | Stable target framing, movement still camera-relative, target death safe |
| T04 | 120-unit fixture, connected ground chain | Reported motion order 151→153→155 after mapping; two normals then finisher |
| T05 | 250-unit fixture | Reported alternate opener 153→151→155 after mapping |
| T06 | Ground whiff, no Combo Master | Count stays 1; eligible normal alternation, no finisher by misses alone |
| T07 | Air whiff | Progress to finisher per reported observation; no perpetual flight |
| T08 | Combo Master / Plus / Negative / Finishing Plus | Counts and eligibility change only as specified; no extra unauthorized actions |
| T09 | Boundary checks | Near inclusive/far exclusive, height and dot boundaries correct after coordinate conversion |
| T10 | Repeated eligible row | Skip current motion and choose later valid row; alternate only if necessary; fallback stable |
| T11 | Ability off | Corresponding selection row rejected with reason |
| T12 | Attack input before/during/after window | Legal bounded buffer only; no double consume or skip |
| T13 | Hit interval and multiple hurtboxes | No duplicate damage; valid multi-hit/target cases independently tracked |
| T14 | Root motion into wall | Actual displacement truncated; no tunneling or guaranteed hit through obstacle |
| T15 | Target dies or moves mid-action | No stale reference; valid next-action retarget, no arbitrary snap |
| T16 | Launch and aerial finisher | Correct height policy, finite combo, valid landing and interrupted pursuit |
| T17 | Guard early/active/late, front/rear, piercing | Only legal guard intercept; Counterguard restricted to correct window |
| T18 | Square priority combinations | Guard, roll, dash and contextual action precedence matches documented cases |
| T19 | Hitstun, death and cancellation | Cleanup hitbox/guard/immunity; correct recovery command eligibility |
| T20 | Hitstop + buffered Attack | Clocks freeze only as configured; input retained; no duplicate event |
| T21 | RV fixture threshold crossing | One pending retaliation; authored transition/reset; death/phase edge cases |
| T22 | Physical/spell mixed chain | Appropriate slots and finisher permissions, no illegal post-finisher buffer |
| T23 | Cure and MP Charge | No negative MP, correct charge state, cast restrictions and healing |
| T24 | Same scripted input at 30/60/120/144/240 render FPS | Same event ticks/selection within same build when simulation keeps up; positional tolerance |
| T25 | Two player-context unit fixture | Distinct input, targeting, attributes and ability state; no shared mutable Resource data |
| T26 | Replay/reset | Same fixture state and reproducible traces in same build; log first divergence |
| T27 | Performance on laptop | Profile actual FPS and physics time; no excessive allocations or runaway debug logging |

The goal is verified behavior, not arbitrary test coverage counts. Only T01–T06, T12–T15, T20, T24 and T26 as applicable are needed for the first milestone group; defer other tests until corresponding features exist. Numeric values/tolerances must be stated per fixture and not silently widened to make a failing test pass.

## 17. References and limitations

Primary project (public `main` inspected December 8, 2026):

- [Repository README and licensing](https://github.com/PM2CRAZY/KH2-Combat-in-KH1)
- [Movement and moveset model](https://github.com/PM2CRAZY/KH2-Combat-in-KH1/blob/main/docs/movement-model.md)
- [Combat model](https://github.com/PM2CRAZY/KH2-Combat-in-KH1/blob/main/docs/combat-model.md)
- [Camera model](https://github.com/PM2CRAZY/KH2-Combat-in-KH1/blob/main/docs/camera-model.md)
- [Combo selector](https://github.com/PM2CRAZY/KH2-Combat-in-KH1/blob/main/crates/character-core/src/combo.rs)
- [Action clip schema](https://github.com/PM2CRAZY/KH2-Combat-in-KH1/blob/main/crates/character-core/src/clip.rs)
- [Movement parameters](https://github.com/PM2CRAZY/KH2-Combat-in-KH1/blob/main/crates/character-core/src/params.rs)
- [Attack definitions](https://github.com/PM2CRAZY/KH2-Combat-in-KH1/blob/main/crates/combat-core/src/attack.rs)
- [Character controller](https://github.com/PM2CRAZY/KH2-Combat-in-KH1/blob/main/crates/character-core/src/controller.rs) and [simulation tests](https://github.com/PM2CRAZY/KH2-Combat-in-KH1/blob/main/crates/character-core/tests/sim.rs) — additional implementation references, not comprehensively audited here.
- [Magic model](https://github.com/PM2CRAZY/KH2-Combat-in-KH1/blob/main/docs/magic-model.md) — consult in magic phase.

Supporting references from prior research:

- [KH2 Combat Kit write-up](https://kirikirin.com/en/blog/game-kh2-combat-kit)
- [OpenKH battle data](https://openkh.dev/kh2/file/type/00battle.html), [preferences](https://openkh.dev/kh2/file/type/preferences.html), [ANB motion formats](https://openkh.dev/kh2/file/anb/anb.html)
- [Kingdom Hearts Wiki: KHII abilities](https://www.khwiki.com/Abilities_(KHII)), [Standard Form](https://www.khwiki.com/Standard_Form), [Magic](https://www.khwiki.com/Magic)
- [Community Revenge Value research](https://shira.at/kh2/revengevalue.html), [KHWiki forum notes](https://www.khwiki.com/Forum:Notes_41_(Revenge_Value)) — confirm version-specific findings.
- Godot documentation: [C# basics](https://docs.godotengine.org/en/stable/tutorials/scripting/c_sharp/c_sharp_basics.html), [CharacterBody3D](https://docs.godotengine.org/en/stable/classes/class_characterbody3d.html), [physics interpolation](https://docs.godotengine.org/en/stable/tutorials/physics/interpolation/index.html), [Resources](https://docs.godotengine.org/en/stable/tutorials/scripting/resources.html), [multiple resolutions](https://docs.godotengine.org/en/stable/tutorials/rendering/multiple_resolutions.html). Check against the selected engine version before implementation.

Limitations: no original game data has been extracted or independently checked; no Rust tests or Godot prototype were run for this document. Exact 37-row table values, frame windows, movement curves, target heuristics, invulnerability/cancel boundaries, exact boss thresholds and spell timing remain incomplete. The primary source contains host/port-specific deviations, and its branch can change. Approximate centimeter conversion, directory names, fixture numbers, tick phase order, hitstop policy, provisional selection rows, test loadouts and milestone structure are design decisions rather than confirmed original KH2 facts. No exact Godot version, .NET SDK version or upstream commit was selected yet; pin them at implementation start. Original gameplay fidelity cannot be guaranteed with a floating sword substituting for animated geometry; the test harness focuses on timing, decisions and motion.

## 18. Instructions for the coding AI

Treat this document as the authoritative combat recreation contract. Use Godot 4 .NET and C# exclusively for game logic. First inspect the existing project and architecture documentation if present; do not overwrite working files or create a parallel ability framework. Pin reference revision and project toolchain. Start with phases 0–2 only, preferably phase 0 first with its launch test. Keep combat rules independent of visual animation and per-player runtime state independent of shared data. Use original geometric placeholders and procedural sword transforms. No original game assets or runtime game installation dependencies. Adapt relevant licensed Rust logic as readable C#, retaining notices where required; do not introduce Rust interop or port the entire mod. Write tests as each mechanic is implemented, expose adjustable uncertain values, and label source confidence. Never claim an approximation is extracted data. At each milestone deliver the playable project, controls, test commands and results, files changed, tuning location, and unresolved discrepancies. Stop before moving into the next phase unless the user approves the next scope. Preserve the option to replace placeholder visuals later without changing combat authority.

**Success criterion:** a controller-driven capsule with a floating sword can reproduce the reference's recognizable ground and aerial combat interactions with ordinary enemies, using explicit contextual rules and repeatable tests, without needing original assets or complex animations.


## 19. Revision history

| Date | Revision | Changes |
|---|---|---|
| December 8, 2026 | 2.0 | Consolidated base-form KH2FM behavior, C#/.NET, reference Rust project, simulation/render separation, prototype scope and test gates. |
| December 8, 2026 | 2.1 | Synchronized with Runtime Architecture and GAS-Lite v0.2: single ASC action authority; AbilityExecution lifecycle; CombatWorld phase order; CombatResolver hit-group ledger; actor/world clocks and hitstop; companion precedence and milestone boundaries. |

Revision 2.1 is a documentation reconciliation, not a new implementation or independent verification of KH2. All previously identified open fidelity values, toolchain versions and upstream commit pinning remain unresolved. The three documents supersede their earlier versions as a coordinated set.
