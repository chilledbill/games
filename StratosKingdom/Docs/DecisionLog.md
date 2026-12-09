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

## D-012 30 Hz velocity cadence phase (2026-12-08)

Velocity is recomputed on even actor movement ticks counted from spawn/reset (reference counts from
character creation). Consequence: when touchdown happens on a velocity tick, the first landing tick
still carries one tick of held air velocity (≤ 8 u), exactly as the reference algorithm does. The
reference's own landing test happens to land on the other parity. Kept (faithful to the model);
the phase is an OPEN validation question per Spec §3.1.
