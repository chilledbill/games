using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Godot;
using StratosKingdom.Abilities;
using StratosKingdom.Characters;
using StratosKingdom.Core;
using StratosKingdom.Debug;
using StratosKingdom.Enemies;
using StratosKingdom.InputSystem;
using StratosKingdom.Tests.Framework;

namespace StratosKingdom.Tests.Integration;

public static class EnemyBehaviorTests
{
    public static IEnumerable<IntegrationTestCase> All()
    {
        yield return new("AI-01", "Walk-in delays the first enemy and re-arms on layout change", WalkIn);
        yield return new("AI-02", "Pursuer stops at range and circler strafes while maintaining distance", PassiveMovement);
        yield return new("AI-03", "Basic attacker telegraphs, hits through CombatResolver and recovers", BasicAttack);
        yield return new("AI-04", "Player hit interrupts the attacker before its hitbox becomes active", InterruptAttack);
        yield return new("AI-05", "Three-enemy layout and live aggression use the shared controller", ThreeEnemies);
    }

    private static async Task WalkIn(IntegrationHarness h, TestContext t)
    {
        LabInstance lab = h.LoadLab(walkIn: true);
        await h.RunTicks(lab.World, 16);
        t.Near(6.0, lab.Player.GlobalPosition.Z, 0.02, "player starts six meters behind the encounter");
        t.True(lab.Context.CameraRig!.Model!.Eye.Z < 7.75f, "start camera stays in front of the rear wall");
        t.Equal(1, lab.World.Actors.Count, "no enemies before the player advances");
        h.SetScript(lab, tick => new ScriptedPad { Stick = tick < 80 ? new Vector2(0, -1) : Vector2.Zero });
        await h.RunTicks(lab.World, 55);
        t.Equal(1, lab.World.Actors.Count, "walking part way does not trigger the encounter");
        await h.RunTicks(lab.World, 26);
        t.Equal(4, lab.World.Actors.Count, "crossing the walk-in plane automatically spawns three enemies");
        var spawner = lab.Lab.Spawner!;
        var wave = spawner.GetChildren().OfType<CombatActor>().ToArray();
        t.True(wave.Length == 3 && wave.All(enemy => enemy.Brain?.Profile?.Behavior == EnemyBehavior.Attacker),
            "every default wave enemy can attack");
        ActorId[] firstIds = wave.Select(enemy => enemy.Id).ToArray();
        wave[0].Defeat(lab.World.WorldTick, "test defeat");
        wave[1].Defeat(lab.World.WorldTick, "test defeat");
        await h.RunTicks(lab.World, 95);
        t.Equal(1, spawner.LiveCount, "the next batch waits until all three are defeated");
        wave[2].Defeat(lab.World.WorldTick, "test defeat");
        await h.RunTicks(lab.World, 93);
        t.Equal(3, spawner.LiveCount, "the next full batch spawns automatically");
        t.True(firstIds.All(id => lab.World.FindActor(id) == null), "old wave is fully retired");
        lab.Lab.ApplyLayout(CombatLab.FirstEnemyBehaviorLayout);
        await h.RunFrames(3);
        t.Equal(1, lab.World.Actors.Count, "changing layouts re-arms the walk-in");
        await h.Unload(lab);
    }

    private static async Task PassiveMovement(IntegrationHarness h, TestContext t)
    {
        LabInstance lab = await CombatIntegrationTests.LoadWithLayout(h, CombatLab.FirstEnemyBehaviorLayout, _ => default);
        CombatActor pursuer = lab.Dummy(0);
        await h.RunTicks(lab.World, 140);
        t.Near(1.35, Distance(lab.Player, pursuer), 0.05, "pursuer stops at preferred range");
        t.Equal(EnemyState.HoldingRange, pursuer.Brain!.State, "pursuer holds");
        t.Equal(100, lab.Player.Abilities!.Attributes.Hp, "pursuer never attacks");
        lab.Lab.ApplyLayout(CombatLab.FirstEnemyBehaviorLayout + 1);
        await h.RunFrames(3);
        CombatActor circler = lab.Dummy(0);
        await h.RunTicks(lab.World, 100);
        Vector3 position = circler.GlobalPosition;
        await h.RunTicks(lab.World, 35);
        t.Near(2.65, Distance(lab.Player, circler), 0.3, "circler holds its preferred radius");
        t.True(AngleMath.PlanarDistance(position, circler.GlobalPosition) > 0.5, "circler moves tangentially");
        t.Equal(EnemyState.Circling, circler.Brain!.State, "circling state is visible");
        t.Equal(100, lab.Player.Abilities.Attributes.Hp, "circler never attacks");
        await h.Unload(lab);
    }

