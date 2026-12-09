using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Godot;
using StratosKingdom.Characters;
using StratosKingdom.Core;
using StratosKingdom.Debug;
using StratosKingdom.Enemies;
using StratosKingdom.InputSystem;
using StratosKingdom.Tests.Framework;

namespace StratosKingdom.Tests.Integration;

public static class EnemySpawnerTests
{
    public static IEnumerable<IntegrationTestCase> All()
    {
        yield return new("SPN-01", "Lab starts a mixed encounter and can restore the original fixtures", MixedLabEncounter);
        yield return new("SPN-02", "Manual placement rejects the player, another enemy and a blocked wall position", Placement);
        yield return new("SPN-03", "Respawn uses ticks, invalidates lock-on and preserves the player", Respawn);
        yield return new("SPN-04", "Fixed roster obeys the capacity and stays defeated", FixedEncounter);
        yield return new("SPN-05", "Seeded restart and three endless waves leave no old actors", EndlessWaves);
        yield return new("SPN-06", "A lethal sword hit retires an enemy without ending the player's current attack", LethalAttack);
        yield return new("SPN-07", "Removing the spawner retires its enemies while the world keeps running", SpawnerLeavesTree);
        yield return new("SPN-08", "Live tuning preserves enemies and retimes a pending replacement", LiveTuning);
    }

    private static CombatActor[] Enemies(EnemySpawner spawner) => spawner.GetChildren().OfType<CombatActor>().ToArray();

    private static void BeginLabEncounter(LabInstance lab)
    {
        lab.Lab._UnhandledInput(new InputEventKey { Pressed = true, PhysicalKeycode = Key.Key8 });
        var panel = lab.Lab.DebugUi!.GetChildren().OfType<EnemySpawnerPanel>().Single();
        Button spawn = panel.FindChildren("*", nameof(Button), true, false).OfType<Button>()
            .Single(button => button.Text == "Spawn Enemies");
        spawn.EmitSignal(BaseButton.SignalName.Pressed);
    }

    private static async Task MixedLabEncounter(IntegrationHarness h, TestContext t)
    {
        LabInstance lab = h.LoadLab();
        ActorId[] fixtures = lab.Lab.Dummies.Select(dummy => dummy.Id).ToArray();
        EnemySpawner spawner = lab.Lab.Spawner!;
        BeginLabEncounter(lab);
        await h.RunTicks(lab.World, 5);
        CombatActor[] enemies = Enemies(spawner);
        t.Equal(3, enemies.Length, "three default encounter enemies");
        t.True(enemies.Select(enemy => enemy.Abilities!.Attributes.MaxHp).Distinct().Order().SequenceEqual(new[] { 100, 160 }),
            "mixed roster uses both authored health profiles");
        t.Equal(4, lab.World.Actors.Count, "only the player and encounter actors are registered");
        t.True(fixtures.All(id => lab.World.FindActor(id) == null), "old fixtures unregistered");
        ActorId[] encounterIds = enemies.Select(enemy => enemy.Id).ToArray();
        lab.Lab.ApplyLayout(CombatLab.Fixture120LayoutIndex);
        await h.RunFrames(4);
        t.Equal(3, lab.Lab.Dummies.Count, "F3 restores fixture actors");
        t.Near(-1.2, lab.Dummy(0).GlobalPosition.Z, 0.03, "restored the selected fixture layout");
        t.True(encounterIds.All(id => lab.World.FindActor(id) == null), "encounter actors released during fixture restore");
        t.True(lab.Lab.Dummies.All(dummy => dummy.Id.Value > encounterIds.Max(id => id.Value)), "fixture restore assigns fresh IDs");
        await h.Unload(lab);
    }

