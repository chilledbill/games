# Decision log

Conflicts or gaps found between the three specifications, the brief and the reference, and how
they were resolved. Newest last. "Spec" = Master v2.1, "GAS" = GAS-Lite v0.2, "Runtime" =
Runtime Architecture v0.2.

## D-001 Toolchain (2026-12-08)

Godot **4.7.2-stable .NET** (latest stable at implementation start) with **.NET 8** (`net8.0`).
Jolt physics, Compatibility renderer, physics interpolation enabled. Recorded in README.

## D-002 Test framework (2026-12-08)

Spec allows "a simple command-line C# test project or a Godot headless test scene; do not add
multiple frameworks". Chosen: one dependency-free runner inside Godot headless
(`Tests/TestRunner.tscn`), covering pure unit tests and real-scene integration tests. Reason: no
NuGet test packages needed (works offline, nothing to approve), tests can use Godot math types and
real physics, one command, explicit exit code. Test code compiles into the game assembly; it can be
excluded from exports later.

## D-003 Jump and landing are ASC abilities; airborne free movement is not (2026-12-08)

The spec lists states FreeGround/JumpRise/Fall/Land and requires one action authority. The
reference treats Jump (takeoff frames) and Land (hold) as actions, and airborne free movement as
"Free". Decision: `jump` (takeoff, completes at the takeoff event) and `land` (forced on
touchdown) are authored abilities in `Data/Abilities`; JumpRise/Fall are physical states of the
MovementController with an empty action slot. This gives Milestone 2 one place to decide what can
cancel a landing or a takeoff, without a second state machine.

## D-004 Landing is a forced transition (2026-12-08)

Runtime §5 orders forced transitions before voluntary ones. Touchdown is reported by the
MovementController in phase 4 and consumed by the actor in phase 2 of the next tick, where the ASC
starts `land` as a Forced request (bypasses cancel windows, still checks Dead). Same frame
relationship as the reference (land at the start of the step after the touching move).

## D-005 Camera runs on the simulation tick, rendering interpolates (2026-12-08)

Spec §5.2 suggests render-rate smoothing `1-(1-a60)^(dt*60)`; Runtime requires a logical camera yaw
snapshot for input. Decision: step the reference camera model exactly once per 60 Hz tick (phase 7)
and interpolate the last two results at render time. This is the reference's own per-frame spring,
gives the same camera at any FPS (verified by T24), and the logical yaw for stick conversion is the
previous tick's view. No conflict with "camera is not a combat authority".

## D-006 Targeting ranges and facing check (2026-12-08)

Spec §13: soft/hard/release 3/12/15 m PROVISIONAL; §5.1: "nearest eligible target with facing and
visibility checks". Reference: auto-target is nearest within reach with no facing preference;
lock-on is nearest within 1200 with no facing preference and no visibility test.
Decision: soft target = nearest within 3 m, inside a 100° half-angle facing cone, visible (all
PROVISIONAL, all in `DefaultTargeting.tres`). Hard lock = nearest within 12 m, no facing
preference, **no visibility requirement by default** (matches the reference; toggle provided).
Distances: planar for soft (reference `dist_h`), 3D for lock (reference `dist3`).

## D-007 Variable jump: takeoff-release default (2026-12-08)

The reference host counts a release during the 4 takeoff frames; the reference author reports the
executable does not (hold flag starts with the airborne jump). Spec: don't copy port-only behavior.
Decision: default to the exe reading (`CountJumpReleaseDuringTakeoff = false`), keep the port
behavior as a toggle, status OPEN until footage of very short taps is measured.

## D-008 Turn rate source (2026-12-08)

Spec table: 15°/tick. Reference docs say the value comes from `prty` but do not print it; the host
placeholder is 0.25 rad (14.3°). Using 15°/tick labeled REF-DATA (as reported in the spec); verify.

## D-009 Collision body (2026-12-08)

