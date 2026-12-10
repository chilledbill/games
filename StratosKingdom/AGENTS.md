# AGENTS.md — rules for coding sessions on StratosKingdom

Read this file, `DEVELOPMENT_STATUS.md` and the specifications in `Docs/Specs/` before changing
code. The owner reads and maintains this code by hand: optimize for clarity.

## Where the project lives

- **Source of truth: GitHub**, repository `chilledbill/games`, folder `StratosKingdom/`, branch `main`.
  Start every session from the latest `main`; push finished work back to `main`.
- Owner's local copy: `D:\claudegames\0StratosKingdom` (Windows). Keep it in sync with GitHub
  rather than treating it as a separate version.
- The repo root is a GitHub Pages site of browser games. This project is a desktop Godot project:
  do not link it from the root `index.html`.

## Governing documents (in order of authority for their area)

1. `Docs/Specs/KH2FM_Godot4_CSharp_Master_Specification_v2.1.md` — KH2 gameplay behavior and milestone scope.
2. `Docs/Specs/Godot_GAS_Lite_Technical_Design_v0.2.docx` (`.converted.md` alongside) — ability ownership and contracts.
3. `Docs/Specs/Godot_Runtime_Architecture_v0.2.docx` (`.converted.md` alongside) — scheduling, physics, lifetime.
4. `Docs/DecisionLog.md` — resolved conflicts between them. Add to it; do not diverge silently.

## Hard architectural rules

- **One action authority.** `AbilitySystemComponent` (ASC) is the only code that starts, cancels,
  completes or transitions actions. No `CombatController`, no second state machine, no action
  started from a signal, a collision callback or presentation code.
- **One motion writer.** `MovementController` is the only gameplay code that writes a
  `CharacterBody3D`'s velocity, position or facing. Abilities call `SubmitMotion(...)` each tick.
  Spawns and resets use `MovementController.TeleportTo` (explicit world operation).
- **One simulation clock.** All combat logic runs inside `CombatWorld.RunOneTick()` at 60 Hz, in the
  documented phase order. Never use `Timer` nodes, coroutines, `_Process` deltas, animation signals or
  `Engine.TimeScale` for combat-critical timing. Durations are integer ticks; windows are half-open
  `[start, endExclusive)`.
- **Presentation consumes, never decides.** Camera, sword visuals, indicators, overlay and audio read
  state. Interpolated transforms are never written back into gameplay state.
- **Shared Resources are read-only at runtime.** Per-actor state lives in components and
  `AbilityExecution`. The ASC snapshots a definition at activation (`AbilitySnapshot`).
- **Every rejection has a reason** (`ActivationFailure` + detail); every tag grant has an owner;
  every execution cleans up exactly once (`EndExecution` is the only cleanup path).
- **No global player singleton.** Per-player state goes through `PlayerContext`; input is routed by
  device in `PlayerInputSource`.
- **Evidence labels** on every reference-derived value: REF-DATA, REF-EXE, REF-OBS, PROVISIONAL,
  OPEN, PORT-ONLY. Never present an approximation as extracted data.

## Coding conventions

- C# only for gameplay. `Nullable` is enabled; keep the build at 0 warnings.
- Descriptive names, small focused methods, early returns, comments that explain *why* (especially
  unusual KH2 rules). Prefer plain switches over reflection or generic frameworks.
- Composition over inheritance. One Godot class per file, file name = class name (Godot requires it
  for scripts and `[GlobalClass]` resources).
- Units: meters, seconds, Y up, local −Z forward, radians in code. Reference values are stored in
  KH2 units in `.tres` files and converted once (`Kh2Units`, `LocomotionConstants`).
  Facing yaw convention: yaw 0 looks along −Z (see `AngleMath`).
- Do not name a property `Owner` on a Node (it hides `Node.Owner`); use `OwnerId` etc.
- Namespace for input code is `StratosKingdom.InputSystem` (avoids clashing with `Godot.Input`).
- No new NuGet packages or addons without the owner's approval.

## Developer handbook maintenance

- Write C# for the next person editing it by hand. Prefer names that describe ownership, units and timing. Explain unusual rules at the decision that enforces them.
- Prefer the smallest direct implementation. Record substantial refactor proposals for review before changing ownership, serialization or tick order.
- Maintain [Docs/Developer](Docs/Developer/00_Start_Here.md) with the code. Update the corresponding tutorials, paths, parameter names, controls and verification steps in the same change set.
- For a new extension point, describe its caller, owner, data lifetime and the smallest working example. Link its regression fixture and Lab verification.
- Record architectural choices and their reasons in Docs/DecisionLog.md, including compatibility implications and any reference evidence.

## Project layout

