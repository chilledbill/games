# Changelog

All dates are 2026. Versions are milestone builds of the Combat Lab prototype.

## 0.5.0 - Defensive combat - 2026-12-10

- Guard intercepts frontal, blockable attacks. Its recoil opens the buffered Counterguard route. Dodge Roll, Quick Run, Aerial Dodge and Aerial Recovery share the fixed-tick ASC.
- V opens five defense practice fixtures, equipment switches and persistent per-player tuning. F12 reports defensive selection and permissions. Original procedural feedback distinguishes blocks and evasions.
- T17/T18/T19 fixtures exercise real contacts and input routes. The render-rate digest adds a fourth defensive replay component. See DEVELOPMENT_STATUS.md for executed results.

## Milestone 4.5 — 2026-12-09 — developer readability and documentation

Game build 0.4.1. Complete C# change inventory:

- `Scripts/Combat/HitLedger.cs`: named the permanent-mark sentinel `MarkUntilExecutionEnds` and renamed the temporary key list to `_marksToUpdate`. Its comment explains why countdown and cleanup first collect keys. In DamageCalculator.Compute, expressed the divisor as 100 × 100 × 100 and explained the single final rounding step.
- `Scripts/Combat/ComboResolver.cs`: named the fallback insertion index for its role in preserving table order. Corrected the selector summary to identify lock-only filtering as an optional port setting.

Added eleven guides in [Docs/Developer](Docs/Developer/00_Start_Here.md), linked the handbook from README and added maintenance requirements to AGENTS.md. Verification commands and results are in DEVELOPMENT_STATUS.md.

Review note: EnemyBehaviorPanel groups overrides by behavior. If future designs need different live sliders for two Attacker profiles, consider per-catalog-key overrides with migration of existing saved profiles. The current authoring limitation is documented in the enemy tutorial.

## [0.4.1] - 2026-12-09 - Upper Slash input responsiveness

Fix for the owner's controller playtest: Upper Slash needed button mashing. Ground and aerial
gameplay are otherwise unchanged (render-rate digest identical to 0.4.0).

### Changed

- **Wider window:** Upper Slash can start from local tick 12 to the end of the ground swing it
  follows ([12,30)), instead of only inside that swing's 6-tick chain window ([19,25) / [20,26)).
  PROVISIONAL, chosen for responsiveness; KH2's own range is not known (D-029).