    private static async Task BasicAttack(IntegrationHarness h, TestContext t)
    {
        LabInstance lab = await CombatIntegrationTests.LoadWithLayout(h, CombatLab.FirstEnemyBehaviorLayout + 2, _ => default);
        CombatActor enemy = lab.Dummy(0);
        int startedAt = -1;
        enemy.Abilities!.ExecutionStarted += execution =>
        {
            if (execution.Ability.Id == EnemyBrain.Swing)
            {
                startedAt = lab.World.WorldTick;
            }
        };
        await h.RunTicks(lab.World, 110);
        t.Equal(EnemyState.Windup, enemy.Brain!.State, "enemy winds up after approaching");
        t.True(enemy.Presenter!.AttackTelegraph!.Visible, "windup has a visible cue");
        t.Equal(100, lab.Player.Abilities!.Attributes.Hp, "windup deals no damage");
        int remaining = startedAt + 48 - lab.World.WorldTick + 1;
        t.Require(remaining > 0, "strike still pending");
        await h.RunTicks(lab.World, remaining);
        Combat.HitResult hit = lab.World.Resolver.RecentResults.Single(result => result.Attack.Attacker == enemy.Id);
        t.Equal(48, hit.WorldTick - startedAt, "first damage occurs on authored live tick");
        t.Equal(5, hit.Damage, "base enemy damage passes through CombatResolver");
        await h.RunTicks(lab.World, 8);
        t.Equal(EnemyState.Recovery, enemy.Brain.State, "attacker has a punishable recovery");
        t.False(enemy.Presenter.AttackTelegraph.Visible, "telegraph ends once the hitbox is live");
        await h.Unload(lab);
    }

    private static async Task InterruptAttack(IntegrationHarness h, TestContext t)
    {
        LabInstance lab = await CombatIntegrationTests.LoadWithLayout(h, CombatLab.FirstEnemyBehaviorLayout + 2, _ => default);
        CombatActor enemy = lab.Dummy(0);
        await h.RunTicks(lab.World, 106);
        t.Equal(EnemyState.Windup, enemy.Brain!.State, "attack is winding up before interruption");
        AbilityExecution swing = enemy.Abilities!.ActiveExecution!;
        h.SetScript(lab, tick => new ScriptedPad { Attack = tick == 0 });
        await h.RunTicks(lab.World, 17);
        t.Equal(AbilityEndReason.ForcedTransition, swing.EndReason, "hit reaction replaced the swing through ASC");
        t.Equal(EnemyState.Interrupted, enemy.Brain.State, "enemy staggers on a real player strike");
        t.Equal(100, lab.Player.Abilities!.Attributes.Hp, "interrupted swing never hits the player");
        t.False(enemy.Presenter!.AttackTelegraph!.Visible, "interruption clears the cue");
        await h.Unload(lab);
    }

    private static async Task ThreeEnemies(IntegrationHarness h, TestContext t)
    {
        LabInstance lab = await CombatIntegrationTests.LoadWithLayout(h, CombatLab.FirstEnemyBehaviorLayout + 3, _ => default);
        t.Equal(3, lab.Lab.Dummies.Count, "three enemies in the layout");
        t.Equal(3, lab.Lab.Dummies.Select(enemy => enemy.Brain!.Profile!.Behavior).Distinct().Count(), "each uses a different behavior");
        CombatActor attacker = lab.Lab.Dummies.Single(enemy => enemy.Brain!.Profile!.Behavior == EnemyBehavior.Attacker);
        var profile = attacker.Brain!.Profile!;
        attacker.Brain.ApplyTuning(profile.Defaults with { Aggressive = false });
        Vector3 position = attacker.GlobalPosition;
        await h.RunTicks(lab.World, 20);
        t.Near(0, AngleMath.PlanarDistance(position, attacker.GlobalPosition), 0.02, "aggression off stops locomotion immediately");
        attacker.Brain.ApplyTuning(profile.Defaults with { Speed = 8 });
        await h.RunTicks(lab.World, 12);
        t.True(AngleMath.PlanarDistance(position, attacker.GlobalPosition) > 1.1f, "new movement speed takes effect on the next tick");
        await h.Unload(lab);
    }

    private static float Distance(CombatActor player, CombatActor enemy) =>
        AngleMath.PlanarDistance(player.GlobalPosition, enemy.GlobalPosition);
}
