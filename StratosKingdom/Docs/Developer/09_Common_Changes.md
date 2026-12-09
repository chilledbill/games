# Common changes

## Change one attack's damage

1. Open `Data/Abilities/ground_slash_a.tres`. In Resource_hit change Power = 100 to 125. This is a percentage. For a change to every strength-based attack instead, inspect `Data/Attributes/LabPlayerAttributes.tres`.
2. With Strength 10, Defense 0 and default weaknesses, DamageCalculator.Compute rounds 12.5 up to 13. Reload the ability or restart the Lab, isolate Vertical Slash in 0, and land one hit on a fresh 100 HP dummy. Expect 87 HP. Keep other targets out of the path and check H for the actual attack.
3. Run DMG-01 for the formula and the connected combo fixtures for real resource effects. A data edit can intentionally change fixture HP while the pure formula still passes.

## Change attack timing and reach

1. In the same Resource_hit, shift [8,12) to [10,14) for two more ticks of startup and four live ticks. Leave DurationTicks = 30 and the chain window [19,25) for this trial. Step with F6/F7 and 1. The sphere should be absent on tick 9, live on 10 through 13 and absent on 14.
2. For reach alone, move the middle PathPoints sample from (0.1, 1.45, -1.05) to (0.1, 1.45, -1.25). It extends that portion of the path by 0.20 m forward. Radius widens the sphere on every side. RootMotionKeys moves the attacker itself. Change one of the three at a time.
3. Test an isolated swing on targets just inside and outside the old limit. Compare contact position and hit tick with the same starting feet and facing. Then test the contextual chain with isolation off. Row Far controls selection distance and does not grow the hit volume.

| Other task | Tutorial |
|---|---|
| Run speed or held-jump apex | [Movement and camera](05_Movement_and_Camera.md) |
| New attack grant, equipment or combo row | [Adding abilities](03_Adding_Abilities.md) |
| Enemy roster or enemy attack | [Adding enemies](04_Adding_Enemies.md) |
| Hit effect or Lab slider | [Combat feedback](06_Combat_Feedback.md) |
| Missing activation or regression coverage | [Debugging](07_Debugging.md) and [tests](08_Writing_Tests.md) |

Treat example numbers as temporary experiments. When adopting one as a game default, update its evidence note, expected fixture and measurement record.