```
project.godot  StratosKingdom.csproj  StratosKingdom.sln
Scenes/   Lab/CombatLab.tscn (main)  Characters/Player.tscn  Enemies/TrainingDummy.tscn
Scripts/  Core/       CombatWorld (tick phases), PlayerContext (+ PlayerInputMonitorSnapshot), ActorId, TraceLog, Kh2Units, AngleMath, CollisionLayers
          Input/      PlayerInputSource (device routing), StickConditioner, ScriptedCommandSource, InputFrame, ActionInputBuffer  [namespace InputSystem]
          Characters/ CombatActor (scene root, actor clock/hitstop, defeat), MovementController, LocomotionModel, JumpArc, MovementParameters, PlayerActionRouter
          Abilities/  AbilitySystemComponent, AbilityDefinition/Snapshot/Execution, TagContainer, AttributeSet, Behaviors/ (jump, land, melee attack, flinch, launch)
          Combat/     ComboRule/ComboTable (data), ComboResolver (pure port of combo.rs), ComboComponent (asks the ASC),
                      MeleeAttackDefinition/HitDefinition (data), MeleeAttackState, HurtboxComponent/HurtVolume,
                      HitShapeMath, HitLedger (+DamageCalculator), KnockbackMotion, CombatResolver (phases 5/6), CombatRules,
                      AbilityLoadout (equipped combo abilities; ComboComponent keeps a per-actor copy),
                      AerialCombatSettings + AerialTuning (live aerial caps, on CombatRules)
          Targeting/  TargetingController, TargetSelector (pure), TargetableComponent, TargetingSettings
          Camera/     CameraRig (presentation), Kh2CameraModel (pure), CameraParameters
          Presentation/ ActorPresenter, SwordPoseLibrary (pose per SwordMotionKind), CombatFeedback (+ settings, sword trail, generated audio), Billboard
          Debug/      CombatLab, DebugOverlay, InputMonitor (F12, read-only), RangeVisualizer, HitboxVisualizer (key 1), AbilityLoadoutPanel (key 0, + isolation test),
                      AerialTuningPanel (key G, aerial fixtures and values),
                      AbilityReadout (key H) + AbilityReadoutText + AbilityHistory (read-only), DiagnosticExporter
          Enemies/    EnemyBrain, EnemyBehaviorProfile, EnemySpawner, EnemySpawnSettings, EnemySpawnType, SpawnPlacement
Data/     Movement/ Camera/ Targeting/ Abilities/ Attributes/ ComboRules/ Combat/ Loadouts/ Enemies/ Presentation/  (+ reserved Spells/)
Tests/    TestRunner.tscn, Framework/, Unit/ (pure), Integration/ (real scene + physics), LabScreenshot.tscn
Docs/     Specs/, reference_sources.md, KnownDifferences.md, DecisionLog.md, MeasurementLog.md, ControllerTesting.md
Tools/    run_tests.sh/.ps1, run_render_rate_check.sh/.ps1
```

Collision layers (`Scripts/Core/CollisionLayers.cs`, names in project.godot): 1 World, 2 Players,
3 Enemies, 4 Hurtboxes, 5 Hitboxes, 6 Guard, 7 Targeting, 8 CameraObstruction. Arena geometry is on
1 and 8. Hitboxes/hurtboxes never push bodies.

## Tick phases (CombatWorld.RunOneTick)

0 begin (clear commands) → 1 intent (PlayerContext.GatherIntent, camera-relative stick; then
targeting) → 2 arbitration (ASC syncs physical tags, forced transitions such as landing, then
voluntary requests via PlayerActionRouter) → 3 timelines (ASC evaluates local tick k) → 4 movement
(one MoveAndSlide per body; frozen actors don't move) → 5 contacts (CombatResolver: live hit
volumes after movement, swept, vs. hurt volumes) → 6 resolve (stable order: line of sight, ledger,
damage, contact flag, reaction and hitstop requests) → 7 end (ASC completion and cleanup unless
frozen, buffer expiry, hitstop clocks, defeat, ledger timers, presentation sampling, cameras).
Forced hit reactions requested in phase 6 start in phase 2 of the next tick, before voluntary
requests. The arena reset frame runs no tick (DecisionLog D-018).

## Build and test commands

```bash
dotnet build                                   # 0 errors, 0 warnings expected
godot --headless --path . --import             # first run / after adding resources
godot --headless --path . --fixed-fps 60 res://Tests/TestRunner.tscn            # all tests, exit code
godot --headless --path . --fixed-fps 60 res://Tests/TestRunner.tscn -- --filter=T02
Tools/run_tests.sh            Tools/run_render_rate_check.sh      (PowerShell: Tools/*.ps1)
godot --path . res://Tests/LabScreenshot.tscn  # needs a display; saves user://screenshots/*.png
```

