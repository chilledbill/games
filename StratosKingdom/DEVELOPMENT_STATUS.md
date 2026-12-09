# Development status

Last updated: **2026-12-09** · Build: 0.2.6

## Current milestone

**Milestone 2.5 — automatic sparring waves and player-hit tuning are ready for manual playtesting.**
See section J in Docs/ControllerTesting.md. Milestone 3 requires the owner's approval.

Master v2.1 phases covered: 0 (skeleton), 1 (locomotion, camera, soft/hard lock) and 2 (basic
melee: two normals + finisher, data timelines, root motion, hit ledger, contact count, three
targets), plus 2.5 (basic sparring behaviors and walk-in layouts).

## Completed features

| Area | Feature |
|---|---|
| Project | Godot 4.7.2 .NET, net8.0, Compatibility renderer, Jolt, 60 Hz physics + interpolation, input map, collision layers, folder structure |
| Simulation | CombatWorld phases 0–7 (5 contacts and 6 resolve live since 0.2.0), pause, single step, slow motion, reset (own frame), trace |
| GAS-Lite | ASC (grants, CanActivate/RequestAbility, cancel and chain windows, forced vs voluntary, payloads: combo row, aim, reaction; completion, exactly-once cleanup, rejection memory), definitions/snapshots/executions, tags with owners, attributes (HP, MP, Strength, Magic, Defense) |
| Movement | Camera-relative stick, walk/run, instant start/stop, separate turning, 30 Hz velocity cadence, jump takeoff, double-sine rise, capped fall, variable height, air steering/drag, landing hold, walk-off falls, wall collision, simplified ceiling; ability-driven displacement (root motion, hit-back, launch) and frozen ticks |
| Camera | Follow, manual yaw, zoom/height curve, reset, swing-behind, lock-on framing, wall pull-in, spring smoothing, render interpolation, auto-swing toggle |
| Targeting | Soft target with ranked candidates and reasons, hard lock acquire/switch/release, invalidation on defeat/range, reticles, range drawing |
| Combo | One attack button; ported KH2 selector (table order, conditions, range/height/dot windows, anti-repeat, sub, fallback); counter rules (whiff, Combo Master); 5-row provisional ground table; per-row explanations |
| Attacks | Vertical Slash (151), Horizontal Slash (153), finisher (155) as ASC abilities with root-motion curves, hit windows, chain windows; facing committed at the swing's start |
| Hits | Explicit hit spheres on authored paths with KH2 sweep; explicit hurt columns/spheres with KH2 overlap; CombatResolver in stable order; line of sight; per-target ledger (once per live attack, re-hit interval, groups, cleared at attack end); KH2 damage steps 1–4; strongest reaction per tick |
| Reactions | Flinch with KH2 hit-back push; launch with KH2 blow flight and down time; defeat at 0 HP |
| Hitstop | Per actor, off by default, from the next tick, max of overlapping requests; input captured during it. Independent 0–300 tick normal and finisher overrides in the Lab |
| Buffer | One-slot attack buffer, actor-time expiry, replace/consume/drop/expire explicit |
| Presentation | Procedural sword and blade trails, confirmed-contact sparks, mesh-only white flash and recoil, camera render impulses, synthesized swing and hit sounds, stronger finisher cues, and separate player-hit and enemy-hit tuning |
| Lab | Walk-in encounter, stationary combo fixtures, four AI layouts, overlay (including AI state), Input Monitor (F12), hit/hurt drawing (1), Combo Master (2), hitstop (3), targets cannot die (4), restore HP/MP (5), feedback (6/7), spawner (8), AI tuning (9), tuning reload, diagnostic export, frame-rate modes |
| Enemy AI | Passive pursuer, circling, and deliberately slow melee attacker. Per-behavior resources and persisted Lab tuning; attacks use ASC and existing reactions |
| Tuning | Wide sliders with numeric entries, units, individual resets, and tooltips. Up to 10× visual gain |
| Encounters | Default walk-in starts automatic waves of three basic attackers. Manual, auto respawn, fixed rosters and endless waves use validated fixed or seeded random positions, stable actor removal, and persistent Lab settings |
| Tests | 108 automated tests + render-rate digest script (movement and combat) |

## Unfinished (by plan)

- Milestone 3: contextual ground moves (Slapshot, Slide Dash, crowd finisher), ability toggles and
  more combo rows; KH2 wall recoil for swings (KnownDifferences C4).
- Later: aerial combat (M4), defense (M5), specialized encounter roles (M7), magic/RC (M8).
- Lab items still open: in-game attack-data tuning UI (edit .tres + F4 works today) and
  input record/replay.
- Mouse camera; split-screen presentation (architecture is per-player already).

## Known bugs and limitations

- No bugs known in implemented features at this time (all tests pass). Untested on real hardware:
  controller feel, Windows/macOS builds, laptop performance (T27).
- Every attack timing, hit volume and the combo rows are PROVISIONAL (DecisionLog D-015): they
  reproduce the reported selection sequences, not measured KH2 frame data.
- First landing tick may carry one held tick of air velocity (30 Hz cadence parity, reference-faithful;
  Docs/DecisionLog D-012).
- Ceiling rule is simplified (KnownDifferences M7). Flat arena only: no slopes/stairs tuning.
- Godot prints an ALSA warning on Linux machines without audio; harmless.
- Target indicators are owned per actor, so with two players the last writer wins (co-op later).
- Fixed in 0.2.0: per-tick ray query allocations (ground probe, line of sight, camera wall ray now
  reuse one object each).

## Test results

Build 0.2.6 (2026-12-09). `Tools/run_tests.ps1` built with 0 warnings and 0 errors and passed
all 108 tests (643 checks). The Lab screenshot scene verified the bottom shortcut HUD at 960x540.

