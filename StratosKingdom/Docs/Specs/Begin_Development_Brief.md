# StratosKingdom — Begin Development

## Project objective

Create a third-person 3D action combat prototype that faithfully recreates the gameplay behavior of **Kingdom Hearts II Final Mix, base-form Sora**.

The objective is mechanical fidelity, not visual fidelity. Do not introduce original combat mechanics or redesign KH2's combat until the recreation has been tested and approved.

## Mandatory reading

Before writing code, read the following documents in their entirety:

- `KH2FM_Godot4_CSharp_Master_Specification_v2.1.md`
- `Godot_GAS_Lite_Technical_Design_v0.2.docx`
- `Godot_Runtime_Architecture_v0.2.docx`

These documents are the project's implementation contract.

Use the following repository as the primary external technical reference:

https://github.com/PM2CRAZY/KH2-Combat-in-KH1

Additional reference:

https://kirikirin.com/en/blog/game-kh2-combat-kit

Review the repository's movement model, combat model, camera model, character controller, combo selection code and simulation tests.

Record the reference repository's commit hash. Distinguish original KH2 behavior from approximations and modifications introduced specifically for the KH1 port. Preserve applicable licensing notices.

Do not require original Kingdom Hearts game files, models, animations, textures or audio.

## Technical requirements

- Godot 4 .NET edition.
- C# exclusively for gameplay programming.
- Human-readable, component-based object-oriented code.
- GAS-Lite ability architecture as defined in the documentation.
- Fixed 60 Hz combat simulation.
- Independent rendering with interpolation and optional frame-rate limits.
- Kinematic character movement using `CharacterBody3D`.
- Controller-first input, with keyboard support for development.
- Compatibility renderer as the initial graphics target.
- Optimize for fast development iteration on an underpowered laptop.
- Single-player first, with architectural support for future local co-op and split-screen.

Record the selected Godot and .NET SDK versions.

## Code quality requirements

I intend to read, modify and maintain the code myself.

Therefore:

- Use descriptive class, method and variable names.
- Keep methods focused on individual responsibilities.
- Prefer straightforward C# over clever or overly abstract solutions.
- Use strongly typed data structures and explicit component references.
- Comment unusual gameplay rules and architectural decisions.
- Avoid unnecessary design patterns, deep inheritance and generic frameworks.
- Do not introduce external dependencies unless justified and approved.
- Keep gameplay logic separate from presentation.
- Do not create competing action state machines.

The AbilitySystemComponent must be the sole authority over ability activation, cancellation and action transitions.

The MovementController must be the sole authority over normal character movement and physical body integration.

## Initial project setup

Create the project folder structure described in the supplied documentation.

Set up:

- Godot project and C# solution.
- Input mappings.
- Collision layers.
- Basic actor components.
- GAS-Lite foundation.
- CombatWorld simulation coordinator.
- Combat Lab scene.
- Automated test infrastructure.
- README.md.
- AGENTS.md.
- CHANGELOG.md.
- Development status document.

If a project already exists, inspect its files before modifying anything. Preserve working code and existing project decisions.

## Milestone 1 — Movement, camera and targeting

Implement only the foundation necessary to support movement and targeting.

### Test environment

Create a small, flat 3D arena containing:

- A grid-marked floor for judging distances.
- A few walls for collision and camera tests.
- A capsule representing the player.
- A floating sword representing the player's weapon.
- Three stationary enemy dummies.
- Visible ground shadows and target indicators.

Use simple primitive geometry. Do not spend time generating finished assets.

### Player movement

Recreate base-form Sora's movement using the documented KH2 reference behavior.

Include:

- Camera-relative analog stick movement.
- Walking and running.
- Immediate ground acceleration and deceleration.
- Separate character rotation.
- Normal jumping.
- Variable jump height.
- KH2-style nonlinear jump trajectory.
- Air steering and drag.
- Falling and landing.
- World collision.

Retain the fixed 60 Hz simulation and documented movement update cadence where appropriate.

Do not substitute generic Godot platformer movement without examining the KH2 reference.

### Camera

Implement the documented KH2-style third-person camera.

Include:

- Automatic following.
- Manual horizontal rotation.
- Camera distance adjustment.
- Camera reset.
- Wall obstruction handling.
- Smooth visual interpolation.
- Automatic swing-behind behavior.