Never report a test as passing unless it was executed and passed. Record actual commands, counts and
dates in DEVELOPMENT_STATUS.md.

## Implementation restrictions

- Work milestone by milestone (Master v2.1 §15). **Stop at each milestone boundary for the owner's
  approval.** Milestone 4 (aerial combat: air rows, Air Combo Plus, pursuit, launch, Upper Slash,
  air flinch) is approved. Milestone 5 is ready for owner playtesting. Milestone 6 requires approval.
- Do not implement future-milestone systems early (remaining advanced physical attacks, Glide,
  magic, advanced enemy AI, Reaction Commands, Revenge Value, Drive, summons, party, multiplayer).
- Aerial rules (DecisionLog D-028): air rows in `SoraBaseAir.tres`; air whiffs advance the count; an
  air swing ending in the air carries its combo until landing; pursuit is fixed at the start
  (`AirPursuit`) and capped by `AerialTuning`; vertical motion only through MovementController
  (`StartArcHeight`, `SuspendGravity`, driven flight, Lab hover); `ComboComponent.AirStepLimit`
  bounds attacks per airtime for every route. Never add homing or teleporting pursuit.
- No generic unlimited attack homing; attack movement follows authored displacement and collision.
- Add regression tests and Combat Lab support with every mechanic. Update CHANGELOG.md,
  DEVELOPMENT_STATUS.md, Docs/KnownDifferences.md and this file when decisions change.
- Ability diagnostics are read-only. Whatever starts an ability fills `AbilityExecution.Selection`
  (`AbilitySelectionInfo`: source, reason, step, finisher number); `AbilityHistory` records any ASC.
  New action types (air rows, guard, magic, Reaction Commands) plug in by filling `Selection`, not by
  adding a second display path. Give each new attack its own `SwordMotionKind` with an entry in
  `SwordPoseLibrary`; body poses write `ImpactModel.Rotation` only (recoil owns its position).
- Upper Slash (D-029): the action button has its own buffer (`CombatActor.ActionBuffer`) and is
  routed before Attack; `ComboComponent.EvaluateActionButton` is the single eligibility rule (the
  monitor, the buffer and the request use it); the tuned window reaches the ASC as
  `AbilityContext.ContextualCancelWindow`. Keep it a ground-combo move only.
- The Lab isolation test (`ComboComponent.SetIsolation`) must keep going through the ASC; it only
  skips combo selection. Never let it bypass tags, windows, the buffer or the resolver.
- The Input Monitor is read-only: it reads `PlayerContext.GetInputMonitorSnapshot()` and
  `PlayerInputSource.SampleDiagnostics()`, which must never consume edges or change state. Do not
  add a second input path for it. The snapshot carries the pawn's buffered attack and its expiry
  world tick (footer line); new buffered commands go into the same snapshot.
- Player attacks are chosen by `ComboComponent` + `ComboResolver`. EnemyBrain requests its authored
  swing after forced reactions in phase 2. The ASC alone starts either kind of attack. Damage,
  reactions and hitstop come only from `CombatResolver`. Hit/hurt volumes are explicit math shapes;
  do not add Area3D damage callbacks.
- Kind-2 combo rows use KH2's every-target rule; the reference's lock-only filter is a port option
  (`PortLockFiltersBaseKind2Rows`, off). Contextual moves (Slide Dash etc.) use authored
  displacement only, never target-seeking movement.
- A hit must never be applied twice for one live attack and target: use the defender's
  `HitLedger` (re-hit only through an authored interval).
- CombatFeedback reads effective `HitResolved` results and the posed blade. Keep render impulses
  on `Camera3D` only. Hitstop tuning lives in `CombatRules`, independently of the cosmetics toggle.
  Incoming player hits and hits on enemies share the same effect path and store separate Lab
  settings in JSON. Cosmetic presets do not change hitstop.
- Register or retire spawned enemies at world boundaries. Removal cancels the enemy execution
  through ASC, invalidates target IDs, and detaches the body. Encounter operations never use the
  arena reset to replace enemies.
- Lab numeric tuning uses `NumericTuningRow` with direct entry, units, a tooltip and a per-field
  reset. Use broad experimental ranges with limits for physics, memory and rendering.
- Do not require or bundle original Kingdom Hearts files, models, animations, textures or audio.
- Do not copy PORT-ONLY behavior from the reference as KH2 behavior without evidence.

Defenses use execution windows and equipment checks in the ASC. Preserve D-030 and the contextual priority table in Docs/Developer/11_Defensive_Abilities.md. V opens defensive practice and tuning.
