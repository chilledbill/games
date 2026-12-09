# Development status

Last updated: **2026-12-09** · Build: 0.3.1

## Current milestone

**Milestone 3 — contextual ground combo: implemented and tested, plus a readability pass (0.3.1:
ability readout on key H, distinct sword motions, isolation test). Waiting for the owner's approval**
(controller test, Docs/ControllerTesting.md sections K and L) before Milestone 4 (aerial combat) starts.

Master v2.1 phases covered: 0 (skeleton), 1 (locomotion, camera, soft/hard lock), 2 (basic melee),
2.5 (sparring AI, walk-in waves; owner addition) and 3 (ordered contextual rows, Slapshot, Slide
Dash, crowd finisher, ability toggles, Combo Plus / Negative Combo / Finishing Plus).

## Completed features

| Area | Feature |
|---|---|
| Project | Godot 4.7.2 .NET, net8.0, Compatibility renderer, Jolt, 60 Hz physics + interpolation, input map, collision layers, folder structure |
| Simulation | CombatWorld phases 0–7 (5 contacts and 6 resolve live since 0.2.0), pause, single step, slow motion, reset (own frame), trace |
| GAS-Lite | ASC (grants, CanActivate/RequestAbility, cancel and chain windows, forced vs voluntary, payloads: combo row, aim, reaction; completion, exactly-once cleanup, rejection memory), definitions/snapshots/executions, tags with owners, attributes (HP, MP, Strength, Magic, Defense) |
| Movement | Camera-relative stick, walk/run, instant start/stop, separate turning, 30 Hz velocity cadence, jump takeoff, double-sine rise, capped fall, variable height, air steering/drag, landing hold, walk-off falls, wall collision, simplified ceiling; ability-driven displacement (root motion, hit-back, launch) and frozen ticks |
| Camera | Follow, manual yaw, zoom/height curve, reset, swing-behind, lock-on framing, wall pull-in, spring smoothing, render interpolation, auto-swing toggle |
| Targeting | Soft target with ranked candidates and reasons, hard lock acquire/switch/release, invalidation on defeat/range, reticles, range drawing |
| Combo | One attack button; ported KH2 selector (table order, conditions, range/height/dot windows, anti-repeat, sub, fallback; kind-2 every-target rule); counter rules (whiff, Combo Master); 8-row provisional ground table; per-row explanations; combo ends after its last finisher |
| Loadout | AbilityLoadout: Slapshot, Slide Dash, Combo Plus, Negative Combo, Finishing Plus, Combo Master; per-actor copy, Lab panel (key 0) |
| Attacks | Vertical Slash (151), Horizontal Slash (153), finisher (155), crowd finisher (154), Slapshot (162), Slide Dash (164, fixed 4 m dash) as ASC abilities with root-motion curves, hit windows, chain and finisher-chain windows; facing committed at the swing's start |
| Hits | Explicit hit spheres on authored paths with KH2 sweep; explicit hurt columns/spheres with KH2 overlap; CombatResolver in stable order; line of sight; per-target ledger (once per live attack, re-hit interval, groups, cleared at attack end); KH2 damage steps 1–4; strongest reaction per tick |
| Reactions | Flinch with KH2 hit-back push; launch with KH2 blow flight and down time; defeat at 0 HP |
| Hitstop | Per actor, off by default, from the next tick, max of overlapping requests; input captured during it. Independent 0–300 tick normal and finisher overrides in the Lab |
| Buffer | One-slot attack buffer, actor-time expiry, replace/consume/drop/expire explicit |
| Readability | Ability readout (H): current ability, phase, combo step and finisher count, selection reason, last six results (hit / miss / interrupted, chains). Isolation test in the key 0 panel. Six distinct procedural sword motions with wind-up, lean and follow-through; finishers lean further and glow gold |
| Presentation | Procedural sword and blade trails, confirmed-contact sparks, mesh-only white flash and recoil, camera render impulses, synthesized swing and hit sounds, stronger finisher cues, and separate player-hit and enemy-hit tuning |
| Lab | Walk-in encounter, stationary combo fixtures, four AI layouts, overlay (including AI state), Input Monitor (F12), hit/hurt drawing (1), Combo Master (2), hitstop (3), targets cannot die (4), restore HP/MP (5), feedback (6/7), spawner (8), AI tuning (9), tuning reload, diagnostic export, frame-rate modes |
| Enemy AI | Passive pursuer, circling, and deliberately slow melee attacker. Per-behavior resources and persisted Lab tuning; attacks use ASC and existing reactions |
| Tuning | Wide sliders with numeric entries, units, individual resets, and tooltips. Up to 10× visual gain |
| Encounters | Default walk-in starts automatic waves of three basic attackers. Manual, auto respawn, fixed rosters and endless waves use validated fixed or seeded random positions, stable actor removal, and persistent Lab settings |
| Tests | 125 automated tests + render-rate digest script (movement and combat) |

