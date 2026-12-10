# Known differences from KH2FM (base-form Sora)

Status labels: **OPEN** = unknown, needs evidence; **APPROX** = deliberate approximation;
**SCOPE** = not implemented yet by plan. Update this file instead of claiming fidelity.

## Movement

| # | Topic | Status | Detail |
|---|---|---|---|
| M1 | Walk/run tilt threshold | OPEN | 0.5 tilt (reference hypothesis). Walk is a fixed 2 u/frame below it, not analog. |
| M2 | Move dead zone | APPROX | Pad: per-axis dead zone first (see I1), then the 0.1 "moving" threshold (reference host value). |
| M3 | Turn rate | OPEN | 15°/tick as reported in the spec; actual prty value not independently confirmed. |
| M4 | Takeoff release | OPEN | Default follows the reference author's exe reading (a release during the 4 takeoff frames does not shorten the jump; a 1-frame tap gives 185 u). Port behavior available as a toggle. |
| M5 | 30 Hz cadence phase | OPEN | Even ticks from spawn/reset. Can make the first landing tick carry one held air tick of motion (≤ 8 u). |
| M6 | Collision body | APPROX | Capsule r 0.35 m / h 1.7 m instead of KH2's r 0.9 m sphere + lower wall sphere. Wall standoff and step behavior differ. Stairs/slopes not modeled (flat arena). |
| M7 | Ceilings | APPROX | Rising into a ceiling switches to a fall from rest. KH2's "<49% of intended rise" test and 16-frame air-command lock are not implemented. |
| M8 | Landing button acceptance | OPEN | Buttons other than jump accepted from landing tick 8 (reference hypothesis). |
| M9 | Ledge grab, High Jump, Glide | SCOPE | Later milestones. Airborne Jump can recover an eligible launch. |
| M10 | Air target speed | OPEN | Air steering targets the walk/run speed of the current tilt (reference hypothesis). |

## Input

| # | Topic | Status | Detail |
|---|---|---|---|
| I1 | Move-stick dead zone | OPEN | Per-axis dead zone 0.2 with rescale (PROVISIONAL). The engine's documented pad step uses 60/127.5 ≈ 0.47 per axis (KH1 PC exe); KH2's value is unknown. The reference's KH1 logs also suggest KH2 walks from about 0.28 and runs from about 0.6 tilt; our walk/run thresholds (0.1/0.5 after the dead zone) are unverified. |
| I2 | Camera-relative input | APPROX | The stick is turned by the smoothed view direction of the previous tick (as the reference host does); KH2's exact source angle is not documented. |

## Camera

| # | Topic | Status | Detail |
|---|---|---|---|
| C1 | Field row | APPROX | Only row 0 (normal field) is used; large-room rows and per-room camera objects are not modeled. |
| C2 | Lock-on side offset direction | OPEN | 20° added in the direction the camera already turns (reference "Inferred"). |
| C3 | Stick scaling past half tilt | OPEN | Speed scales with tilt after the half-tilt threshold (reference "Inferred"). |
| C4 | Camera collision | APPROX | Single ray from chest to eye against layer 8, like the reference; no camera volumes. |
| C5 | Screen test frame | APPROX | Uses the game's 4:3 512×416 frame internally even on 16:9 displays (as the reference). |
| C6 | Mouse camera | SCOPE | Not implemented; keyboard arrows emulate the right stick. |
| C8 | Running camera trail | REF-EXE | While running, the eye trails the goal by the KH2 spring: horizontal eye distance grows from 4.20 m to about 4.62 m and returns on stopping. Intended, not a distance change. |
| C7 | Soft-target camera influence | OPEN | Only the hard lock moves the camera (as the reference); unknown whether KH2's auto-target affects it. |

## Targeting

| # | Topic | Status | Detail |
|---|---|---|---|
| T1 | Soft target selection | OPEN | Nearest within 3 m, 100° facing cone, line of sight: all PROVISIONAL. Reference: "nearest within reach", approximate. Stick/camera influence not modeled. |
| T2 | Lock-on ranges | OPEN | 12 m acquire / 15 m release (reported sstm 1200/1500), labeled PROVISIONAL per spec. |
| T3 | Lock-on and walls | OPEN | No visibility requirement for hard lock (reference behavior); toggle available. |
| T4 | Reticles | APPROX | Small blue ring (soft) and large orange ring (lock) as simple meshes. |

## Combat Lab and simulation

| # | Topic | Status | Detail |
|---|---|---|---|
| L1 | Determinism | APPROX | Same build + same inputs gives identical traces in our tests at 30–240 render FPS. Cross-machine determinism is not promised. |
| L2 | Combat scope | SCOPE | Ground and air combos, Upper Slash, and one enemy sparring swing. Milestone 5 adds physical defense. Glide, magic and later combo-specific Square moves remain deferred. |
| L3 | Encounter Lab | PROVISIONAL | The spawner places authored training enemies at validated player-relative points. Fixed rosters, timed replacements and repeating waves are Lab tools. |
| L4 | Sparring AI | PROVISIONAL | Direct pursuit, circling and one interruptible swing are original Lab behaviors. They use simple local steering. |
| L5 | Default playtest | PROVISIONAL | Walk-in waves each contain three basic attackers. The player uses the common flinch/launch abilities and a separate cosmetic feedback profile. |

## Combat (Milestone 2)

