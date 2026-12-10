# Development status

Last updated **2026-12-10**. Build **0.5.0**.

## Milestone 5 playtest build

Guard and recoil, Counterguard, Dodge Roll, Quick Run, Aerial Dodge and Aerial Recovery are implemented. The default walk-in encounter still starts waves of three attackers. Press V for practice and tuning. The owner's controller playtest is pending. See section N of Docs/ControllerTesting.md.

Windows verification on Godot 4.7.2 .NET, 2026-12-10. Commands below abbreviate the installed console executable as `godot`.

| Command | Observed result |
|---|---|
| Baseline `dotnet build` and headless TestRunner at 60 Hz | Build clean. With writable APPDATA, 148 passed, 0 failed, 957 checks. The first run in the restricted profile failed I-07 writing diagnostic JSON. |
| `dotnet build -p:NuGetAudit=false -v:q` | 0 errors, 0 warnings. Offline NuGet audit disabled for the verification build. |
| `godot --headless --path . --import` | Exit 0. Godot logged a Windows certificate-store error and an editor hot-reload timer error during import. |
| `godot --headless --path . --fixed-fps 60 res://Tests/TestRunner.tscn` | 154 passed, 0 failed, 1028 checks. Includes defense contacts, input routes, cleanup and Lab tuning/save/load. |
| Same scene with `--fixed-fps` 30, 60, 120, 144, 240 and `-- --digest` | All five exited 0. Identical digest `1E84C16EB2AD04DC-D277E16023FBF798-0C1616D59D2A7D05-432D61CF2F727981`. The first three components match 0.4.1. |

## Milestone 4.5 owner review — 2026-12-09

Developer handbook and conservative C# readability pass on GitHub main at 35a692a (game build 0.4.1). See [the handbook](Docs/Developer/00_Start_Here.md) and the per-file change inventory in CHANGELOG.md. Milestone 5 awaits owner approval.

Verification used a clean project copy of the tracked GitHub files, Godot 4.7.2 .NET console and a local NuGet cache on Windows. Commands below use `godot` for the full console executable path.

| Command | Before C# edits | After C# edits |
|---|---|---|
| `dotnet build -p:NuGetAudit=false --source "$env:NUGET_PACKAGES" -v:q` | 0 errors, 0 warnings | 0 errors, 0 warnings |
| `godot --headless --path . --import` | exit 0 | exit 0 |
| `godot --headless --path . --fixed-fps 60 res://Tests/TestRunner.tscn` | 148 passed, 0 failed, 957 checks | 148 passed, 0 failed, 957 checks |

