# Development status

Last updated: **2026-12-09** · Build: 0.1.2

## Current milestone

**Milestone 1 — movement, camera and targeting: implemented and tested. Waiting for the owner's
approval** (controller feel test, Docs/ControllerTesting.md) before Milestone 2 starts.

0.1.1 fixed the camera wobble reported in controller testing (stick held forward). Root cause and
evidence: Docs/DecisionLog.md D-013. Please re-test section C of the controller plan.
0.1.2 added the Input Monitor (F12) for checking controller input; see section F of the plan.

Master v2.1 phases covered: 0 (skeleton) and 1 (locomotion, camera, soft/hard lock).

## Completed features

| Area | Feature |
|---|---|
| Project | Godot 4.7.2 .NET, net8.0, Compatibility renderer, Jolt, 60 Hz physics + interpolation, input map, collision layers, folder structure |
| Simulation | CombatWorld phases 0–7 (5/6 are placeholders), pause, single step, slow motion, reset, trace |
| GAS-Lite | ASC (grants, CanActivate/RequestAbility, cancel windows, forced vs voluntary, completion, exactly-once cleanup, rejection memory), definitions/snapshots/executions, tags with owners, attributes |
| Movement | Camera-relative stick, walk/run, instant start/stop, separate turning, 30 Hz velocity cadence, jump takeoff, double-sine rise, capped fall, variable height, air steering/drag, landing hold, walk-off falls, wall collision, simplified ceiling |
| Camera | Follow, manual yaw, zoom/height curve, reset, swing-behind, lock-on framing, wall pull-in, spring smoothing, render interpolation, auto-swing toggle |
| Targeting | Soft target with ranked candidates and reasons, hard lock acquire/switch/release, invalidation on defeat/range, reticles, range drawing |
| Lab | Arena, player, sword, three dummies, shadows, overlay (compact/full), Input Monitor (F12, per player, read-only), layouts, reload tuning, export, frame-rate modes |
| Tests | 55 automated tests + render-rate digest script |

## Unfinished (by plan)

- Milestone 2: attacks, combo resolver, input buffer for attacks, hitboxes/hurtboxes, hit ledger,
  damage, hitstun, knockback, hitstop, CombatResolver, sword motion curves.
- Lab items that belong to combat: hitbox/hurtbox drawing, combo counter, attack-selection
  explanations, attack parameter tuning UI, tuning preset save/load, enemy spawning (layouts only now),
  input record/replay.
- Mouse camera; split-screen presentation (architecture is per-player already).

## Known bugs and limitations

- No bugs known in implemented features at this time (all tests pass). Untested on real hardware:
  controller feel, Windows/macOS builds, laptop performance (T27).
- First landing tick may carry one held tick of air velocity (30 Hz cadence parity, reference-faithful;
  Docs/DecisionLog D-012).
- Ceiling rule is simplified (KnownDifferences M7). Flat arena only: no slopes/stairs tuning.
- Godot prints an ALSA warning on Linux machines without audio; harmless.
- Target indicators are owned per actor, so with two players the last writer wins (co-op later).
- Each tick allocates small physics ray-query objects (ground probe, line of sight, camera wall
  ray). Harmless in play, but enough of them left for the garbage collector made the headless test
  runner abort at shutdown; the runner now collects before quitting. Follow-up: reuse one query
  object per component (no behavior change; also helps the laptop, spec T27).

## Test results

Executed 2026-12-09 in this workspace (Linux x86_64, Godot 4.7.2 .NET headless, .NET SDK 8.0.134):

| Command | Result |
|---|---|
| `dotnet build` | 0 warnings, 0 errors |
| `Tools/run_tests.sh` (`godot --headless --path . --fixed-fps 60 res://Tests/TestRunner.tscn`) | **62 passed, 0 failed** (308 checks), exit code 0, clean shutdown, ~1.3 s of tests |
| `Tools/run_render_rate_check.sh` (T24) | **PASS**: digest `1E84C16EB2AD04DC` identical at 30, 60, 120, 144, 240 fps |
| `godot --path . res://Tests/LabScreenshot.tscn` (virtual display, software GL) | Scene renders; grid, shadows, reticles, overlay checked visually |
| `Tools/*.ps1` (Windows PowerShell) | Not executed here (no Windows host); same commands as the .sh scripts |
| Reference cross-check: `cargo test -p character-core --test sim` (jump/landing subset) on the pinned commit | 12/12 passed; used to confirm frame-level landing behavior |