| # | Topic | Status | Detail |
|---|---|---|---|
| C1 | Combo table | PROVISIONAL | Five constructed rows reproduce the reported 120 u / 250 u / no-target sequences; the original 37-row PTYA table is not used (DecisionLog D-015). Selector algorithm: REF-EXE as reported. |
| C2 | Attack timing | PROVISIONAL | Lengths, hit windows and chain windows from Master §13 bootstrap values, not KH2 motion triggers. Needs footage (MeasurementLog). |
| C3 | Hit volumes | APPROX | One sphere per swing on an authored path; KH2 uses the Keyblade's bone-attached shapes. Overlap rules and sweep are KH2's. |
| C4 | Wall contact | DIFFERENT | KH2 base swings recoil off walls (BG-hit flag, motion 41/43); we refuse contacts blocked by walls and do not recoil (D-016). |
| C5 | Hit reactions | APPROX | Hit-back push and launch flight follow reported formulas; flinch hold (30 ticks) and down time (40 ticks) are PROVISIONAL; no front/back flinch distinction. |
| C6 | Damage | PARTIAL | KH2 steps 1–4 (stat − defense, clamp, weaknesses × power, round up). Difficulty, boosts, low-HP rules not applied. Lab stats PROVISIONAL (Strength 10, power 100). |
| C7 | Hitstop | OPEN | Off by default. Authored requests use a PROVISIONAL 3 / 5 ticks. The Lab can override normal and finisher freezes independently from 0 to 300 ticks. KH2 behavior to be measured. |
| C8 | Input buffer | OPEN | One slot, 20 actor ticks, PROVISIONAL (D-017). |
| C9 | Attack facing | APPROX | The swing turns instantly to its target (else the stick) at its start and keeps that facing; KH2's exact turn rule is not extracted. No combo direction lock (reference PORT-ONLY). |
| C10 | Body push | DIFFERENT | KH2 pushes overlapping bodies apart by weight; here bodies simply block each other (a lunge stops at the target). |
| C11 | Impact presentation | PROVISIONAL | Blade trails, hurt-surface sparks, white flash, mesh recoil, camera impulse and synthesized audio are original tuning for the capsule prototype. |
| C12 | Contextual rows | PROVISIONAL | Slapshot, Slide Dash and crowd finisher rows are constructed (D-024): ranges, angles and table order are not KH2 data. Only these three contextual moves exist; Vicinity Break, Explosion, Guard Break etc. are later work. |
| C13 | Slide Dash | APPROX | Fixed 4.0 m dash along the facing committed at the start. KH2's own displacement profile is not measured. |
| C14 | Air abilities in the loadout | DONE (0.4.0) | Air Combo Plus, Negative Combo, Finishing Plus and Combo Master apply to the air combo (Milestone 4). |

## Aerial combat (Milestone 4)

| ID | Topic | Status | Note |
|---|---|---|---|
| A1 | Air rows | PROVISIONAL | Five constructed air rows (finisher 183, swings 181/182 with a target in reach, fallback 9 and its alternate). Ranges, height windows and pursuit fields are not the original PTYA rows. Aerial Sweep, Aerial Dive, Aerial Spiral, Aerial Finish and Magnet Burst are not implemented. |
| A2 | Air whiffs advance the count | REF-OBS | Reported from play; the executable path is not traced (reference notes). Whiffing in the air therefore ends in the air finisher. |
| A3 | Air combo through the fall | PORT (inferred) | An air swing that ends in the air keeps its combo until landing; after the air finisher nothing starts before the landing (D-028). Inferred from the table by the reference port, not traced in the exe. |
| A4 | Air attack timing and hang | PROVISIONAL | 28-tick air normals, 44-tick air finisher (Master §13 bootstrap), no-gravity windows [4,14) and [2,20). The KH2 motions' own no-gravity ranges are not measured. |
| A5 | Pursuit | APPROX | Reference rule (height clamped to the row window, speed gap / uptime clamped), but the rise matches the attacker's middle to the target's (not the feet) and Lab caps apply (D-028). The chase decays by air drag; no homing. |
| A6 | Ground-to-air jump attack | APPROX | After KH2's first ground rows (flags 2|8, jump 41+, primary 1.1 m+ up within 2.6 m). Its motion is a project placeholder (901); KH2 plays an air swing family here. |
| A7 | Upper Slash | PROVISIONAL | Equippable launcher on the action button during a ground combo (reference s177 Square rule, a port choice). Its window ([12,30) of the running swing) and its 20-tick press buffer are tuned for responsiveness, not measured (D-029). Launch up 30 / horizontal 6 is tuned for the dummy, not extracted. Finishing Leap, Horizontal Slash (air) and the rest of the Square table wait for Milestone 5. |
| A8 | Air flinch | APPROX | 50-unit hop and hit_back_to_jump drift as reported; the drift decays like the ground push (PROVISIONAL). Front/back air flinch motions are not distinguished. |
| A9 | Airtime limit | PORT | At most (air combo + finishers + 1) attacks per airtime, whatever the route (isolation test included). KH2's own guard against endless air combos is the combo count and the landing rule; the explicit cap is a safety net (D-028). |
| A10 | Flyers | LAB | Hovering Lab dummies hold a fixed height and climb back after reactions (MovementController hover). Real KH2 flyers have their own AI and motions. |
| A11 | Landing during an air swing | APPROX | The forced landing action replaces the swing at once. KH2's exact landing-cancel rule for air attacks is OPEN. |
| A12 | Wall recoil in the air | SCOPE | KH2's air wall recoil (motion 43, 50-unit hop) is not implemented (see C4). |

## Defensive combat

Guard [2,14) of 24 ticks, the 65-degree half-angle and shield geometry are PROVISIONAL. Roll travel of 435 reference units is REF-DATA as reported. Its 4.35 m conversion, constant-speed travel, immunity timebase, Quick Run profile, counter timings, and aerial movement and protection are PROVISIONAL. The Lab uses a single tunable roll level. Counterguard uses an original radial hit path. Feedback uses procedural shapes and audio. Slapshot's low visual readability remains an open playtest note.
