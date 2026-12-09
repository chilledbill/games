# Reference sources

## Primary: PM2CRAZY/KH2-Combat-in-KH1

| Field | Value |
|---|---|
| Repository | https://github.com/PM2CRAZY/KH2-Combat-in-KH1 |
| Pinned commit | `4adb946b642f6b9bd84f83d12ec16944e0638b8b` |
| Commit date | 2026-10-24 ("s339: KH2-style Cure heals by KH2's rule…") |
| Inspected | 2026-12-08 |
| License | Code: MIT OR Apache-2.0 (adapted parts used under MIT; see THIRD_PARTY_NOTICES.md). OpenKH-derived format crates: Apache-2.0 with NOTICE (not used). |

### Read for Milestone 1

| File | Used for |
|---|---|
| `docs/movement-model.md` | Physics tick (30 Hz velocity), ground movement, jump curve, variable height, air control, landing hold, combo selection notes for M2 |
| `docs/camera-model.md` | Field/lock-on camera parameters, swing-behind, smoothing, walls, lock-on rules |
| `docs/combat-model.md` | Skimmed for M2 context (hit records, damage) |
| `crates/character-core/src/params.rs` | Parameter names and defaults (host defaults vs. data) |
| `crates/character-core/src/controller.rs` | `Arc`, `release_hop`, `check_jump_release`, `try_jump`, `land`, `step`, `control`, `run_action` (jump/land), `physics`, `update_lock`, `switch_lock`, `nearest_target` |
| `crates/character-core/src/clip.rs` | Window/event model (half-open windows, root deltas) |
| `crates/character-core/tests/sim.rs` | Movement test fixtures; the jump/landing tests were run locally (12/12 passed) to confirm frame-level behavior |
| `crates/kh2-camera/src/lib.rs` | Camera model, ported almost line for line; its unit tests ported to `Tests/Unit/CameraModelTests.cs` |
| `crates/character-core/src/combo.rs` | Ported for Milestone 2 (`ComboResolver`); its two unit tests ported to `CombatTests` CMB-01 |
| `docs/combat-model.md` (Milestone 2) | Hit record / ledger, overlap tests and 1.5 × radius sweep, hit-back push, launch flight, damage steps 1–4, reported first-swing and finisher knockback values |
| `docs/movement-model.md` "Combo selection" (Milestone 2) | Counter update, row conditions, walk order, fallback, reported sequences (T04/T05/T06), zero lunge speed for ground rows |

### What the reference itself labels as host/port-specific (not copied as KH2 behavior)

| Item | Reference label | Our handling |
|---|---|---|
| Jump release during the 4 takeoff frames counts | "Our one deviation" | Toggle `CountJumpReleaseDuringTakeoff`, **default off** (exe reading). OPEN. |
| Right-stick 15% dead zone across (KH1 port) | Ours (KH1 port) | Not copied; KH2 half-tilt rule per axis used. |
| Camera look-up limit, scene blends, KH1 config options | Ours / KH1 port | Not copied. |
| Kind-2 rows restricted to the locked target | Ours (port) | Not applicable until M2; will not be copied without evidence. |
| Combo direction lock (stage 197), air combo persistence through falls | Port / user request | Not applicable until M2/M4; flagged. |
| `AttackParams::default()` ranges 300/1200/1500 | Host defaults | Lock 1200/1500 are also reported as `sstm` values in camera-model.md (REF-EXE); kept but labeled PROVISIONAL per Master v2.1 §13. Soft range uses the spec's 3 m PROVISIONAL. |
| `MoveParams::default()` turn 0.25 rad, jump 150 | Placeholder defaults | Not used. Sora values: turn 15°/tick (Master table), jump 185 (prty). |

### Reproduced reference numbers (our model vs. reference reports)

| Quantity | Reference report | StratosKingdom (measured by tests) |
|---|---|---|
| Takeoff frame | 4 (checked on install) | 4 |
| Apex | 185 units at frame 33 | 185.0 u at frame 33 (pure model); 1.851 m at tick 33 (real physics) |
| Landing | frame 65 | contact after frame 64 (landing action from frame 65) |
| Tapped jump | about 115 | 115.1 u (release after takeoff) |
| Camera eye height at 420 | 251.2 | 251.2 u |
| Swing-behind | ~1°/frame | 9.0° in 10 ticks |

## Secondary: kirikirin.com KH2 Combat Kit write-up

https://kirikirin.com/en/blog/game-kh2-combat-kit (read 2026-12-08). Describes the same project
as a dependency-free Rust library and reports validation against recordings: 128 recorded ground and
air combos replayed with 0 differences; 36 of 45 recorded jumps within 2 units and 42 within 5;
28 of 30 air-attack lunges within 8%. It confirms run 8 units/tick and full jump 185 units, does not
discuss the camera, and lists Combo Plus, Negative Combo and Finishing Plus effects, guard/parry
timings and close-target lunge speed as not verified in-game. Treated as REF-OBS corroboration of the
movement numbers, not independent verification by this project.

## Not used

No game files, extracted tables, motion data or assets were downloaded or used. The reference's
claims are recorded as reported; this project has not verified them against the original game.