    private static async Task Placement(IntegrationHarness h, TestContext t)
    {
        LabInstance lab = h.LoadLab();
        EnemySpawner spawner = lab.Lab.Spawner!;
        var manual = new EnemySpawnSettings { Mode = EncounterMode.Manual, Count = 1, Capacity = 2, Health = 47 };
        foreach (EnemySpawnSettings blocked in new[]
        {
            manual with { Distance = 0.25f },
            manual with { Distance = 3.0f },
            manual with { Distance = 8.0f, AngleDegrees = 180.0f },
            manual with { Distance = 10.0f, AngleDegrees = 180.0f },
        })
        {
            spawner.RequestRestart(blocked);
            await h.RunTicks(lab.World, 4);
            t.Equal(0, spawner.LiveCount, $"blocked at {blocked.Distance}m and {blocked.AngleDegrees} degrees");
            t.Equal(1, spawner.PendingCount, "blocked spawn remains queued for retry");
        }

        var clear = manual with { Distance = 4.0f, AngleDegrees = 45.0f };
        spawner.RequestRestart(clear);
        await h.RunTicks(lab.World, 4);
        CombatActor first = Enemies(spawner).Single();
        t.Equal(47, first.Abilities!.Attributes.MaxHp, "per-spawn health override");
        t.Near(4.0, AngleMath.PlanarDistance(first.GlobalPosition, lab.Player.GlobalPosition), 0.03, "fixed distance");
        Vector2 expected = AngleMath.DirectionFromYaw(Mathf.Pi / 4.0f);
        t.True(expected.Dot(AngleMath.ToPlanar(first.GlobalPosition - lab.Player.GlobalPosition).Normalized()) > 0.999f,
            "fixed angle relative to player facing");
        spawner.RequestSpawn(clear);
        await h.RunTicks(lab.World, 4);
        t.Equal(2, spawner.LiveCount, "manual spawn adds a batch without replacing the existing enemy");
        t.True(lab.World.FindActor(first.Id) == first, "first manual spawn stays registered");
        await h.Unload(lab);
    }

    private static async Task Respawn(IntegrationHarness h, TestContext t)
    {
        LabInstance lab = h.LoadLab();
        EnemySpawner spawner = lab.Lab.Spawner!;
        BeginLabEncounter(lab);
        var settings = new EnemySpawnSettings { Count = 1, Capacity = 1, DelayTicks = 6, Health = 55 };
        spawner.RequestRestart(settings);
        h.SetScript(lab, tick => new ScriptedPad { Stick = tick < 9 ? new Vector2(0.0f, -1.0f) : Vector2.Zero });
        await h.RunTicks(lab.World, 15);
        CombatActor enemy = Enemies(spawner).Single();
        ActorId original = enemy.Id;
        lab.Player.Abilities!.Attributes.SetHp(53);
        lab.Player.Abilities.Attributes.SetMp(39);
        lab.Lab.Feedback!.Settings.MasterIntensity = 2.5f;
        h.SetScript(lab, tick => new ScriptedPad { LockOn = tick == 0 });
        await h.RunTicks(lab.World, 2);
        t.Equal(original, lab.Player.Targeting!.HardLock, "player acquired the original enemy");
        Vector3 playerPosition = lab.Player.GlobalPosition;
        t.True(playerPosition.Z < -0.25f, "player moved away from arena spawn");
        int resets = 0;
        lab.World.ResetCompleted += () => resets++;
        enemy.Defeat(lab.World.WorldTick, "test defeat");
        await h.RunTicks(lab.World, 1);
        t.True(lab.World.FindActor(original) == null && !lab.Player.Targeting.HardLock.IsValid, "retirement invalidates lock in the same tick");
        t.True(lab.Player.Targeting.FindCandidate(original) == null, "target candidate removed immediately");
        t.True(lab.World.Resolver.LastContacts.All(hit => hit.Attacker.Id != original && hit.Defender.Id != original),
            "resolver holds no live contact for the retired actor");
        await h.RunTicks(lab.World, settings.DelayTicks - 1);
        t.Equal(0, spawner.LiveCount, "no replacement before the due tick");
        lab.World.SetPaused(true);
        await h.RunFrames(10);
        t.Equal(0, spawner.LiveCount, "physics frames while paused do not count towards respawn");
        lab.World.SetPaused(false);
        await h.RunTicks(lab.World, 1);
        CombatActor replacement = Enemies(spawner).Single();
        t.True(replacement.Id.Value > original.Value, "replacement receives a fresh ID");
        t.False(GodotObject.IsInstanceValid(enemy), "retired enemy node was freed");
        t.Equal(55, replacement.Abilities!.Attributes.Hp, "replacement starts at configured health");
        t.Near(0.0, lab.Player.GlobalPosition.DistanceTo(playerPosition), 0.03, "player position preserved");
        t.Equal(53, lab.Player.Abilities.Attributes.Hp, "player HP preserved");
        t.Equal(39, lab.Player.Abilities.Attributes.Mp, "player MP preserved");
        t.Near(2.5, lab.Lab.Feedback.Settings.MasterIntensity, 0.001, "debug tuning preserved");
        t.Equal(0, resets, "respawn did not reset the arena or its camera");
        await h.Unload(lab);
    }