Use the documented camera parameters and formulas where available.

### Targeting

Implement:

- Automatic soft targeting.
- Manual lock-on.
- Target switching.
- Target invalidation.
- Visible target indicators.
- Lock-on camera behavior.

Keep automatic targeting and manual lock-on distinguishable in both code and debugging tools.

## Milestone 2 — Basic ground combat

Only proceed after Milestone 1 is working and its relevant tests pass.

Implement the minimum ground combat loop:

- Two normal ground attacks and one finisher.
- A single attack button.
- Contextual attack selection.
- Input buffering.
- Authored attack displacement curves.
- Attack timeline windows and events.
- Hitbox activation.
- Hit detection.
- Damage.
- Enemy hitstun.
- Knockback.
- Hitstop.
- Combo progression and reset.
- Appropriate handling of missed attacks.

Use the GAS-Lite architecture.

Represent sword attacks through procedural motion. Do not require a skeletal animation system.

Use the reference repository's documented combo-selection algorithm as the basis for the resolver. Start with the necessary subset of attack rows rather than implementing all 37 rows immediately.

Do not implement generic unlimited attack homing. Attack movement must respect authored displacement and environmental collision.

All unverified attack parameters must be marked as provisional and configurable.

## Combat Lab

The Combat Lab is a mandatory development tool, not a future feature.

Implement its features incrementally alongside the mechanics they test.

It must eventually support:

- Instant arena reset.
- Enemy spawning and positioning.
- HP and MP restoration.
- Current action and simulation tick display.
- Hitbox and hurtbox visualization.
- Targeting range visualization.
- Combo counter display.
- Attack selection explanations.
- Input rejection explanations.
- Live attack parameter tuning.
- Pause and single-frame stepping.
- Slow motion.
- Diagnostic log export.
- Save and load tuning presets.

Changes to attack parameters should affect future executions without requiring a game restart.

Do not build an elaborate editor before basic combat works.

## Future milestones — Do not implement yet

- Advanced contextual ground attacks.
- Ground-to-air launchers.
- Aerial pursuit and combos.
- Guard and Counterguard.
- Dodge Roll and Quick Run.
- Aerial Dodge and Glide.
- Damage recovery.
- Magic and MP recharge.
- Advanced enemy reactions.
- Revenge Value.
- Reaction Commands.
- Boss encounters.

These systems will be implemented and tested individually after the foundation is approved.

Drive Forms, summons, Limits, party members, story, exploration, equipment progression and actual multiplayer implementation are outside the initial scope.

## Testing requirements

Add regression tests alongside new mechanics.

Verify:

- Combat timing remains consistent at different rendering frame rates.
- Movement and attack displacement respect walls.
- Input is captured and processed correctly.
- Actor state remains independent between multiple characters.
- Ability executions clean up correctly when interrupted.
- Arena reset restores the expected initial state.
- Shared Resources do not contain mutable per-character runtime state.

Do not assume Godot physics is perfectly deterministic.

Never report a test as passing unless it was actually executed successfully.

## Documentation and development logs

Maintain the following throughout development:

### CHANGELOG.md

Record each meaningful revision, its date, implemented changes, bug fixes and known issues.

### DEVELOPMENT_STATUS.md

Record:

- Current milestone.
- Completed features.
- Unfinished features.
- Known bugs.
- Test results.
- Provisional gameplay parameters.
- Next development task.

### AGENTS.md

Record architectural rules, coding conventions, project structure, build commands, test commands and implementation restrictions for future AI coding sessions.

Update documentation when implementation decisions change. Do not silently diverge from the supplied technical specifications.

## Development workflow

1. Read the specifications and inspect the reference repository.
2. Establish the project structure and architecture.
3. Implement Milestone 1.
4. Build and run the project.
5. Execute relevant automated tests.
6. Fix discovered problems.
7. Update the development logs.
8. Provide instructions for testing with a controller.
9. Stop at the milestone boundary for my approval.

If exact reference values are unavailable, use clearly labeled provisional values rather than blocking development or claiming they are authentic KH2 parameters.

## Final instruction

Begin development with **Milestone 1: Movement, Camera and Targeting**.

Deliver a working, playable Godot project, not merely code snippets or another design proposal.

Do not attempt to implement the entire game in one pass. The priority is a reliable combat foundation that can be tested and extended without expensive rewrites.