After the edits, ran `godot --headless --path . --fixed-fps <rate> res://Tests/TestRunner.tscn -- --digest` for 30, 60, 120, 144 and 240. All five exited 0 and returned `1E84C16EB2AD04DC-D277E16023FBF798-0C1616D59D2A7D05`, matching [the archived 0.4.0 record](https://github.com/chilledbill/games/blob/8109c523ea9d6378322bda9dc43274c06fe76973/StratosKingdom/DEVELOPMENT_STATUS.md). The additional seven tests on main cover the 0.4.1 Upper Slash input changes.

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
| Loadout | AbilityLoadout: Slapshot, Slide Dash, Upper Slash, Combo Plus, Air Combo Plus, Negative Combo, Finishing Plus, Combo Master; per-actor copy, Lab panel (key 0) |
| Aerial | Air table (181/182/183, fallback 9), air whiffs advance the count, air combo carried through the fall until landing, limited pursuit (hop ≤ 0.6 m, chase ≤ 3.6 m/s, fixed at start), ground-to-air jump attack for targets 1.1 m+ up, Upper Slash launcher, air flinch (0.5 m hop + drift), gravity policies (rising / falling / suspended / driven / hover), airtime attack limit, landing cleanup |
| Attacks | Vertical Slash (151), Horizontal Slash (153), finisher (155), crowd finisher (154), Slapshot (162), Slide Dash (164, fixed 4 m dash) as ASC abilities with root-motion curves, hit windows, chain and finisher-chain windows; facing committed at the swing's start |
| Hits | Explicit hit spheres on authored paths with KH2 sweep; explicit hurt columns/spheres with KH2 overlap; CombatResolver in stable order; line of sight; per-target ledger (once per live attack, re-hit interval, groups, cleared at attack end); KH2 damage steps 1–4; strongest reaction per tick |
| Reactions | Flinch with KH2 hit-back push; launch with KH2 blow flight and down time; defeat at 0 HP |
| Hitstop | Per actor, off by default, from the next tick, max of overlapping requests; input captured during it. Independent 0–300 tick normal and finisher overrides in the Lab |
| Buffer | One-slot attack buffer, actor-time expiry, replace/consume/drop/expire explicit |
| Readability | Ability readout (H): current ability, phase, combo step and finisher count, selection reason, last six results (hit / miss / interrupted, chains). Isolation test in the key 0 panel. Six distinct procedural sword motions with wind-up, lean and follow-through; finishers lean further and glow gold |
| Presentation | Procedural sword and blade trails, confirmed-contact sparks, mesh-only white flash and recoil, camera render impulses, synthesized swing and hit sounds, stronger finisher cues, and separate player-hit and enemy-hit tuning |
| Lab | Aerial panel (G: four M4 fixtures with hovering dummies, eight aerial values, saved profile), Input Monitor aerial lines, walk-in encounter, stationary combo fixtures, four AI layouts, overlay (including AI state), Input Monitor (F12), hit/hurt drawing (1), Combo Master (2), hitstop (3), targets cannot die (4), restore HP/MP (5), feedback (6/7), spawner (8), AI tuning (9), tuning reload, diagnostic export, frame-rate modes |
| Enemy AI | Passive pursuer, circling, and deliberately slow melee attacker. Per-behavior resources and persisted Lab tuning; attacks use ASC and existing reactions |
| Tuning | Wide sliders with numeric entries, units, individual resets, and tooltips. Up to 10× visual gain |
| Encounters | Default walk-in starts automatic waves of three basic attackers. Manual, auto respawn, fixed rosters and endless waves use validated fixed or seeded random positions, stable actor removal, and persistent Lab settings |
| Tests | 148 automated tests + render-rate digest script (movement, combat and aerial) |

## Unfinished (by plan)

- More contextual ground rows (Vicinity Break, Guard Break, Explosion, Dodge Slash...) and KH2
  wall recoil for swings (KnownDifferences C4, C12).
- Later: Glide, specialized encounter roles (M7), magic/RC (M8).
- Aerial contextual moves (Aerial Sweep, Aerial Dive, Aerial Spiral, Aerial Finish, Magnet Burst) and air wall recoil (KnownDifferences A1, A12).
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

Executed 2026-12-09 for 0.4.1 in this workspace (Linux x86_64, Godot 4.7.2 .NET headless,
.NET SDK 8.0.134):

| Command | Result |
|---|---|
| `dotnet build` | 0 warnings, 0 errors |
| `godot --headless --path . --fixed-fps 60 res://Tests/TestRunner.tscn` | **148 passed, 0 failed** (957 checks), exit code 0 |
| `Tools/run_render_rate_check.sh` | **PASS**. Digest `1E84C16EB2AD04DC-D277E16023FBF798-0C1616D59D2A7D05` at 30, 60, 120, 144 and 240 fps (unchanged from 0.4.0) |
| `godot --path . res://Tests/LabScreenshot.tscn` (virtual display) | Input Monitor shows the Upper Slash line, checked visually |

0.4.0 the same day: 141 passed (920 checks), same digest.

0.3.1 the same day: 125 passed (778 checks), digest `1E84C16EB2AD04DC-D277E16023FBF798`.

Not executed here: the owner's controller playtest (section M) and a Windows run.

Spec acceptance tests covered so far: T01, T02, T03, **T04** (120 u: 151→153→155, pure and in
physics), **T05** (250 u: 153→151→155), **T06** (whiff alternation, count stays 1; Combo Master
reaches the finisher), **T09** (boundaries), **T10** (repeated row), **T11** (ability off), T12
(edges, routing and now **attack buffering**: chain-window start, one press = one swing, expiry,
drop during finisher), **T13** (ledger; two hurt volumes overlapped, one hit), T14 (wall collision
and **root motion into a wall**, no hit through it), T15 (target invalidation and **defeat
mid-swing**), T19, **T20** (hitstop with a press captured during the freeze), T24 (movement and
combat digests), T25, T26 (reset, including after combat), **T08** (Combo Plus / Negative / Finishing
Plus / Combo Master counts, pure and in physics). Milestone 3 fixtures: M3-01..05, M3-I1..I3.
Readability pass: RD-01..03, RD-I1..I4. Upper Slash input: US-01..07. Milestone 4: **T07** (air whiff: 181 -> 182 -> 183, nothing
more before landing, pure and in physics), **T16** (Upper Slash launch, jump pursuit, air combo, air
finisher, height policy, landing; interrupted pursuit), M4-01..04, M4-I1..I7. Not yet
executable: T17, T18,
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
| Combo rows (10 ground, 5 air) | constructed for the reported sequences and Milestone 3/4 contexts | PROVISIONAL | ComboRules/SoraBaseGround.tres, SoraBaseAir.tres |
| Air normals / air finisher | 28 ticks, hit [8,13), chain [18,23), no-gravity [4,14) / 44 ticks, hit [14,19), finisher chain [24,34), no-gravity [2,20) | PROVISIONAL (Master §13) | air_*.tres |
| Air pursuit caps | hop 0.6 m, chase 3.6 m/s; jump attack rise 3.0 m, 4.8 m/s | PROVISIONAL | AerialCombat.tres |
| Air flinch | hop 0.5 m, drift knockback × 0.048 | REF-EXE reported (decay PROVISIONAL) | AerialCombat.tres |
| Upper Slash launch | up 30 / horizontal 6 u per frame (about 2 m on the dummy) | PROVISIONAL | upper_slash.tres |
| Upper Slash window / action buffer | [12,30) of the running ground swing / 20 actor ticks | PROVISIONAL (D-029, responsiveness) | CombatRules.tres, G panel |
| Jump-attack row | target bottom 1.1 m+ up within 2.6 m gap, rise 0.41..2.5 m + jump height | after reported rows 0/33/48; PROVISIONAL | SoraBaseGround.tres row 13 |
| Airtime attack limit | air combo + finishers + 1 | PORT (safety net) | ComboComponent |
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

Owner controller playtest of 0.5.0. Milestone 6 requires separate approval.
