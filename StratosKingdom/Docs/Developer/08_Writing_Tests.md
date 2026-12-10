# Write a regression test

Use a pure test for a numerical or selection rule. Use an integration test when the failure needs phase ordering, collision, buffering, actual Resources or lifetime cleanup. Both run inside Godot.

## Example: damage rounds a fractional point upward

1. Open `Tests/Unit/CombatTests.cs`. Its All() method explicitly yields named cases. Add this line inside All() and the method below inside CombatTests. The file already imports the required namespaces.

```csharp
yield return new UnitTestCase("DMG-practice", "One percent damage rounds up", LowPowerRoundsUp);
```

```csharp
private static void LowPowerRoundsUp(TestContext t)
{
    var attacker = new DamageCalculator.Attacker(Strength: 10, Magic: 0);
    var defender = new DamageCalculator.Defender(Defense: 0);
    int damage = DamageCalculator.Compute(attacker, defender, 1, DamageStat.Strength);
    t.Equal(1, damage, "10 × 1% = 0.1 HP, rounded up to 1");
}
```

2. Run `Tools/run_tests.ps1 -Filter DMG-practice` (or supply `-Godot` with your .NET Godot executable). Check for one named test and one check. Filters can match zero cases. With this practice case, temporarily expect 0 to see it fail, then restore 1 and rerun.
3. For a real bug, first get a failing test against the old behavior. Keep the expected result tied to the rule or observed input rather than a copy of the production expression. For a new test class, register its All() in `Tests/Unit/UnitTests.cs` or the integration sequence in `Tests/Framework/TestRunner.cs`.
4. For a timing bug follow `Tests/Integration/UpperSlashInputTests.cs` and `Tests/Framework/IntegrationHarness.cs`. Load the real Lab, drive a single input through the harness, and assert the ability ID and local tick immediately before and at the window. Use a separate fixture for the exclusive end.

## Run the full checks

From the StratosKingdom folder:

```powershell
.\Tools\run_tests.ps1 -Godot 'C:\Godot\godot_console.exe'
.\Tools\run_render_rate_check.ps1 -Godot 'C:\Godot\godot_console.exe'
```

Substitute the installed executable. On Linux use `Tools/run_tests.sh` and `Tools/run_render_rate_check.sh`. The suite runs unit and integration cases. The second command repeats a scripted movement/ground/air and defensive scenarios at five render rates. Compare each of the four digest components against the intended baseline as well as across rates. Record the command, count, failures and digest in `DEVELOPMENT_STATUS.md`.
