using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Godot;
using StratosKingdom.Abilities;
using StratosKingdom.Characters;
using StratosKingdom.Combat;
using StratosKingdom.Debug;
using StratosKingdom.Enemies;
using StratosKingdom.InputSystem;
using StratosKingdom.Tests.Framework;

namespace StratosKingdom.Tests.Integration;

/// <summary>
/// Readability pass in the real Combat Lab: the ability readout (on by default, separate from the
/// overlay), hit / miss / interrupted history, finisher poses and glow, and the isolation test that
/// repeats one attack through the ASC until "Return to contextual combat".
/// </summary>
public static class ReadabilityIntegrationTests
{
    public static IEnumerable<IntegrationTestCase> All()
    {
        yield return new IntegrationTestCase("RD-I1", "Readout: name, combo step, finisher count, reason and HIT history; finisher pose and glow", ReadoutAndPoses);
        yield return new IntegrationTestCase("RD-I2", "History records a MISS for a swing that reaches nobody", MissHistory);
        yield return new IntegrationTestCase("RD-I3", "History records INTERRUPTED (any actor's ASC, here an enemy's)", InterruptHistory);
        yield return new IntegrationTestCase("RD-I4", "Isolation test repeats one attack through the ASC; the button returns to contextual combat", Isolation);
    }

    private static async Task ReadoutAndPoses(IntegrationHarness h, TestContext t)
    {
        LabInstance lab = await CombatIntegrationTests.LoadWithLayout(h, CombatLab.Fixture120LayoutIndex, tick => CombatIntegrationTests.Mash(tick, 70));
        AbilityReadout readout = lab.Lab.AbilityReadout!;
        t.Require(readout != null, "the Lab has an ability readout");
        t.True(readout!.Visible, "readout is on by default");
        AbilityReadoutModel? finisherModel = null;
        bool posed = false;
        bool glowed = false;
        Node3D model = lab.Player.Presenter!.ImpactModel!;
        Vector3 restRotation = model.Rotation;
        MeshInstance3D blade = lab.Player.GetNode<MeshInstance3D>("VisualRoot/WeaponPivot/Blade");
        void Watch(int tick)
        {
            if (lab.Player.Abilities!.ActiveExecution is { Melee.IsFinisher: true })
            {
                finisherModel ??= AbilityReadoutText.Build(lab.Player, readout.History);
                posed |= model.Rotation.DistanceTo(restRotation) > 0.3f;
                glowed |= blade.MaterialOverlay != null;
            }
        }

        lab.World.TickCompleted += Watch;
        await h.RunTicks(lab.World, 200);
        lab.World.TickCompleted -= Watch;
        t.Require(finisherModel != null, "a finisher ran");
        t.True(finisherModel!.IsFinisher, "readout marks the finisher");
        t.True(finisherModel.Title.StartsWith("GROUND FINISHER"), finisherModel.Title);
        t.True(finisherModel.ComboLine.Contains("Combo step 3 of 3") && finisherModel.ComboLine.Contains("FINISHER 1 of 1"), finisherModel.ComboLine);
        t.True(finisherModel.Reason.Contains("finisher"), finisherModel.Reason);
        List<AbilityHistoryEntry> attacks = readout.History!.Entries.Where(entry => entry.IsAttack).ToList();
        t.Equal("ground_slash_a,ground_slash_b,ground_finisher", string.Join(",", attacks.Select(entry => entry.Execution.Ability.Id.ToString())), "history in order");
        t.True(attacks.All(entry => entry.Outcome == AbilityOutcome.Hit), string.Join(" | ", attacks.Select(entry => entry.OutcomeText)));
        t.True(attacks[0].OutcomeText.Contains("-> Horizontal Slash"), $"chain shown: {attacks[0].OutcomeText}");
        t.True(posed, "finisher turns the body (ImpactModel rotation)");
        t.True(glowed, "finisher blade glows");
        t.True(model.Rotation.DistanceTo(restRotation) < 1e-4f, "body back at rest after the combo");
        t.True(blade.MaterialOverlay == null, "glow off after the combo");
        t.Note(string.Join(" | ", AbilityReadoutText.Build(lab.Player, readout.History).History.Select(line => line.Text)));
        await h.Unload(lab);
    }

