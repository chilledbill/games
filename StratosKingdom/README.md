# StratosKingdom

For your first code or tuning change, start with the [developer handbook](Docs/Developer/00_Start_Here.md).

A third-person 3D action-combat prototype that recreates the **gameplay behavior** of
*Kingdom Hearts II Final Mix*, base-form Sora, in Godot 4 .NET with C#. The goal is mechanical
fidelity, not visual fidelity: a capsule and a floating sword stand in for Sora and the
Keyblade, and no original game files are needed or included.

**0.5.0 is ready for the defensive combat playtest.** Press V for practice fixtures and tuning. See [controller checklist N](Docs/ControllerTesting.md) and [development status](DEVELOPMENT_STATUS.md).

## Where it lives

GitHub is the source of truth: [`chilledbill/games`](https://github.com/chilledbill/games),
folder `StratosKingdom/`, branch `main`. The owner's local working copy is
`D:\claudegames\0StratosKingdom`.

## Pinned toolchain

| Item | Version |
|---|---|
| Godot | **4.7.2-stable, .NET edition** (`Godot_v4.7.2-stable_mono_*`) |
| .NET SDK | **8.0.x** (built and tested with 8.0.134; target framework `net8.0`) |
| Renderer | Compatibility (OpenGL 3.3 / GLES3) |
| Physics | Jolt Physics (Godot built-in), 60 ticks per second, physics interpolation on |
| NuGet packages | None beyond the Godot SDK packages; no test framework packages |
| Reference | PM2CRAZY/KH2-Combat-in-KH1 @ `4adb946b642f6b9bd84f83d12ec16944e0638b8b` (see [Docs/reference_sources.md](Docs/reference_sources.md)) |

## Setup

1. Install the **.NET 8 SDK** (https://dotnet.microsoft.com/download/dotnet/8.0).
2. Download **Godot 4.7.2 .NET** for your OS from the release page
   https://github.com/godotengine/godot/releases/tag/4.7.2-stable (files named `..._mono_...`,
   e.g. `Godot_v4.7.2-stable_mono_win64.zip`; the standard build cannot run C#).
3. Open Godot, *Import* this folder (select `project.godot`), and open it.
4. Press **Build** (hammer icon, top right) once, then **Run Project** (F5). The project starts
   in the Combat Lab.

Command-line alternative: `dotnet build` in this folder, then `godot --path .`.

## Controls

The bottom of the Combat Lab shows the build version and a shortcut guide for gameplay,
Lab tools, and tuning panels. F1 cycles the diagnostics in the upper-left.

Controller first (the first connected pad is player 1). Buttons follow the English KH2FM layout.

| Action | Xbox | PlayStation | Keyboard |
|---|---|---|---|
| Move (light tilt walks, firm tilt runs) | Left stick | Left stick | WASD (hold Shift to walk) |
| Turn camera / zoom (up = in) | Right stick | Right stick | Arrow keys |
| Jump (hold for full height) | B | Circle | Space |
| Lock-on toggle | RB | R1 | Tab |
| Switch locked target | RT + right stick left/right | R2 + right stick | Z / C |
| Camera reset (behind) | R3 | R3 | F |
| Attack (ground combo: two slashes and a finisher) | A | Cross | J or left mouse |
| Contextual defense / Upper Slash | X | Square | K |
| Reaction Command *(later milestone)* | Y | Triangle | L |

Combat Lab tools:

| Tool | Keyboard | Controller |
|---|---|---|
| Overlay: compact → full → hidden | F1 | — |
| Targeting range drawing | F2 | — |
| Next Lab layout | F3 | - |
| Reload tuning data from disk | F4 | — |
| Reset arena | F5 | View / Back (Share) |
| Pause / resume | F6 | Menu / Start (Options) |
| Advance one tick (pauses first) | F7 | D-pad right |
| Diagnostic export (JSON) | F8 | — |
| Slow motion 1 → ½ → ¼ → 1/10 | F9 | D-pad up |
| Frame-rate mode (vsync, uncapped, 30–240 cap) | F10 | — |
| Camera auto swing-behind on/off | F11 | — |
| Input Monitor: device, raw/filtered sticks, dead zones, triggers, button edges, history | F12 | — |
| "Defeat" the current target (tests invalidation) | Delete | D-pad down |
| Hit and hurt volume drawing | 1 | — |
| Combo Master on/off (whiffs advance the combo) | 2 | — |
| Hitstop on/off (off by default) | 3 | — |
| Targets cannot die on/off | 4 | — |
| Restore HP/MP | 5 | — |
| Combo abilities panel (Slapshot, Slide Dash, Combo Plus, Negative Combo, Finishing Plus, Combo Master), Milestone 3 fixtures and the ability isolation test | 0 | — |
| Ability readout: current ability, phase, combo step, finishers, reason, recent hits / misses / interruptions (on by default) | H | — |
| Defense fixtures, equipment and tuning | V | - |
| Aerial combat panel: Milestone 4 fixtures and aerial values (pursuit caps, hang, air flinch, launch height) | G | — |
| Action button: Upper Slash during a ground combo (when equipped) | K | X / Square |
| Toggle combat feedback for an A/B comparison | 6 | - |
| Open the scrollable feedback panel (presets, effects, audio, hitstop and profiles) | 7 | - |
| Open enemy spawner and encounter settings | 8 | - |
| Open enemy behavior tuning and pick an AI test layout | 9 | - |

The Lab starts six meters back. Walk forward with **W / left stick** to start automatic waves
of three basic attackers. The next group waits until all three are defeated, then uses the
spawner's wave delay. Use **9** for the isolated pursuer, circling enemy, attacker, and
three-enemy layouts. Attackers show an orange windup cue and leave a recovery window.
Hit it during the windup or recovery to interrupt it.

For a hit comparison, select the **120 u combo fixture** with F3, walk forward to spawn the
targets, and reset with F5 between runs.
Press **7** and try **Subtle**, **Strong** (the project default), or **Exaggerated**. Scroll to
adjust individual effects or set normal and finisher hitstop separately in whole ticks at 60 Hz.
Hitstop starts off unless enabled in your saved profile.
Each slider also supports direct entry with units, a tooltip, and an individual reset.
Choose **Hits on Player** in that panel to tune incoming sparks, flash, mesh recoil, shake, and
impact sound independently of hits on enemies. Saving and exporting includes both sets.

**Save Settings** makes the current values your startup settings. **Load Settings** reloads the
last save. **Restore Defaults** changes the working values, which you can save to keep.
Use **Export JSON…** to share the profile or **Import JSON…** to apply someone else's.
Imported profiles become startup settings when you also press **Save Settings**.
See the [controller test plan](Docs/ControllerTesting.md).

Press **8** and choose **Spawn Enemies** to replace the standard fixtures with a managed
encounter. If you're still at the start, walk forward to release the queued placements.
Auto respawn is selected by default. The panel also supports manual batches, a
fixed roster, and endless waves. **Restart Encounter** replaces the enemies while preserving
the player and camera state. **Save Settings** keeps the setup for the next launch.
Press **F3** to return to a standard fixture layout.

## Tests

All tests run inside Godot headless; there is no external test framework.

```bash
# Linux / macOS (GODOT defaults to "godot" on PATH)
GODOT=/path/to/Godot_v4.7.2-stable_mono_linux.x86_64 Tools/run_tests.sh
GODOT=... Tools/run_tests.sh --filter=T02      # only matching tests
GODOT=... Tools/run_render_rate_check.sh       # T24: same trace at 30/60/120/144/240 fps
```

```powershell
# Windows
.\Tools\run_tests.ps1 -Godot "C:\Godot\Godot_v4.7.2-stable_mono_win64.exe"
.\Tools\run_render_rate_check.ps1 -Godot "C:\Godot\Godot_v4.7.2-stable_mono_win64.exe"
```

Direct command: `godot --headless --path . --fixed-fps 60 res://Tests/TestRunner.tscn`
(exit code 0 = all passed). Latest results are recorded in DEVELOPMENT_STATUS.md.

## How it is built

- **One simulation.** `CombatWorld` runs a fixed 60 Hz tick in a fixed phase order (begin → intent →
  arbitration → timelines → movement → contacts → resolve → end). Rendering runs at any rate and is
  interpolated. Slow motion, pause and single-step never change tick counts.
- **One action authority.** Each actor's `AbilitySystemComponent` (GAS-Lite) alone starts, cancels and
  ends actions. Jump takeoff, landing, attacks and hit reactions are abilities with authored
  timelines in `Data/Abilities`.
- **Combo choice is data plus a ported rule.** `ComboComponent` builds the situation and asks the
  KH2 selector (`ComboResolver`, ported from the reference `combo.rs`) which row to use; the ASC
  still decides whether the attack may start.
- **Hits are resolved in one place.** `CombatResolver` gathers contacts after movement (explicit hit
  and hurt volumes, swept) and resolves them in a stable order: hit ledger, damage, reactions,
  hitstop.
- **One motion writer.** `MovementController` alone moves the `CharacterBody3D`. Abilities submit
  scoped per-tick motion requests. The KH2 math lives in `LocomotionModel` and `JumpArc`.
- **Camera and targeting are separate.** `TargetingController` (soft target vs. hard lock) and
  `CameraRig` (KH2 field/lock-on camera) never move the character or start actions.
- **Data with evidence labels.** Every reference number is stored in its original KH2 units with a
  label (REF-DATA, REF-EXE, REF-OBS, PROVISIONAL, OPEN, PORT-ONLY).

Details: [AGENTS.md](AGENTS.md) (rules and layout) and [Docs/DecisionLog.md](Docs/DecisionLog.md).

## Tuning

Edit the `.tres` files in `Data/` in the Godot inspector:

- `Data/Movement/SoraBaseMovement.tres`: speeds, turn rate, jump, gravity, air steering.
- `Data/Camera/Kh2FieldCamera.tres`: distances, height curve, stick speeds, lock-on framing.
- `Data/Targeting/DefaultTargeting.tres`: soft range, facing cone, lock and release ranges.
- `Data/Abilities/jump.tres`, `land.tres`: timelines and windows.
- `Data/Abilities/ground_slash_a.tres`, `ground_slash_b.tres`, `ground_finisher.tres`: attack length,
  chain window, root motion keys, hit volume path/radius/window, power, knockback, hitstop.
- `Data/Abilities/hit_flinch.tres`, `hit_launch.tres`: how long targets stay in hitstun or down.
- `Data/ComboRules/SoraBaseGround.tres`: the combo rows (ranges, order, substitutes).
- `Data/Abilities/slapshot.tres`, `slide_dash.tres`, `ground_finisher_crowd.tres`: Milestone 3 moves.
- `Data/Loadouts/SoraLabLoadout.tres`: what is equipped at start (the Lab panel changes a copy).
- `Data/Combat/CombatRules.tres`: hitstop on/off, attack buffer length.

While the game runs from the editor, save the resource and press **F4** in the game: new values
apply from the next tick (movement, camera, targeting) or the next activation (abilities).
C# changes need a rebuild.

## Documents

| Document | Purpose |
|---|---|
| [DEVELOPMENT_STATUS.md](DEVELOPMENT_STATUS.md) | Milestone, features, bugs, test results, provisional values, next task |
| [CHANGELOG.md](CHANGELOG.md) | Dated revisions |
| [AGENTS.md](AGENTS.md) | Rules for future (AI or human) coding sessions |
| [Docs/Specs/](Docs/Specs) | The three governing specifications and the development brief |
| [Docs/reference_sources.md](Docs/reference_sources.md) | Pinned reference commit, what was used, port-only notes |
| [Docs/KnownDifferences.md](Docs/KnownDifferences.md) | Known or suspected differences from KH2FM |
| [Docs/DecisionLog.md](Docs/DecisionLog.md) | Spec conflicts found and how they were resolved |
| [Docs/MeasurementLog.md](Docs/MeasurementLog.md) | Template for footage-based calibration |
| [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) | Licenses of adapted code |

*Kingdom Hearts is a trademark of Disney and Square Enix. This is an unofficial fan prototype
with no affiliation and no game assets.*