- **Buffered action button:** an early press waits (20 actor ticks by default) and starts Upper
  Slash on the window's first tick, so one deliberate press is enough. A press with nothing to wait
  for (not equipped, no ground combo, airborne, at the combo's end, too late) is dropped at once
  with its reason.
- **Priority:** the action button is evaluated before Attack; when Upper Slash starts, an Attack press
  buffered before it is dropped ("superseded by Upper Slash"), so it can't chain on by accident.
- The ASC still decides: Upper Slash passes its tuned window to the ASC as a contextual cancel
  window, checked like any other window.

### Added

- Input Monitor line: Upper Slash READY / waiting / no, with the reason, the buffered press and how
  the last press ended (green / yellow / grey).
- G panel section "Upper Slash": activation window start, end and input buffer, each with a slider
  (0–120 ticks), numeric entry and reset; saved to user://upper_slash.json with Save Settings.
- Tests US-01..07 (early, valid and late presses, buffer expiry, Attack priority, contextual rules,
  Lab values, monitor line). 148 tests pass.

## [0.4.0] - 2026-12-09 - Milestone 4: aerial combat

Every new value is PROVISIONAL unless marked; see Docs/KnownDifferences.md A1–A12 and DecisionLog D-028.
The ground part of the render-rate digest is unchanged (`1E84C16EB2AD04DC-D277E16023FBF798`).

### Added

- **Air attacks** (Data/Abilities): Air Upper Slash (`air_slash_a`, ref 181, rising), Air Down Slash
  (`air_slash_b`, ref 182, descending) and the air finisher (`air_finisher`, ref 183, somersault,
  launches away). Each has a no-gravity window: Sora hangs while the blade is live, then sinks.
- **Air combo table** (`SoraBaseAir.tres`): air finisher, swings with a target in reach, air fallback
  row 9 and its alternate. Whiffing: 181 -> 182 -> 183 (air whiffs advance the count).
- **Air Combo Plus**; Negative Combo, Finishing Plus and Combo Master apply in the air.
- **Air combo through the fall**: an air swing that ends in the air keeps its combo until landing;
  after the last air finisher nothing new starts before the landing.
- **Limited pursuit**: air rows hop (up to 0.6 m) and chase (up to 3.6 m/s) toward the target,
  fixed at the start, decaying by air drag; no homing, collision applies.
- **Ground to air**: the jump attack (`jump_slash`) for a target 1.1 m or more up within 2.6 m
  (rise up to 3 m); launching restarts the count, the air combo continues.
- **Upper Slash** (`upper_slash`, equippable): action button (K / X / Square) during a ground combo
  launches the target about 2 m.
- **Air flinch**: defenders hit in the air hop 0.5 m and drift (reported KH2 values), so juggles work.
- **Gravity policies** in MovementController: rising, falling, suspended (paused arc), driven, hover.
- **Airtime limit**: at most air combo + finishers + 1 attacks per airtime, any route.
- **Combat Lab**: key G aerial panel (four Milestone 4 fixtures, eight wide-range aerial values
  with numeric entry, per-field reset, Restore Defaults, Save Settings to user://aerial_tuning.json);
  fixtures with hovering dummies (elevated, launch, 0/1/2/3 m heights, airborne group); Upper Slash
  and Air Combo Plus in the key 0 panel; the Input Monitor shows the combo domain and count, the
  airtime budget, the running ability with its tick, gravity policy and open / next windows.
- **Aerial finisher cues**: an extra feedback gain for finishers swung in the air (feedback panel).
- Distinct sword motions and poses for the new attacks (Flip, Launcher, Leap).
- Tests: M4-01..04, T07-a (pure); T07-b/c, T16-a/b, M4-I1..I7 (physics); RD-01 covers 11 attacks.
  Render-rate digest gains an aerial part. 141 tests pass.

### Changed

- Version 0.4.0; overlay and HUD say Milestone 4.
- Combat Lab layouts: the four Milestone 4 fixtures sit after the Milestone 3 ones; enemy AI
  layouts moved to index 14 (`CombatLab.FirstEnemyBehaviorLayout`).

## [0.3.1] - 2026-12-09 - Combat readability pass

Display and Lab tools only. Gameplay timing, attack selection and damage are unchanged (the
render-rate digest is identical to 0.3.0).

### Added

- **Ability readout** (key H, on by default, separate from the F1 overlay): the ability running now
  in large type (gold with a star for finishers), its phase (wind-up / SWING / recovery with tick
  counts), the combo step and finisher count ("Combo step 3 of 3 | FINISHER 1 of 1"), one line on
  why it was chosen, and the last six abilities with HIT xN / MISS / INTERRUPTED and what each
  chained into.
- **Selection reasons** (`ComboExplainer`): e.g. "Slapshot: target 0.6 m away (row 11 reaches
  0.0–0.7 m)", "Combo step 3/3, a foe 90° off your aim 1.1 m away: crowd finisher", "Nothing in
  range of a row: default swing".
- **Reusable diagnostics**: every `AbilityExecution` can carry an `AbilitySelectionInfo` (source,
  reason, step, finisher number) and records its end detail and tick. `AbilityHistory` listens to
  any ASC (player or enemy), so air attacks, guard, magic and Reaction Commands will show up the
  same way once they exist.
- **Distinct sword motions** for all six attacks (`SwordPoseLibrary`): overhead chop (Vertical
  Slash), right-to-left sweep with a torso twist (Horizontal Slash), wrist snap (Slapshot, new kind
  `Snap`), low hip-drawn lunge (Slide Dash, `Thrust`), crouched full-body spin (Ground Finisher,
  `Spin`) and a low wide reverse whirl (crowd finisher, new kind `Whirl`). Each kind has its own
  wind-up point, follow-through point and body lean; the blade still follows the real hit path while
  it is live.
- **Finishers stand out**: 35% bigger body motion and a gold glow on the blade from wind-up to the end
  of the swing.
- **Ability isolation test** (key 0 panel): pick any granted attack and "Test this attack"; every
  Attack press then asks the ASC for that ability directly (tags, windows, buffer and the resolver
  still apply; combo rows and equipment are skipped). "Return to contextual combat" ends it. The
  readout and the status line show a red banner while it is on.
- Tests RD-01..03 (pure) and RD-I1..I4 (physics). 125 tests pass.

### Changed

- `slapshot.tres` sword motion Thrust → Snap; `ground_finisher_crowd.tres` Horizontal → Whirl
  (presentation field only).

## [0.3.0] - 2026-12-09 - Milestone 3: contextual ground combo

### Added

- **Ability loadout** (`AbilityLoadout`, `Data/Loadouts/SoraLabLoadout.tres`): Slapshot, Slide Dash,
  Combo Plus (+1 ground step each), Negative Combo (-1), Finishing Plus (+1 finisher each) and Combo
  Master. Combo length and finisher count come from it; each actor works on its own copy.
- **Contextual moves** (all PROVISIONAL data, DecisionLog D-024):
  - Slapshot (`slapshot`, ref motion 162): quick close swing, row gap 0..70 u, needs the ability.
  - Slide Dash (`slide_dash`, ref motion 164): fixed 4.0 m dash along the facing committed at the
    start, then a strike; row gap 300..650 u, needs the ability. No homing; walls and the target
    stop it.
  - Crowd finisher (`ground_finisher_crowd`, ref motion 154, OPEN which of 154/155 it is): kind-2
    finisher row that needs a foe within 300 u more than 45 degrees off the aim; a full ring swing.
- **Finishing Plus**: finishers have a finisher-chain window; a further finisher starts only after a
  connected one while another is allowed. After the last finisher the combo is over
  (`COMBO_COMPLETE`), and buffered presses are dropped.
- **Combat Lab**: key 0 opens the combo abilities panel (loadout toggles and the three Milestone 3
  fixtures: close 0.9 m, far 5 m, crowd); the status lines show the loadout.
- Tests: M3-01..05 and T08-a (pure, real table), M3-I1..I3 and T08-b (physics). 118 tests pass.

### Changed

- Kind-2 rows follow KH2's rule (every target near counts, locked on or not). The reference's
  lock-only filter for rows without an ability is a port choice; it stays available as an opt-in
  Lab option (DecisionLog D-025).
- Version 0.3.0; overlay and HUD say Milestone 3.

### Unchanged

- Base loadout behavior: render-rate digests identical (`1E84C16EB2AD04DC-D277E16023FBF798`).

## [0.2.6] - 2026-12-09 - Combat Lab shortcut HUD

- The bottom HUD shows the build version and current gameplay and testing shortcuts for
  keyboard, mouse and controller, including the three tuning panels.

## [0.2.5] - 2026-12-09 - Automatic sparring waves and player hit feedback

- The default walk-in starts a wave of three basic attackers. Defeat all three to advance
  to another group. Spawner placement checks and delay settings still apply.
- The player can flinch and launch through the same hit reaction abilities as enemies.
  Press **7** and choose **Hits on Player** for separate sparks, flash, visual recoil,
  camera shake and impact sound. The two profiles are saved together.

## [0.2.4] - 2026-12-09 - Milestone 2.5 sparring

- Passive pursuers, circling enemies, and deliberately slow basic attackers share a tick-driven
  controller. The attack uses ASC, the existing resolver, and normal hit reactions.
- The Combat Lab starts six meters back. Moving forward spawns one attacker by default.
  Press **9** to select an AI layout, tune a behavior, or save its settings. **F3** still cycles
  through the stationary fixtures.
- Feedback, enemy behavior and spawner sliders have wider ranges, direct numeric entry, units,
  per-setting resets and tooltips. Visual effect gain reaches 10× its baseline.

## [0.2.3] - 2026-12-09 - Enemy spawner and encounter testing

- Press **8** for manual spawning, auto respawn, fixed encounters, and endless waves.
  Use training dummies, armored dummies, or a mixed roster.
- Adjust count, capacity, delay, player-relative placement, health, and the placement seed.
  Save the panel settings for the next launch.
- Enemies enter and leave at world boundaries. Blocked positions stay pending, retired IDs
  invalidate targeting, and an encounter restart preserves the player's arena state.

## [0.2.2] - 2026-12-09 - Live impact tuning

- The scrollable Combat Feedback panel has individual live sliders for camera shake, hit sparks,
  sword trails, enemy flash, visual recoil, whoosh and impact audio, and separate normal/finisher hitstop.
- Master and finisher controls allow large visual boosts. Subtle, Strong, and Exaggerated are
  cosmetic presets. Strong is the project default.
- Save Settings writes the startup profile. Load Settings reloads it, Restore Defaults resets the
  working values, and Export/Import JSON shares profiles between installations.

## [0.2.1] - 2026-12-09 - Milestone 2 combat impact

- Sword trails follow the posed blade. Confirmed impacts create directional sparks on the hurt
  surface, a short white flash, mesh-only recoil, and a directional camera bump.
- Finishers use a gold trail, a larger spark fan, a stronger recoil and camera bump, and a deeper
  impact sound. Normal swings and finishers have their own synthesized whoosh and impact cues.
- Press **6** to compare feedback on and off. Press **7** for individual effects, camera intensity,
  sound volume, and the separate hitstop toggle and duration scale. Hitstop remains off by default.
- Added regression coverage for confirmed-hit cues, whiffs, cosmetic equivalence and hitstop scaling.

## [0.2.0] — 2026-12-09 — Milestone 2: basic ground combat

### Added

- **Attack button and combo selection.** One button, two ground normals and a finisher
  (reference motions 151 Vertical Slash, 153 Horizontal Slash, 155 finisher). `ComboResolver` is a
  C# port of the reference `combo.rs` selector (table order, finisher and normal conditions, kind
  1/2/3 range checks with near-inclusive/far-exclusive gaps, y-down height window, dot window,
  anti-repeat walk with `sub` substitutes, fallback row 5). `ComboCounter` keeps the reported
  counter rules (first step = 1, ground whiffs don't count, Combo Master does).
  `Data/ComboRules/SoraBaseGround.tres` is a five-row PROVISIONAL subset built to reproduce the
  reported sequences; it is not the original 37-row table.
- **Attack abilities** (`ground_slash_a`, `ground_slash_b`, `ground_finisher`) run through the ASC
  like every other action: authored root-motion curves (`MeleeAttackDefinition.RootMotionKeys`),
  hit windows and a Chain window for the next swing. The swing commits to a facing at its start
  (target, else stick) and keeps it; MovementController applies the displacement with collision.
- **Hits.** Explicit hit volumes (a sphere moving along an authored path, swept between ticks with
  KH2's 1.5 × radius rule) against explicit hurt volumes (`HurtboxComponent`: columns and spheres,
  KH2 overlap rules). `CombatResolver` runs world phases 5 (gather contacts) and 6 (resolve) in
  stable order: line of sight (no hits through walls), per-defender hit ledger (once per live
  attack, re-hit intervals, attack groups, marks cleared when the attack ends), KH2 damage steps
  1–4, contact confirmation for the combo, strongest reaction per defender per tick.
- **Reactions.** `hit_flinch` (KH2 hit-back push 0.1 × distance decaying 0.9 per tick, then held)
  and `hit_launch` (KH2 blow flight on the 30 Hz tick, then down time). Dummies now have a
  MovementController so knockback goes through the one motion writer. HP 0 defeats a dummy.
- **Hitstop** per actor (off by default): timeline, motion, combo windows and buffer expiry freeze;
  world clock, other actors and ledgers continue; requests apply from the next tick.
- **Attack input buffer** (one slot, actor-time expiry 20 ticks PROVISIONAL, replaced by a newer
  press, consumed once, dropped when no window lies ahead, cleared on reactions, death and reset).
- **Procedural sword**: the blade follows the attack's hit path (wind-up, swing, recovery).
- **Combat Lab**: key 1 hit/hurt volume drawing, 2 Combo Master, 3 hitstop, 4 targets cannot die,
  5 restore HP/MP; two combo fixture layouts (120 u and 250 u); overlay combo counter, every row's
  verdict for the last press, recent hit results, target HP; F4 also reloads the combo table and
  combat rules. Input Monitor footer shows the buffered attack and the world tick it expires on.
- Tests: 14 unit (CMB, T04-a, T05-a, T06-a, T09-a, T10-a, T11-a, DMG, HIT, T13-a, KB, ROOT,
  T12-h) and 10 integration (T04-b, T05-b, T06-b, T12-i, T13-b, T14-b, T15-b, T20-a, T26-b, T24-b).
  `Tools/run_render_rate_check.*` now compares the movement and the combat digests.

### Changed

- The arena reset frame runs no tick, so teleported bodies reach the physics broadphase before
  anything moves (a dummy reset onto the player's old position was pushed out of it).
- Ground probe, line-of-sight and camera wall rays reuse one query object each (no per-tick
  allocations).

### Unchanged

- Movement and camera behavior: movement digest still `1E84C16EB2AD04DC`.

## [0.1.2] — 2026-12-09 — Input Monitor (Combat Lab)

### Added

- Input Monitor (F12), a compact read-only panel per player: controller name and device ID,
  raw and filtered left/right sticks with visual position indicators and their dead zones
  (per-axis move band, round camera dead zone, camera half-tilt lines), LT/RT bars with the
  modifier threshold, pressed/held/released chips for the last tick, live held buttons and edges
  waiting for the next tick, current simulation tick and the last 10 button edges with ticks.
- `PlayerInputSource.SampleDiagnostics()` (same stick functions as the simulation, consumes
  nothing) and `PlayerContext.GetInputMonitorSnapshot()` (per player slot, ready for split-screen).
- Tests T12-g (sampling never consumes edges), I-08 (snapshot ticks and history per player),
  I-09 (monitor open and sampled every tick leaves the simulation trace identical).

### Fixed

- The test runner could abort at engine shutdown ("script_bindings is not empty", exit 134) after
  all tests passed, when enough short-lived physics query objects were still awaiting garbage
  collection. The runner now collects managed garbage before quitting. See DEVELOPMENT_STATUS
  "Known bugs" for the follow-up.
- Docs/DecisionLog.md was accidentally emptied by the 0.1.1 commit; restored, with the 0.1.1
  camera investigation (D-013) and the Input Monitor decision (D-014).

Movement and camera behavior are unchanged (render-rate digest identical: `1E84C16EB2AD04DC`).

## [0.1.1] — 2026-12-09 — Camera stability fix (Milestone 1)

### Fixed

- Camera turned left/right and the run curved while the left stick was held straight forward
  (no lock-on, right stick neutral). Root cause: the move stick had only a round dead zone, so
  sideways pad noise and drift reached the character's facing and, through KH2's swing-behind,
  the camera. Added `StickConditioner`: per-axis dead zone with rescale, as the KH engine's pad
  step does (amount 0.2, PROVISIONAL). Swing-behind, spring smoothing and distance behavior are
  unchanged. See Docs/DecisionLog.md D-013.

### Added

- Regression tests CAM-08 (sustained forward run, clean stick), CAM-09 (same with conditioned
  noise and drift), CAM-10 (deliberate angle still swings the camera) and T12-f (stick conditioning).
- `PlayerInputSource.MoveStickAxisDeadZone` (Inspector) and `LookStickHardwareDeadZone` replace
  the single `StickHardwareDeadZone`.

## [0.1.0] — 2026-12-08 — Milestone 1: movement, camera, targeting

### Added

- Godot 4.7.2 .NET project (`net8.0`), Compatibility renderer, Jolt physics at 60 ticks/s with
  physics interpolation; folder structure from Master v2.1 §4.
- Input map (controller-first KH2FM English layout plus keyboard) and named collision layers.
- `CombatWorld`: fixed 60 Hz tick in the Runtime v0.2 phase order; pause, single-tick step,
  slow motion (keeps tick counts), arena reset, bounded trace log.
- GAS-Lite foundation: `AbilitySystemComponent` (sole action authority), `AbilityDefinition`
  resources with windows/events/tags and evidence labels, immutable `AbilitySnapshot`,
  `AbilityExecution` with exactly-once cleanup, `TagContainer` with owned grants, `AttributeSet`,
  explicit rejection reasons.
- Abilities `jump` (takeoff on tick 4) and `land` (forced on touchdown; 14-tick hold, jump cancel
  any frame, other actions from tick 8, 26 ticks total).
- `MovementController` + `LocomotionModel` + `JumpArc`: KH2 base-form movement — instant ground
  velocity, walk 2 / run 8 u/frame, separate 15°/tick turning, 30 Hz velocity cadence, double-sine
  jump rise to 185 u, parabolic fall capped at 16 u/frame, variable height with release hop, air
  steering 0.9/0.1 and drag 0.95, landing hold, walk-off falls, simplified ceiling rule.
- KH2 field and lock-on camera (`Kh2CameraModel`, ported from the reference): distance/height curve,
  right-stick turn and zoom with half-tilt threshold, reset, swing-behind, lock-on framing with
  screen test, wall pull-in, spring smoothing; ticked at 60 Hz and interpolated for rendering.
- Targeting: automatic soft target (range, facing cone, line of sight, ranked candidates with
  reasons) and manual hard lock (acquire, switch left/right with R2 + right stick or Z/C,
  release on range/defeat/button), separate blue and orange reticles.
- Per-device `PlayerInputSource` (edge capture between ticks, pad routing by device, keyboard
  optional) and `ScriptedCommandSource` for tests; `PlayerContext` per player slot.
- Combat Lab scene: grid floor, boundary and inner walls, 1 m platform, pillar, capsule player with
  floating sword and facing marker, three training dummies, blob ground shadows, directional shadows.
- Lab tools: overlay (compact/full), range drawing, five dummy layouts, live reload of tuning
  resources (F4), reset, pause/step, slow motion, frame-rate modes, camera auto-swing toggle,
  target "defeat", JSON diagnostic export.
- Test runner inside Godot headless with 55 tests (pure + real-scene) and a render-rate digest
  check across 30/60/120/144/240 fps; screenshot tool for visual checks.
- Documentation: README, AGENTS, DEVELOPMENT_STATUS, reference sources (pinned commit), decision
  log, known differences, measurement log template, controller test plan, third-party notices.

### Known issues

- See DEVELOPMENT_STATUS.md "Known bugs and limitations" and Docs/KnownDifferences.md.
- Attack, Square and Triangle buttons are intentionally refused (with an explanation) until later
  milestones.