    private static async Task FixedEncounter(IntegrationHarness h, TestContext t)
    {
        LabInstance lab = h.LoadLab();
        EnemySpawner spawner = lab.Lab.Spawner!;
        BeginLabEncounter(lab);
        spawner.RequestRestart(new EnemySpawnSettings { Mode = EncounterMode.Fixed, Count = 3, Capacity = 2, DelayTicks = 2 });
        await h.RunTicks(lab.World, 5);
        t.Equal(2, spawner.LiveCount, "initial roster capped");
        t.Equal(1, spawner.PendingCount, "last authored enemy waits for a slot");
        CombatActor first = Enemies(spawner).First();
        first.Defeat(lab.World.WorldTick, "test defeat");
        await h.RunTicks(lab.World, 4);
        t.Equal(2, spawner.LiveCount, "last authored enemy enters when a slot opens");
        t.Equal(0, spawner.PendingCount, "all authored enemies entered");
        DefeatWave(lab, spawner);
        await h.RunTicks(lab.World, 20);
        t.Equal(0, spawner.LiveCount, "no replacements after fixed roster is defeated");
        t.Equal(1, lab.World.Actors.Count, "only the player remains registered");
        t.Equal("Encounter complete", spawner.Status, "completion visible");
        await h.Unload(lab);
    }

    private static async Task EndlessWaves(IntegrationHarness h, TestContext t)
    {
        LabInstance lab = h.LoadLab();
        EnemySpawner spawner = lab.Lab.Spawner!;
        var settings = new EnemySpawnSettings
        {
            Mode = EncounterMode.EndlessWaves, Count = 3, Capacity = 3, DelayTicks = 4,
            Randomized = true, Seed = 892, Distance = 5.0f,
        };
        BeginLabEncounter(lab);
        spawner.RequestRestart(settings);
        await h.RunTicks(lab.World, 6);
        Vector2[] firstPositions = Enemies(spawner).Select(enemy => AngleMath.ToPlanar(enemy.GlobalPosition)).ToArray();
        t.Equal(3, firstPositions.Length, "randomized batch filled");
        t.True(firstPositions.SelectMany((position, index) => firstPositions.Skip(index + 1)
            .Select(other => position.DistanceTo(other))).All(separation => separation >= 0.84f),
            "positions in the same batch do not overlap");
        spawner.RequestRestart(settings);
        await h.RunTicks(lab.World, 6);
        t.True(firstPositions.SequenceEqual(Enemies(spawner).Select(enemy => AngleMath.ToPlanar(enemy.GlobalPosition))),
            "restart at the same anchor reproduces seeded planar placements");

        var retiredIds = new List<ActorId>();
        for (int wave = 2; wave <= 4; wave++)
        {
            retiredIds.AddRange(Enemies(spawner).Select(enemy => enemy.Id));
            DefeatWave(lab, spawner);
            await h.RunTicks(lab.World, settings.DelayTicks + 1);
            t.Equal(wave, spawner.WaveNumber, "wave advances after its tick delay");
            t.Equal(3, spawner.LiveCount, "wave filled without exceeding capacity");
            t.Equal(4, lab.World.Actors.Count, "no leaked registrations between waves");
            t.True(retiredIds.All(id => lab.World.FindActor(id) == null), "historical IDs cannot target a new wave");
        }

        spawner.RequestClear();
        await h.RunTicks(lab.World, settings.DelayTicks + 4);
        t.Equal(0, spawner.LiveCount, "clear stops endless scheduling");
        t.Equal(1, lab.World.Actors.Count, "clear leaves the player registered");
        await h.Unload(lab);
    }