KH2's map collision is a sphere r = 90 u centered 115 u above the feet plus a lower wall sphere
(reference). Spec §6: make capsule dimensions explicit and do not assume it duplicates KH2.
Decision: capsule r = 0.35 m, h = 1.7 m (visual and physical identical). Consequence: Sora-sized
standoff from walls is ~0.35 m instead of ~0.9 m. Listed in KnownDifferences.

## D-010 Slow motion (2026-12-08)

Runtime §3: slow motion may reduce pacing but must not change tick counts; `Engine.TimeScale` would
scale the physics delta and therefore `MoveAndSlide` distance. Decision: slow motion lowers
`Engine.PhysicsTicksPerSecond`; the MovementController divides each tick's displacement by the real
physics delta so a tick always moves the same distance. Verified by test I-06.

## D-011 Input namespace (2026-12-08)

Folder `Scripts/Input/` uses namespace `StratosKingdom.InputSystem` because a namespace named
`Input` hides `Godot.Input` for every file under `StratosKingdom.*`.

## D-013 Camera wobble with the stick held forward: per-axis move-stick dead zone (2026-12-09)

Reported in controller testing: holding the left stick straight forward made the camera turn
left/right and change distance with the right stick untouched and no lock-on.

Investigation (probe at 60 Hz, camera-relative stick, unobstructed lane):

- Perfectly clean forward stick: camera yaw, facing and path stay exactly straight for 400+ ticks.
  The camera-relative input → facing → swing-behind → spring loop is stable on its own.
- Forward stick with ±0.06 sideways jitter: camera yaw wanders ±5°, facing ±7°.
- Forward stick with a 0.08 sideways bias (pad drift): continuous spiral, about −180° in 10 s.
- The logical camera distance never changed (4.20 m). The visible "distance change" is the eye's
  spring lag: the eye trails to 4.62 m while running and returns to 4.20 m on stopping. Near the
  south wall the wall pull-in also shortens it.

Root cause: `PlayerInputSource` used a single round dead zone (0.15) with no per-axis handling.
At full forward tilt the stick's sideways noise/drift passed through unchanged, so the stick
direction was a few degrees off straight. That is then correctly amplified by KH2's own rules:
facing turns toward the stick at 15°/tick, and the swing-behind camera (REF-EXE) turns up to
~1°/tick toward the facing whenever the player moves; camera-relative input then re-applies the
same offset relative to the new view, so a constant bias becomes a steady turn and jitter becomes
wobble.

KH2 check: swing-behind toward the facing, the 1°/tick rate, the spring rates and the
camera-relative stick are all REF-EXE or reference-host behavior and stay unchanged. The engine's
pad step (reference docs/kh1-camera.md §5.1, KH1 PC executable, [high]) removes a dead zone **per
axis** (60/127.5 ≈ 0.47), rescales and clamps to length 1, so a forward stick has a sideways value
of exactly 0. Our input had no equivalent.

Decision: add `StickConditioner` (per-axis dead zone, rescale, clamp) for the move stick in
`PlayerInputSource`. Amount 0.2, PROVISIONAL: the 0.47 value is documented for KH1 PC, not KH2, and
would leave a very narrow walk band with our 0.1/0.5 walk/run thresholds. The camera stick keeps
its round drift dead zone; KH2's half-tilt rule per axis already applies there. Swing-behind,
smoothing and automatic distance behavior are untouched. Regression tests CAM-08/09/10 and T12-f.

## D-014 Input Monitor reads, never processes (2026-12-09)

The Combat Lab Input Monitor (F12) must not become a second input path. It reads
`PlayerContext.GetInputMonitorSnapshot()`: the frames the context already captured, plus
`PlayerInputSource.SampleDiagnostics()`, which calls the same stick functions as `CaptureFrame`
but consumes no edges. Verified by T12-g and I-09 (simulation trace identical with the monitor
open and sampled every tick). One monitor per PlayerContext for future split-screen.

(Note: this file was accidentally emptied by the 0.1.1 commit; restored with D-013 in 0.1.2.)

