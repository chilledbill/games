# Changelog

All dates are 2026. Versions are milestone builds of the Combat Lab prototype.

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
