# Enemies and their attacks

## Create a new enemy from the existing attacker

1. Duplicate `Data/Enemies/Attacker.tres` as a new EnemyBehaviorProfile in the editor. Keep Behavior set to Attacker. As a first experiment give it Speed = 1.0 m/s and WindupTicks = 72. A profile controls intent and the generated swing. The body and hurt volumes come from the scene.
2. Open `Scenes/Lab/CombatLab.tscn`. On EnemySpawner, append a unique EnemySpawnType to Catalog. Use a fresh Key, e.g. `slow_attacker`, a readable Label, the same PackedScene as the existing attacker, and the new BehaviorProfile. For different geometry, duplicate `Scenes/Enemies/TrainingDummy.tscn` and preserve its CombatActor component references.
3. Run the Lab, open 8, select the new type, and spawn one in manual mode. This menu reads Catalog. Check approach speed, facing, windup and recovery on the overlay. Defeat it and test an automatic replacement. `Scripts/Enemies/EnemySpawner.cs` owns placement and world-boundary registration and retirement.
4. For coverage, follow `Tests/Integration/EnemySpawnerTests.cs` for registration/retirement and `EnemyBehaviorTests.cs` in that directory for attack and interrupt behavior. The key-9 EnemyBehaviorPanel stores live values by EnemyBehavior. Two Attacker catalog entries share those overrides, even with different keys. Verify per-profile defaults directly with EnemyBrain.Initialize in a fixture without the panel. Use key 9 for shared timing experiments. Independent per-type sliders would require an explicit profile-key migration.

## Add an enemy attack

For a second enemy with a slower, harder single swing, the existing profile route is sufficient. Start with the new profile, set Damage = 8, WindupTicks = 72 and RecoveryTicks = 60. In `Scripts/Enemies/EnemyBrain.cs`, CreateSwing turns the windup into the first live tick, adds six live ticks and appends recovery. Damage feeds HitDefinition.Power as Damage × 10. Final HP loss also depends on attributes.

For a **different attack shape** on that enemy, follow the same grant/request path:

1. Add an explicit attack choice to `Scripts/Enemies/EnemyBehaviorProfile.cs` with the existing swing as its default. Keep the choice with the instance's profile when ApplyTuning regenerates its grant.
2. In EnemyBrain.CreateSwing, construct the new HitDefinition for that choice. For example, a thrust can hold X at zero and extend the tip forward along local negative Z during the six live ticks. Keep the same per-actor Swing grant ID for a profile that replaces its sole attack. The brain uses that ID to recognize windup, recovery and cooldown. Give the new move its own display name and sword pose.
3. EnemyBrain.RequestAction already requests the granted swing in phase 2. Keep HitDefinition responsible for the live volume, the ASC responsible for interruption, and CombatResolver responsible for the hit.
4. Spawn one original attacker and one variant. Check with 1 and H that their paths differ, the telegraph precedes damage, a sidestep can miss, and an interruption before the first live tick prevents damage. Keep a test for the original default. Selecting multiple different attacks on one actor would also require updating the brain's single-Swing recognition and its selection diagnostics.