## D-012 30 Hz velocity cadence phase (2026-12-08)

Velocity is recomputed on even actor movement ticks counted from spawn/reset (reference counts from
character creation). Consequence: when touchdown happens on a velocity tick, the first landing tick
still carries one tick of held air velocity (≤ 8 u), exactly as the reference algorithm does. The
reference's own landing test happens to land on the other parity. Kept (faithful to the model);
the phase is an OPEN validation question per Spec §3.1.

## D-015 Combo table subset and attack data are constructed, not extracted (2026-12-09)

Spec §8 asks for the reference selector with "the necessary subset of rows"; the original PTYA
table is read from the user's install by the reference and is not available here. The selector is
ported as is (REF-EXE as reported). The five rows in `SoraBaseGround.tres` are PROVISIONAL and were
chosen so the reported sequences come out: 120 u connected 151→153→155, 250 u 153→151→155,
no target 151↔153. Height (-20/-110) and kind-1 dot windows (0.99996..1) follow the values the
reference reports for KH2 ground swing rows. Attack timings use the Master §13 bootstrap table;
first-swing root 1.5 m and the knockback/launch values are reported REF-EXE numbers; the finisher's
root was lengthened to 0.9 m (table: 0.6) so it reaches a target pushed back by two normals. All
are labeled in the data and exposed for tuning.

## D-016 Hit detection: explicit math volumes, world-time ledgers, line of sight (2026-12-09)

