using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Godot;
using StratosKingdom.Abilities;
using StratosKingdom.Characters;
using StratosKingdom.Combat;
using StratosKingdom.Core;
using StratosKingdom.Debug;
using StratosKingdom.InputSystem;
using StratosKingdom.Tests.Framework;

namespace StratosKingdom.Tests.Integration;

/// <summary>
/// Milestone 3 in the real Combat Lab: the close, far and crowd fixtures with the loadout
/// toggles, the fixed-distance Slide Dash (no homing), and T08's modifiers in physics.
/// </summary>
public static class Milestone3IntegrationTests
{
    public static IEnumerable<IntegrationTestCase> All()
    {
        yield return new IntegrationTestCase("M3-I1", "Close fixture: Slapshot only when equipped, and it connects", CloseFixture);
        yield return new IntegrationTestCase("M3-I2", "Far fixture, locked on: Slide Dash covers its fixed distance in a straight line and connects", FarFixture);
        yield return new IntegrationTestCase("M3-I3", "Crowd fixture: the last step is the crowd finisher; the overlay report explains it", CrowdFixture);
        yield return new IntegrationTestCase("T08-b", "Finishing Plus / Combo Plus / Negative Combo in physics; nothing after the last finisher", ModifiersInPhysics);
    }

    private static async Task<LabInstance> Load(IntegrationHarness h, int layout, AbilityLoadout loadout, System.Func<int, ScriptedPad> script)
    {
        LabInstance lab = h.LoadLab();
        lab.Player.Combo!.SetLoadout(loadout);
        lab.Lab.ApplyLayout(layout);
        await h.RunFrames(2);
        h.SetScript(lab, script);
        return lab;
    }

    private static async Task CloseFixture(IntegrationHarness h, TestContext t)
    {
        LabInstance lab = await Load(h, CombatLab.CloseLayoutIndex, new AbilityLoadout(), tick => new ScriptedPad { Attack = tick == 0 });
        using (var plain = new CombatRecorder(lab))
        {
            await h.RunTicks(lab.World, 30);
            t.Equal("ground_slash_a", plain.AttackIds.FirstOrDefault() ?? "none", "without Slapshot: the base close swing");
        }

        await h.Unload(lab);
        var equipped = new AbilityLoadout();
        equipped.SetEquipped(AbilityLoadout.Slapshot, true);
        lab = await Load(h, CombatLab.CloseLayoutIndex, equipped, tick => new ScriptedPad { Attack = tick == 0 });
        using var recorder = new CombatRecorder(lab);
        await h.RunTicks(lab.World, 30);
        t.Equal("slapshot", recorder.AttackIds.FirstOrDefault() ?? "none", "with Slapshot at 0.9 m: Slapshot");
        t.True(recorder.Hits.Any(hit => hit.Outcome == HitOutcome.Effective && hit.AbilityId == "slapshot"), "Slapshot connects");
        await h.Unload(lab);
    }

    private static async Task FarFixture(IntegrationHarness h, TestContext t)
    {
        var loadout = new AbilityLoadout();
        loadout.SetEquipped(AbilityLoadout.SlideDash, true);
        // Lock on (tick 0), attack once the lock is in place (tick 4).
        LabInstance lab = await Load(h, CombatLab.FarLayoutIndex, loadout, tick => new ScriptedPad { LockOn = tick == 0, Attack = tick == 4 });
        using var recorder = new CombatRecorder(lab);
        Vector3 start = Vector3.Zero;
        var yaws = new List<float>();
        float maxLateral = 0;
        void Watch(int tick)
        {
            if (lab.Player.Abilities!.ActiveExecution is { Ability.Id: var id } && id == "slide_dash")
            {
                if (yaws.Count == 0)
                {
                    start = lab.Player.GlobalPosition;
                }

                yaws.Add(lab.Player.FacingYaw);
                maxLateral = Mathf.Max(maxLateral, Mathf.Abs(lab.Player.GlobalPosition.X - start.X));
            }
        }

        lab.World.TickCompleted += Watch;
        await h.RunTicks(lab.World, 60);
        lab.World.TickCompleted -= Watch;
        t.Equal("slide_dash", recorder.AttackIds.FirstOrDefault() ?? "none", "locked on at 5 m with Slide Dash: Slide Dash");
        AbilityExecution? dash = recorder.Started.Select(s => s.Execution).FirstOrDefault(e => e.Ability.Id == "slide_dash");
        t.Require(dash != null, "the dash ran");
        float travelled = Mathf.Abs(lab.Player.GlobalPosition.Z - start.Z);
        t.True(travelled <= dash!.Melee!.Attack.TotalRootDistance + 0.05f, $"no further than the authored 4.0 m ({travelled:0.00} m)");
        t.True(travelled > 2.5f, $"it did dash ({travelled:0.00} m)");
        t.True(yaws.Distinct().Count() == 1, "facing fixed for the whole dash (no homing)");
        t.True(maxLateral < 0.01f, $"straight line ({maxLateral:0.000} m sideways)");
        t.True(dash.Melee.Connected, "the strike at the end connects");
        await h.Unload(lab);
    }