## Unfinished (by plan)

- More contextual ground rows (Vicinity Break, Guard Break, Explosion, Dodge Slash...) and KH2
  wall recoil for swings (KnownDifferences C4, C12).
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
- **Owner note (0.3.1 playtest): Slapshot has very low visual readability.** It is still hard to
  recognize on screen after the readability pass. Recorded only; no change requested yet.
- Godot prints an ALSA warning on Linux machines without audio; harmless.
- Target indicators are owned per actor, so with two players the last writer wins (co-op later).
- Fixed in 0.2.0: per-tick ray query allocations (ground probe, line of sight, camera wall ray now
  reuse one object each).

## Test results

Executed 2026-12-09 for the 0.3.1 readability pass in this workspace (Linux x86_64, Godot 4.7.2
.NET headless, .NET SDK 8.0.134):

| Command | Result |
|---|---|
| `dotnet build` | 0 warnings, 0 errors |
| `godot --headless --path . --fixed-fps 60 res://Tests/TestRunner.tscn` | **125 passed, 0 failed** (778 checks), exit code 0 |
| `Tools/run_render_rate_check.sh` | **PASS**. Digest `1E84C16EB2AD04DC-D277E16023FBF798` (unchanged from 0.3.0: the pass does not change gameplay) at 30, 60, 120, 144 and 240 fps |
| `godot --path . res://Tests/LabScreenshot.tscn` (virtual display) | Readout during the finisher with the overlay hidden, and the isolation test with the panel open, checked visually |

Milestone 3 (0.3.0) the same day: 118 passed (691 checks), same digest.

Earlier, for 0.2.6 the owner's Windows run (`Tools/run_tests.ps1`, .NET SDK 10.0.405) passed all
108 tests and the render-rate check with the same digest.

Spec acceptance tests covered so far: T01, T02, T03, **T04** (120 u: 151→153→155, pure and in
physics), **T05** (250 u: 153→151→155), **T06** (whiff alternation, count stays 1; Combo Master
reaches the finisher), **T09** (boundaries), **T10** (repeated row), **T11** (ability off), T12
(edges, routing and now **attack buffering**: chain-window start, one press = one swing, expiry,
drop during finisher), **T13** (ledger; two hurt volumes overlapped, one hit), T14 (wall collision
and **root motion into a wall**, no hit through it), T15 (target invalidation and **defeat
mid-swing**), T19, **T20** (hitstop with a press captured during the freeze), T24 (movement and
combat digests), T25, T26 (reset, including after combat), **T08** (Combo Plus / Negative / Finishing
Plus / Combo Master counts, pure and in physics). Milestone 3 fixtures: M3-01..05, M3-I1..I3.
Readability pass: RD-01..03, RD-I1..I4. Not yet
executable: T07, T16–T18,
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
| Combo rows (8) | constructed for the reported sequences and Milestone 3 contexts | PROVISIONAL | ComboRules/SoraBaseGround.tres |
| Slapshot / Slide Dash / crowd finisher rows | gap 0..70 u / 300..650 u / foe within 300 u, >45° off aim | PROVISIONAL (D-024) | ComboRules/SoraBaseGround.tres |
| Slide Dash distance | fixed 4.0 m | PROVISIONAL | slide_dash.tres |
| Finisher-chain window | [26,36) on finishers (Finishing Plus only) | PROVISIONAL | ground_finisher*.tres |
| Combo length / finishers | 3 / 1, +1 per Combo Plus, -1 Negative, +1 finisher per Finishing Plus | REF (reported) | AbilityLoadout |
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

After approval of Milestone 3: **Milestone 4 — aerial combat** (air rows and air finishers, Air
Combo Plus, air whiff counting per T07, no perpetual flight). Controller feedback on Slapshot /
Slide Dash ranges may come first; all attack timings still want footage (Docs/MeasurementLog.md).