Executed 2026-12-09 for Milestone 2.5 (Windows x64, Godot 4.7.2 .NET, .NET SDK 10.0.405,
target framework net8.0). Tests used a writable temporary Godot user-data profile and disabled the
NuGet audit for this offline run.

| Command | Result |
|---|---|
| `dotnet build` | 0 warnings, 0 errors with audit disabled |
| `Tools/run_tests.ps1 -Godot <console-exe>` | **108 passed, 0 failed** (643 checks), including full three-enemy wave replacement, player flinch from a confirmed enemy strike, independent player-hit feedback and tuning, and separate hitstop tests |
| `Tools/run_render_rate_check.ps1 -Godot <console-exe>` | **PASS**. Digest `1E84C16EB2AD04DC-D277E16023FBF798` matches 0.2.0 at 30, 60, 120, 144 and 240 fps |
| Scripted graphical launches at 960x540 | Checked the first three enemies after walking in, a player hit and the player-hit controls. A fresh process restored player recoil at 2.35× and reported the original enemy recoil at 1.25×. Controller feel awaits manual playtesting. |

Spec acceptance tests covered so far: T01, T02, T03, **T04** (120 u: 151→153→155, pure and in
physics), **T05** (250 u: 153→151→155), **T06** (whiff alternation, count stays 1; Combo Master
reaches the finisher), **T09** (boundaries), **T10** (repeated row), **T11** (ability off), T12
(edges, routing and now **attack buffering**: chain-window start, one press = one swing, expiry,
drop during finisher), **T13** (ledger; two hurt volumes overlapped, one hit), T14 (wall collision
and **root motion into a wall**, no hit through it), T15 (target invalidation and **defeat
mid-swing**), T19, **T20** (hitstop with a press captured during the freeze), T24 (movement and
combat digests), T25, T26 (reset, including after combat). Not yet executable: T07, T08, T16–T18,
T21–T23 (later features), T27 (needs the laptop).

Measured values (tests print these):

| Quantity | Result | Reference report |
|---|---|---|
| Takeoff / apex / landing (held jump) | frame 4 / 185.0 u at frame 33 / contact after frame 64 | 4 / 185 at 33 / 65 |
| Run displacement | 8 u per tick in real physics | 8 u/frame |
| 120 u fixture, mashing | starts at local 0 / 19 / 39 (chain windows), hits on swing ticks 8 / 10 / 17, dummy HP 100 → 70 | 151→153→155 |
| 250 u fixture, mashing | 153 / 151 / 155 connected | 153→151→155 |
| Hit-back, knockback 125 | 115.0 u total slide | about 110 |
| Finisher launch (up 4, horizontal 45) | dummy flies about 3.6 m in physics | about 300 u |
| Hitstop (enabled) | hit at tick 9 → attacker and dummy frozen ticks 10–12; next swing 22 ticks after the first instead of 19 | — (PROVISIONAL) |
| Simulation cost | 0.05–0.33 ms per tick (whole world, software-rendered VM) | — |

## Provisional and open gameplay parameters

| Parameter | Value | Label | Where |
|---|---|---|---|
| Run tilt threshold | 0.5 | PROVISIONAL | SoraBaseMovement.tres |
| Move-stick per-axis dead zone | 0.2 (rescaled) | PROVISIONAL | PlayerInputSource |
| Turn rate | 15°/tick | REF-DATA (reported) | SoraBaseMovement.tres |
| Count release during takeoff | false | OPEN | SoraBaseMovement.tres |
| Landing any-action window / stick exit | from tick 8 / tick 14 | PROVISIONAL / REF-OBS | land.tres |
| Soft target range / cone / LOS | 3 m / 100° / required | PROVISIONAL | DefaultTargeting.tres |
| Lock range / release | 12 m / 15 m | REF-EXE reported, PROVISIONAL per spec | DefaultTargeting.tres |
| Combo rows (5) | constructed for the reported sequences | PROVISIONAL | ComboRules/SoraBaseGround.tres |
| Combo length / finishers | 3 / 1 | REF (reported base values) | Player.tscn ComboComponent |
| Attack lengths, hit and chain windows | 30/[8,12)/[19,25), 30/[9,13)/[20,26), 46/[16,21)/none | PROVISIONAL (Master §13) | ground_*.tres |
| Root motion | 1.5 m / 0.8 m / 0.9 m | first REF-EXE reported, others PROVISIONAL | ground_*.tres |
| Hit volume | sphere r 0.35–0.4 m on authored paths | PROVISIONAL | ground_*.tres |
| Knockback normals / finisher launch | 125 u / up 4, horizontal 45 | REF-EXE reported (first swing, finishers) | ground_*.tres |
| Damage | Strength 10, power 100, dummy Defense 0, HP 100 | PROVISIONAL (lab) | Data/Attributes, ground_*.tres |
| Flinch hold / launch down time | 30 / 40 ticks | PROVISIONAL | hit_flinch.tres, hit_launch.tres |
| Hitstop | Off by default. At 1×, 3 normal / 5 finisher ticks. | PROVISIONAL | CombatRules.tres, ground_*.tres |
| Attack buffer | 20 actor ticks, one slot | PROVISIONAL | CombatRules.tres |
| Unit mapping | 100 u = 1 m | PROVISIONAL | Kh2Units.cs |

All camera parameters are REF-EXE values from the reference camera notes (Kh2FieldCamera.tres).

## Next development task

After approval of Milestone 2.5: **Milestone 3 — contextual ground** (ordered combo rows with
Slapshot / Slide Dash, crowd finisher, ability toggles, distance and crowd fixtures, trace of why;
no unrestricted homing). Feedback from the controller test may change the order, and attack
timings should be tuned from footage first (Docs/MeasurementLog.md).