    private static async Task CrowdFixture(IntegrationHarness h, TestContext t)
    {
        LabInstance lab = await Load(h, CombatLab.CrowdLayoutIndex, new AbilityLoadout(), tick => CombatIntegrationTests.Mash(tick, 70));
        using var recorder = new CombatRecorder(lab);
        ComboSelectionReport? finisherReport = null;
        void Watch(int tick)
        {
            if (lab.Player.Combo!.LastReport is { Choice.IsFinisher: true } report && report.Result == "started")
            {
                finisherReport ??= report;
            }
        }

        lab.World.TickCompleted += Watch;
        await h.RunTicks(lab.World, 150);
        lab.World.TickCompleted -= Watch;
        List<string> ids = recorder.AttackIds.ToList();
        t.Equal("ground_finisher_crowd", ids.ElementAtOrDefault(2) ?? "none", $"third step is the crowd finisher ({string.Join(",", ids)})");
        t.Require(finisherReport != null, "a finisher selection was reported");
        string crowdVerdict = finisherReport!.Verdicts.First(verdict => verdict.RowId == 10).Reason;
        t.Equal("passes", crowdVerdict, "the crowd row passed (verdict shown in the overlay)");
        int sideHits = recorder.Hits.Count(hit => hit.Outcome == HitOutcome.Effective && hit.Defender == lab.Dummy(1).Id);
        t.Note($"sequence {string.Join(",", ids)}; hits on the foe beside: {sideHits}");
        await h.Unload(lab);
    }

    private static async Task ModifiersInPhysics(IntegrationHarness h, TestContext t)
    {
        async Task<string> Sequence(AbilityLoadout loadout)
        {
            LabInstance lab = await Load(h, CombatLab.Fixture120LayoutIndex, loadout, tick => CombatIntegrationTests.Mash(tick, 110));
            using var recorder = new CombatRecorder(lab);
            await h.RunTicks(lab.World, 200);
            string sequence = string.Join(",", recorder.AttackIds);
            BufferOutcome? last = lab.Player.AttackBuffer.LastOutcome;
            t.Note($"{loadout.Describe()}: {sequence}; last buffer outcome {last?.Result}");
            await h.Unload(lab);
            return sequence;
        }

        string Prefix(string sequence, int steps) => string.Join(",", sequence.Split(',').Take(steps));
        t.Equal("ground_slash_a,ground_slash_b,ground_slash_a,ground_finisher",
            Prefix(await Sequence(new AbilityLoadout { ComboPlus = 1 }), 4), "Combo Plus: four steps");
        t.Equal("ground_slash_a,ground_finisher", Prefix(await Sequence(new AbilityLoadout { NegativeCombo = true }), 2), "Negative Combo: two steps");

        LabInstance lab = await Load(h, CombatLab.Fixture120LayoutIndex, new AbilityLoadout { FinishingPlus = 1 }, tick => CombatIntegrationTests.Mash(tick, 110));
        using (var recorder = new CombatRecorder(lab))
        {
            await h.RunTicks(lab.World, 200);
            List<AbilityExecution> finishers = recorder.Started.Select(s => s.Execution).Where(e => e.Melee is { IsFinisher: true }).ToList();
            t.True(finishers.Count >= 1, "a finisher ran");
            bool firstConnected = finishers.Count > 0 && finishers[0].Melee!.Connected;
            t.Note($"Finishing Plus: {string.Join(",", recorder.AttackIds)}; first finisher connected: {firstConnected}");
            int expectedFinishers = firstConnected ? 2 : 1;
            t.Equal(expectedFinishers, finishers.Count(e => e.StartWorldTick < finishers[0].StartWorldTick + 60),
                "a second finisher only after a connected first one, chained inside its finisher window");
        }

        await h.Unload(lab);

        lab = await Load(h, CombatLab.Fixture120LayoutIndex, new AbilityLoadout(), tick => CombatIntegrationTests.Mash(tick, 70));
        await h.RunTicks(lab.World, 110);
        t.True(lab.Player.AttackBuffer.LastOutcome?.Result.Contains("COMBO_COMPLETE") ?? false,
            $"base loadout: presses during the last finisher are dropped as COMBO_COMPLETE ({lab.Player.AttackBuffer.LastOutcome?.Result})");
        await h.Unload(lab);
    }
}