Runtime §2 prefers explicit queries over Area3D callbacks. Hurt volumes are plain nodes
(`HurtVolume`: column or sphere) tested with KH2's overlap rules in our own code, after movement in
phase 5; the old dummy Area3D hurtbox was removed so there is one truth. Ledger timers (group timer,
re-hit slots) count world ticks, not actor ticks (Spec: "separate counters for … per-target re-hit
timers"; our choice, OPEN). KH2's base swings carry a "hits background" flag that recoils off walls;
we do not model the recoil yet. Instead a contact needs a clear line from the attacker's chest to
the contact point, which satisfies T14 ("no guaranteed hit through obstacle"). Listed in
KnownDifferences C4.

## D-017 Attack buffer policy (2026-12-09)

Spec T12 ("legal bounded buffer only; no double consume or skip") and Runtime §3 (actor-time
expiry) set the shape, not the numbers. Chosen: one slot per actor, a new press replaces the
waiting one, lifetime 20 actor ticks (CombatRules, PROVISIONAL), retried silently every tick, kept
only while the current action has a window ahead that could accept an attack, dropped otherwise
(e.g. during a finisher, which has no chain window: no illegal post-finisher buffer). A press during
hitstop is captured and evaluated after the freeze. KH2's own buffer length is unknown (OPEN).

## D-018 Reset frame runs no tick (2026-12-09)

With dummies moving (knockback), an arena reset could teleport a dummy onto the player's old
position; Jolt still saw the old position until the next physics step, and the dummy's first
MoveAndSlide pushed it 0.35 m out. The reset now happens on a physics frame of its own and the first
tick runs on the next frame. Runtime §6 reset rules are unchanged (no engine restart); T26-b checks
exact spawn positions after a reset mid-combo.

## D-019 Milestone 2 combat feedback (2026-12-09)

`CombatFeedback` connects to the current world's `HitResolved` event and plays impact cues for
effective results. The cue position projects the winning sweep sample onto the confirmed hurt
surface. The original sample stays in the line-of-sight check. The result also carries the
attacker's horizontal push direction, the surface normal for sparks and the execution's finisher
flag. `ActorPresenter` samples the actual weapon pivot and blade endpoints for the ribbon and
updates a separate mesh subtree for recoil and white flash. The render camera uses local
`Camera3D.HOffset` and `VOffset`; input and targeting keep reading the logical camera model.

All presentation tuning is PROVISIONAL. The Lab defaults are in
`Data/Presentation/DefaultCombatFeedback.tres` and each feedback node edits a runtime copy.
Trails and sparks decay in render time. Flash and mesh recoil advance on world ticks, including
while an actor is in hitstop, so the mesh offset interpolates and both effects can be inspected by
single-stepping. Normal/finisher flash stays bright for 3/4 ticks, recoil starts at 0.085/0.15 m
and falls back over 6/9 ticks, and sparks use 7/12 streaks. Reset clears all active cues. Audio is
synthesized from noise and oscillators in `CombatFeedbackAudio`; it uses zero external samples.

Hitstop remains a resolver rule and starts off. At 1×, requests use the existing per-hit
3/5-tick defaults. The Lab can scale future requests in 0.25 steps from 0× to 2×, rounded to
whole ticks. The master cosmetics switch can therefore isolate presentation for an A/B comparison.

## D-020 Live impact tuning and portable Lab profiles (2026-12-09)

This extends D-019 with live, PROVISIONAL presentation settings. Strong is the project default,
Subtle approximates the original impact pass, and Exaggerated is for tuning at the upper end.
The combined visual gain for each effect is capped at 5× its base. Certain controls have tighter
limits, including trail width and audio gain. Particle counts cap at 35 per normal burst and 60
per finisher burst. Existing sword ribbons and spark bursts read current presentation values, and
the mesh-only impact and render camera continue to read the settings while active.

The Lab's normal and finisher sliders apply individual tick overrides on future resolved hits.
An unset override continues to use the authored hit value and the rules' scale. A value of zero
disables freeze for that hit type. The existing hitstop switch and actor clocks still own timing.

Save Settings atomically writes the versioned `user://combat_feedback.json` startup profile.
The same format can be exported and imported by path. Restore Defaults affects the working
settings, and Save Settings makes that choice durable. Cosmetic presets leave hitstop alone.

## D-021 Lab enemy spawner (2026-12-09)

EnemySpawner runs at the structural boundary after phase 7. All placement and respawn delays
use the total number of simulation ticks completed. Zero delay allows replacement on the next
tick after removal so the physics broadphase can drop the old body. Removal ends the enemy's
execution through ASC, disconnects its ledger callback, drops live resolver contacts, invalidates
target candidates and locks, and detaches the body. Historical hit results keep their old IDs.

Placement probes for a floor, checks world line of sight from the player, and checks the enemy's
authored body shape against world and actor bodies. A conservative footprint test covers actors
registered during the same boundary. Fixed placement uses evenly spaced angles around the player.
Randomized placement samples a seeded sector around the requested angle and a distance within 20%
of the request. Both use the current player position and facing on each attempt.

The Lab starts with its authored fixtures. Spawner actions switch the Lab to the managed
encounter. F3 restores the authored fixtures using the existing arena reset. Restart Encounter
clears and restarts only the managed enemies. The panel saves staging settings in
`user://enemy_spawner.json` and requires a Spawn or Restart command to start them.
The two Lab types are static training targets, with different authored health, defense and color.

## D-022 Milestone 2.5 sparring and wider Lab tuning (2026-12-09)

The Lab begins six meters south of the encounter plane. Crossing it releases the selected fixture
or managed spawner placement on a tick boundary. The first layout is one basic attacker.
The stationary fixture layouts remain available. A Lab reset re-arms the walk-in.

EnemyBrain selects the closest living player and gathers intent in phase 1. Its free-motion
request has lower priority than action motion. It asks ASC for one swing in phase 2 after
forced reactions. Windup, live frames and recovery are read from the execution snapshot;
hit reactions can replace the swing. The default attacker uses PROVISIONAL values: 1.6 m/s,
1.55 m range, 48 windup ticks, 6 live ticks, 52 recovery ticks, 62 cooldown ticks and 5 base HP.
No pathfinding or coordinated behavior is required for the Lab.

Behavior tuning stores per-behavior JSON. Movement and aggression edits apply on the next
simulation tick. Attack timing, reach and damage apply to the next activation so an active swing
keeps its snapshot. Live spawner edits apply to the pending roster and future placements.
Existing enemies stay where they are. Health retuning preserves their current HP fraction.

Numeric tuning uses one shared Lab control with slider, numeric entry, unit, tooltip and reset.
Combined visual gain can reach 10×. Safety bounds include 96/160 sparks per normal/finisher
burst, eight simultaneous bursts, 240 trail samples, and eight placement attempts per tick.

## D-023 Automatic waves and player-hit feedback (2026-12-09)

The default walk-in queues endless waves with three basic attackers and a cap of three.
Only clearing the entire group advances the wave. Automatic mode uses the existing seeded
placement checks and the Lab's configured distance, angle, health, seed and wave delay.
The authored one-enemy and mixed layouts remain available for individual testing.

The player now has the same ASC flinch and launch abilities already used by enemies.
CombatFeedback chooses the presentation profile by the defender's team after an effective
hit. The player uses a distinct authored default and live tuning bank. Player sparks, flash,
recoil, camera shake and sound use the existing effect code. A head-on hit toward the camera
reinforces the vertical dip. Hitstop remains a shared CombatRules setting. Profiles without
player-hit entries load the authored defaults for that bank.

## D-024 Milestone 3 rows and moves are constructed (2026-12-09)

The original PTYA rows for Slapshot, Slide Dash and the base crowd finisher are not available. The
rows follow the ported selector and the reference's qualitative notes (Vicinity Break-style kind-2
row for "foes around him", kind-1 rows for the aimed foe), with constructed ranges: Slapshot gap
0..70 u, Slide Dash 300..650 u, crowd finisher a foe within 300 u more than 45 degrees off the aim.
Table order puts the crowd finisher before the single finisher and the ability rows before the base
swings, so they win when they pass. Reference motion ids 162 / 164 come from the reference's logged
ability motion list (order not verified); 154 vs 155 for crowd vs single finisher is OPEN. Slide
Dash is a fixed authored 4.0 m dash (Master §7: no target-seeking movement with a guaranteed stop
distance). Everything is labeled PROVISIONAL in the data.

