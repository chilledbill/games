# Start here

Open `StratosKingdom/project.godot` with Godot 4.7.2 **.NET**. Open `StratosKingdom.sln` in your C# editor. The paths below start in the StratosKingdom folder. Use GitHub main for the current project.

## Your first edit

1. From the project folder, run `dotnet build`, then `godot --headless --path . --import`. On Windows, use the .NET console executable's full path if Godot is outside PATH.
2. Press F6 in the Godot editor with `Scenes/Lab/CombatLab.tscn` open, or F5 to run the main scene. In the running Lab, F3 changes the fixture. Choose a stationary target. Press H for the ability readout and 1 for hit volumes.
3. Try the [speed tutorial](05_Movement_and_Camera.md). Change one value, observe the predicted difference, and restore it. This exercises the same edit loop used for attack tuning.
4. Run the [regression suite](08_Writing_Tests.md) before committing. Record intentional departures from measured reference values in `Docs/KnownDifferences.md`.

## Where to look

| Question | Guide |
|---|---|
| Which component owns this decision? | [Architecture](01_Architecture.md) |
| Where does a button press become damage? | [Combat flow](02_Combat_Flow.md) |
| How do I make a move or select it in a combo? | [Adding abilities](03_Adding_Abilities.md) |
| How do I change guard timing or add a dodge? | [Defensive abilities and button priority](11_Defensive_Abilities.md) |
| How do I populate the arena or change an enemy swing? | [Adding enemies](04_Adding_Enemies.md) |
| How do speed, jumps and camera framing fit together? | [Movement and camera](05_Movement_and_Camera.md) |
| Where do hit sparks and tuning controls belong? | [Combat feedback](06_Combat_Feedback.md) |
| Why did my attack fail? | [Debugging](07_Debugging.md) |
| How do I reproduce a bug in code? | [Writing tests](08_Writing_Tests.md) |
| Which field changes damage, timing or reach? | [Common changes](09_Common_Changes.md) |
| What does a project term mean? | [Glossary](10_Glossary.md) |

Use `DEVELOPMENT_STATUS.md` for implemented scope and verification, `Docs/ControllerTesting.md` for hands-on fixtures and `Docs/DecisionLog.md` for reasons behind project rules. The three governing specs are indexed in `AGENTS.md`.