    private static async Task MissHistory(IntegrationHarness h, TestContext t)
    {
        // Far fixture, no lock and no Slide Dash: the base swing reaches nobody 5 m away.
        LabInstance lab = await CombatIntegrationTests.LoadWithLayout(h, CombatLab.FarLayoutIndex, tick => new ScriptedPad { Attack = tick == 0 });
        lab.Player.Combo!.SetLoadout(new AbilityLoadout());
        await h.RunTicks(lab.World, 45);
        AbilityHistoryEntry? swing = lab.Lab.AbilityReadout!.History!.Entries.FirstOrDefault(entry => entry.IsAttack);
        t.Require(swing != null, "a swing was recorded");
        t.Equal(AbilityOutcome.Miss, swing!.Outcome, swing.OutcomeText);
        t.Equal("MISS", swing.OutcomeText, "shown as MISS");
        await h.Unload(lab);
    }

    private static async Task InterruptHistory(IntegrationHarness h, TestContext t)
    {
        LabInstance lab = await CombatIntegrationTests.LoadWithLayout(h, CombatLab.FirstEnemyBehaviorLayout + 2, _ => default);
        CombatActor enemy = lab.Dummy(0);
        using var history = new AbilityHistory(enemy.Abilities!, () => lab.World.WorldTick);
        await h.RunTicks(lab.World, 106);
        t.Equal(EnemyState.Windup, enemy.Brain!.State, "enemy is winding up");
        h.SetScript(lab, tick => new ScriptedPad { Attack = tick == 0 });
        await h.RunTicks(lab.World, 17);
        AbilityHistoryEntry? swing = history.Entries.FirstOrDefault(entry => entry.Execution.Ability.Id == EnemyBrain.Swing);
        t.Require(swing != null, "the enemy swing was recorded");
        t.Equal(AbilityOutcome.Interrupted, swing!.Outcome, swing.OutcomeText);
        t.True(swing.OutcomeText.StartsWith("INTERRUPTED"), swing.OutcomeText);
        t.True(history.Entries.Any(entry => entry.Category == AbilityCategory.HitReaction), "the reaction that replaced it is recorded too");
        await h.Unload(lab);
    }

    private static async Task Isolation(IntegrationHarness h, TestContext t)
    {
        LabInstance lab = await CombatIntegrationTests.LoadWithLayout(h, CombatLab.Fixture120LayoutIndex, tick => CombatIntegrationTests.Mash(tick, 150));
        lab.Player.Combo!.SetIsolation("slapshot");
        using (var recorder = new CombatRecorder(lab))
        {
            await h.RunTicks(lab.World, 200);
            List<string> ids = recorder.AttackIds.ToList();
            t.Note($"isolated: {string.Join(",", ids)}");
            t.True(ids.Count >= 3, $"repeated presses ran it repeatedly ({ids.Count})");
            t.True(ids.All(id => id == "slapshot"), "only the isolated attack ran (not equipped: rows skipped)");
            t.True(recorder.Started.Where(s => s.Execution.Melee != null).All(s => s.Execution.Selection is { Isolated: true }), "each run is marked as an isolation test");
            t.True(AbilityReadoutText.Build(lab.Player, lab.Lab.AbilityReadout!.History).IsolationBanner != null, "readout shows the isolation banner");
        }

        lab.Player.Combo.SetIsolation(null);
        await h.RunTicks(lab.World, 60);
        h.SetScript(lab, tick => CombatIntegrationTests.Mash(tick, 70));
        using (var recorder = new CombatRecorder(lab))
        {
            await h.RunTicks(lab.World, 200);
            string sequence = string.Join(",", recorder.AttackIds);
            t.True(sequence.StartsWith("ground_slash_a,ground_slash_b,ground_finisher"), $"contextual combat again: {sequence}");
            t.True(recorder.Started.First(s => s.Execution.Melee != null).Execution.Selection is { Isolated: false, Source: "combo" }, "chosen by the combo again");
        }

        await h.Unload(lab);
    }
}