## D-025 Kind-2 candidates: KH2's every-target rule (2026-12-09)

The ported `combo.rs` measured kind-2 rows without a required ability against the locked target
alone while locked on. The reference documents this as its own user's preference (s206), not KH2
(KH2's kind-2 rows see every target near, Checked (data) in the reference notes). Master §8 says
port-only changes need validation, so the default is now KH2's rule, which matters for the new
crowd finisher. The reference's filter stays as `ComboComponent.PortLockFiltersBaseKind2Rows`
(Lab panel), off by default.

## D-029 Upper Slash input: wider window and an action-button buffer (2026-12-09)

Owner's controller playtest: Upper Slash needed mashing. Cause: the press was only tried on the
tick it was made and only inside the ground swing's 6-tick chain window; there was no buffer.
- The reference port takes Square moves "in a combo window" (its s177 rule); KH2's exact Square
  range is not in the reference notes. Without data, responsiveness wins: Upper Slash gets its own
  window, [12,30) of the running ground swing by default (Lab-tunable, CombatRules), wider than
  the chain window. PROVISIONAL.
- The action button gets its own one-slot buffer (20 actor ticks, tunable), like Attack's (D-017):
  an early press waits and starts on the window's first tick. Presses that cannot become valid in
  the running swing are dropped immediately with a reason.
- Order: action button before Attack; Upper Slash drops an Attack press buffered before it. The
  later Attack press after Upper Slash buffers normally (jump after the launched foe).
- Authority unchanged: ComboComponent passes the window to the ASC (`ContextualCancelWindow`), which
  lets the request in only while an attack is running and its local tick is inside the window.
- The contextual rules are unchanged: equipped, grounded, a ground swing running (not a finisher),
  count below the combo length. Upper Slash is never available outside a ground combo.

## D-028 Aerial combat rules (Milestone 4, 2026-12-09)

- **Domains.** Air rows live in their own table (Data/ComboRules/SoraBaseAir.tres) joined after the
  ground rows; the air flag keeps them apart, as in KH2. Air length = 3 + Air Combo Plus − Negative
  Combo; finishers as on the ground.
- **Whiffs.** In the air every swing advances the count (REF-OBS in the reference notes), so a
  whiffed air chain ends in the air finisher (T07). Combo Master changes nothing there.
- **Through the fall.** An air swing that ends in the air keeps its combo (`ComboState.AirCarry`)
  until landing, and after the last air finisher nothing new starts before the landing
  (`COMBO_COMPLETE ... until landing`). This is the reference port's inferred rule; without it each
  press after a swing restarted the count and the air combo never ended.
- **Pursuit.** Rows with jump/speed fields hop and chase as the reference reports (height clamped
  to the row window, speed gap / uptime clamped to the speed window), fixed at the start, decaying
  by air drag, collision-limited. Deviation: the rise brings the attacker's middle level with the
  target's middle instead of measuring from the feet, so a level airborne target does not lift Sora
  on every swing. Lab caps (aerial panel) bound both.
- **Gravity policies.** Movement stays with MovementController: attacks request a hop
  (`StartArcHeight`) or a no-gravity tick (`SuspendGravity`, the arc paused so it resumes), or the
  existing driven flight. The current policy is shown in the overlay and Input Monitor.
- **No endless flight.** Besides the count and landing rules, `ComboComponent` allows at most
  (air combo + finishers + 1) attacks per airtime by any route, including the isolation test.
- **Ground to air.** A constructed ground row after KH2's rows 0/33/48 (target 1.1 m+ up) starts the
  jump attack; launching from the ground restarts the count. Upper Slash (equippable, action
  button in a ground combo, while the count is below the length) launches the target.
- **Air flinch.** A defender hit while airborne hops 0.5 m and drifts by knockback × 0.048
  (reported), decaying; touching down ends it.

## D-027 Readability pass: poses on the presenter, isolation through the ASC (2026-12-09)

Requested before Milestone 4 so the owner can tell attacks apart with placeholder art.
- Body poses go on `ImpactModel.Rotation`, written only by `ActorPresenter`. CombatFeedback's hit
  recoil keeps `ImpactModel.Position`, so the two never fight. No skeleton or animation framework:
  one static table of poses per `SwordMotionKind`.
- The isolation test lives in `ComboComponent` (the code that already turns an Attack press into an
  ASC request). It skips the counters and the row walk only; the request still goes through
  `CanActivate` / `RequestAbility`, so tags, windows, the buffer and the resolver behave as in
  normal play. Equipment is skipped on purpose (testing Slapshot without equipping it is the point).
  It is off unless set from the Lab and is not saved.
- Selection reasons are attached to the execution (`AbilitySelectionInfo`) rather than kept in the
  readout, so later sources (air rows, magic, Reaction Commands) can explain themselves the same way.

## D-026 Combo ends after its last finisher (2026-12-09)

Finishers now carry a finisher-chain window (for Finishing Plus). To keep "no illegal post-finisher
buffer", `ComboComponent` refuses any attack after a finisher unless the finisher counter advanced
(the finisher connected and another is allowed): reason `COMBO_COMPLETE`, and the buffer drops the
press. Reference: "after the combo's last finisher nothing new starts until that animation ended".

## D-030 Defensive follow-ups and interception (2026-12-10)

Master sections 6 and 10 govern the conditional Square routes and the roll hold check. Guard recoil follows a guarded contact on the next phase 2, with damaging reactions first. Counterguard and Aerial Recovery validate their specific predecessor and window inside the ASC. Movement is committed at activation. Motion, shield and immunity never survive execution cleanup. Windows are half-open actor ticks. Newly appended enum IDs preserve serialized assets. The six defensive actions start equipped in the Lab; existing custom combo loadouts keep their own equipment. See [the decision table](Developer/11_Defensive_Abilities.md).