Camera stability (0.1.1): CAM-08 clean forward run 380 ticks — camera yaw, view and facing
deviation 0.000°, sideways path 0.00 cm, logical distance unchanged, eye height and trail constant
once settled (trail 4.621 m = KH2 spring lag at run speed). CAM-09 same run with sideways drift
0.08 ± 0.07 through the stick conditioner: identical result. The same CAM-09 input through the old
round dead zone fails (camera turned 124°, path 22 m off line), confirming the regression test
catches the bug.

Spec acceptance tests covered in Milestone 1: T01 (run/turn/cadence), T02 (jump/land/variable
height), T03 (lock-on camera), T12 (input edges/routing; attack buffering comes with M2), T14 (wall
collision for movement; attack displacement in M2), T15 (target invalidation), T19 (cleanup on
interrupt), T24 (render rate), T25 (two actors / shared resources), T26 (reset/repeatability).
Not yet executable: T04–T11, T13, T16–T18, T20–T23 (later features), T27 (needs the laptop).

Measured values (tests print these):

| Quantity | Result | Reference report |
|---|---|---|
| Takeoff / apex / landing (held jump) | frame 4 / 185.0 u at frame 33 / contact after frame 64 | 4 / 185 at 33 / 65 |
| Same in real physics | airborne at tick 4, apex 1.851 m at tick 33, touchdown tick 64 | — |
| Jump by hold time | 6 ticks 115.1 u, 16 ticks 152.3 u, held 185.0 u | ~115 tapped, 185 held |
| 1-tick tap | 185.0 u (default exe reading), 115.1 u (port toggle) | OPEN |
| Run displacement | 8 u per tick in real physics (max error < 0.1 u) | 8 u/frame |
| 180° turn | 12 ticks | 15°/tick |
| Camera swing-behind | 9.0° in 10 ticks | ~1°/frame |
| Simulation cost | 0.07–0.33 ms per tick (whole world, software-rendered VM) | — |

## Provisional and open gameplay parameters

| Parameter | Value | Label | Where |
|---|---|---|---|
| Run tilt threshold | 0.5 | PROVISIONAL | SoraBaseMovement.tres |
| Move-stick per-axis dead zone | 0.2 (rescaled) | PROVISIONAL (engine value 0.47 documented for KH1 PC) | PlayerInputSource |
| Move "moving" threshold | 0.1 after the dead zone | PROVISIONAL | SoraBaseMovement.tres |
| Camera-stick drift dead zone | 0.15 round | PROVISIONAL | PlayerInputSource |
| Turn rate | 15°/tick | REF-DATA (reported) | SoraBaseMovement.tres |
| Count release during takeoff | false | OPEN (exe reading vs port) | SoraBaseMovement.tres |
| Floor max angle | 38.5° | PROVISIONAL | SoraBaseMovement.tres |
| Capsule | r 0.35 m, h 1.7 m | PROVISIONAL | Player.tscn |
| Jump action length | 10 ticks (ends at takeoff tick 4) | PROVISIONAL | jump.tres |
| Landing any-action window | from tick 8 | PROVISIONAL | land.tres |
| Landing stick exit | tick 14 | REF-OBS | land.tres |
| Soft target range / cone / LOS | 3 m / 100° / required | PROVISIONAL | DefaultTargeting.tres |
| Lock range / release | 12 m / 15 m | REF-EXE reported, PROVISIONAL per spec | DefaultTargeting.tres |
| Lock requires LOS | false | PROVISIONAL (reference behavior) | DefaultTargeting.tres |
| Switch stick threshold | 0.5 | PROVISIONAL | DefaultTargeting.tres |
| Unit mapping | 100 u = 1 m | PROVISIONAL | Kh2Units.cs |
| Lab HP/MP | 100/100 (dummies 100/0) | PROVISIONAL | Data/Attributes |

All camera parameters are REF-EXE values from the reference camera notes (Kh2FieldCamera.tres).

## Next development task

After approval of Milestone 1: **Milestone 2 (also: show buffered attack inputs and their expiry
ticks in the Input Monitor) — basic ground combat** (two normal attacks and a
finisher on one button, ordered combo-row resolver subset from `combo.rs`, bounded input buffer,
authored root-motion curves with wall collision, hit windows and events, explicit hitbox queries,
CombatResolver with per-target hit ledger, damage, hitstun, knockback, hitstop off by default,
procedural sword motion, Combat Lab hitbox drawing / combo counter / selection explanations /
live attack tuning). Feedback from the controller test may change the order.