    private static async Task LethalAttack(IntegrationHarness h, TestContext t)
    {
        LabInstance lab = h.LoadLab();
        EnemySpawner spawner = lab.Lab.Spawner!;
        BeginLabEncounter(lab);
        spawner.RequestRestart(new EnemySpawnSettings { Count = 1, Capacity = 1, Health = 1, Distance = 1.2f, DelayTicks = 20 });
        await h.RunTicks(lab.World, 5);
        ActorId original = Enemies(spawner).Single().Id;
        h.SetScript(lab, tick => new ScriptedPad { Attack = tick == 0 });
        await h.RunTicks(lab.World, 13);
        t.True(lab.World.Resolver.RecentResults.Any(hit => hit.Defender == original && hit.DefenderHpAfter == 0
            && hit.Outcome == Combat.HitOutcome.Effective), "sword strike caused the defeat");
        t.True(lab.World.FindActor(original) == null, "enemy removed after combat phase 7");
        t.True(lab.Player.Abilities!.ActiveExecution?.Melee != null, "player still in the original attack");
        t.Equal(1, spawner.PendingCount, "lethal hit schedules a single replacement");
        await h.RunTicks(lab.World, 21);
        t.True(Enemies(spawner).Single().Id.Value > original.Value, "replacement arrives with a new ID");
        await h.Unload(lab);
    }

    private static void DefeatWave(LabInstance lab, EnemySpawner spawner)
    {
        foreach (CombatActor actor in Enemies(spawner))
        {
            actor.Defeat(lab.World.WorldTick, "test defeat");
        }
    }

    private static async Task SpawnerLeavesTree(IntegrationHarness h, TestContext t)
    {
        LabInstance lab = h.LoadLab();
        EnemySpawner spawner = lab.Lab.Spawner!;
        BeginLabEncounter(lab);
        await h.RunTicks(lab.World, 5);
        ActorId[] ids = Enemies(spawner).Select(actor => actor.Id).ToArray();
        t.Equal(3, ids.Length, "spawned roster before exit");
        spawner.QueueFree();
        await h.RunTicks(lab.World, 3);
        t.True(ids.All(id => lab.World.FindActor(id) == null), "world unregisters scene-owned enemies on exit");
        t.Equal(1, lab.World.Actors.Count, "player remains registered after exit");
        await h.Unload(lab);
    }

    private static async Task LiveTuning(IntegrationHarness h, TestContext t)
    {
        LabInstance lab = h.LoadLab();
        EnemySpawner spawner = lab.Lab.Spawner!;
        BeginLabEncounter(lab);
        var settings = new EnemySpawnSettings { Count = 1, Capacity = 1, Health = 100, DelayTicks = 90 };
        spawner.RequestRestart(settings);
        await h.RunTicks(lab.World, 5);
        CombatActor foe = Enemies(spawner).Single();
        foe.Abilities!.Attributes.SetHp(35);
        ActorId id = foe.Id;
        spawner.RequestTuning(settings with { Health = 200 });
        await h.RunTicks(lab.World, 2);
        t.Equal(id, Enemies(spawner).Single().Id, "live health edit preserves actor identity");
        t.Equal(70, foe.Abilities.Attributes.Hp, "live health edit preserves damage fraction");
        foe.Defeat(lab.World.WorldTick, "test defeated the live-tuned enemy");
        await h.RunTicks(lab.World, 2);
        spawner.RequestTuning(settings with { Health = 250, DelayTicks = 1 });
        await h.RunTicks(lab.World, 2);
        t.Equal(250, Enemies(spawner).Single().Abilities!.Attributes.Hp, "lowered delay releases pending respawn using new health");
        await h.Unload(lab);
    }
}
