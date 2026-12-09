using System.Collections.Generic;
using System.Linq;
using System.Text.Json;
using System.Threading.Tasks;
using StratosKingdom.Abilities;
using StratosKingdom.Combat;
using StratosKingdom.Core;
using StratosKingdom.Debug;
using StratosKingdom.InputSystem;
using StratosKingdom.Tests.Framework;

namespace StratosKingdom.Tests.Integration;

/// <summary>
/// Upper Slash input responsiveness (0.4.1, D-029), in the real Combat Lab: one action-button press
/// before, inside and after the window; the buffer; priority over a buffered Attack; the contextual
/// rules (equipped, ground combo, not at its end); the Lab values; and the Input Monitor line.
/// The Lab's default window is [12,30) of the running ground swing, buffer 20 ticks.
/// </summary>
public static class UpperSlashInputTests
{
    public static IEnumerable<IntegrationTestCase> All()
    {
        yield return new IntegrationTestCase("US-01", "Early press (one tap) is buffered and starts Upper Slash on the window's first tick", EarlyPress);
        yield return new IntegrationTestCase("US-02", "Press inside the window starts Upper Slash on that tick", ValidPress);
        yield return new IntegrationTestCase("US-03", "Late press (window closed) is refused with its reason, and nothing starts", LatePress);
        yield return new IntegrationTestCase("US-04", "A press older than the buffer expires before the window; a buffered Attack does not override Upper Slash", BufferLimitAndPriority);
        yield return new IntegrationTestCase("US-05", "Contextual rules kept: not equipped, no combo, airborne, combo end - each refused with a reason", ContextualRules);
        yield return new IntegrationTestCase("US-06", "Lab window and buffer values apply to the next press, clamp, restore and survive JSON", LabValues);
        yield return new IntegrationTestCase("US-07", "Input Monitor shows waiting / buffered / READY and the refusal reason", MonitorLine);
    }

    private static AbilityLoadout Equipped()
    {
        var loadout = new AbilityLoadout();
        loadout.SetEquipped(AbilityLoadout.UpperSlash, true);
        return loadout;
    }

    private static async Task<LabInstance> Load(IntegrationHarness h, System.Func<int, ScriptedPad> script, AbilityLoadout? loadout = null, int layout = -1)
    {
        LabInstance lab = h.LoadLab();
        lab.Player.Combo!.SetLoadout(loadout ?? Equipped());
        lab.Lab.ApplyLayout(layout < 0 ? CombatLab.LaunchLayoutIndex : layout);
        await h.RunFrames(2);
        h.SetScript(lab, script);
        return lab;
    }

    /// <summary>Attack on script tick 0 (the first swing starts that world tick), one action tap at <paramref name="tap"/>.</summary>
    private static System.Func<int, ScriptedPad> AttackThenTap(int tap) =>
        tick => new ScriptedPad { Attack = tick < 2, Action = tick >= tap && tick < tap + 2 };

    private static (AbilityExecution Swing, AbilityExecution? Upper) Find(CombatRecorder recorder)
    {
        AbilityExecution swing = recorder.Started.Select(s => s.Execution).First(e => e.Ability.Id == "ground_slash_a");
        AbilityExecution? upper = recorder.Started.Select(s => s.Execution).FirstOrDefault(e => e.Ability.Id == AbilityLoadout.UpperSlash);
        return (swing, upper);
    }

    private static async Task EarlyPress(IntegrationHarness h, TestContext t)
    {
        LabInstance lab = await Load(h, AttackThenTap(3));
        using var recorder = new CombatRecorder(lab);
        await h.RunTicks(lab.World, 50);
        (AbilityExecution swing, AbilityExecution? upper) = Find(recorder);
        t.Require(upper != null, "one early tap produced Upper Slash");
        t.Equal(swing.StartWorldTick + 12, upper!.StartWorldTick, "it starts on the swing's local tick 12, the window's first tick");
        t.Equal(1, recorder.Started.Count(s => s.AbilityId == AbilityLoadout.UpperSlash), "exactly one Upper Slash");
        t.True(lab.Player.ActionBuffer.LastOutcome is { Result: var result } && result.StartsWith("used after 9"), $"buffered 9 ticks then used ({lab.Player.ActionBuffer.LastOutcome?.Result})");
        t.True(upper.Selection?.Source == "action button", "chosen by the action-button route");
        await h.Unload(lab);
    }

    private static async Task ValidPress(IntegrationHarness h, TestContext t)
    {
        foreach (int tap in new[] { 12, 20, 29 })
        {
            LabInstance lab = await Load(h, AttackThenTap(tap));
            using var recorder = new CombatRecorder(lab);
            await h.RunTicks(lab.World, 50);
            (AbilityExecution swing, AbilityExecution? upper) = Find(recorder);
            t.Require(upper != null, $"tap at swing tick {tap}: Upper Slash");
            t.Equal(swing.StartWorldTick + tap, upper!.StartWorldTick, $"tap at swing tick {tap}: starts that tick");
            await h.Unload(lab);
        }
    }

    private static async Task LatePress(IntegrationHarness h, TestContext t)
    {
        // Window closed but the swing still playing (Lab end 20), then after the swing ended.
        LabInstance lab = await Load(h, AttackThenTap(24));
        lab.World.SetRules(lab.World.Resolver.Rules.CopyWith(action: lab.World.Resolver.Rules.Action with { UpperSlashWindowEnd = 20 }));
        using (var recorder = new CombatRecorder(lab))
        {
            await h.RunTicks(lab.World, 50);
            t.True(Find(recorder).Upper == null, "tap at tick 24 with the window [12,20): no Upper Slash");
            string? outcome = lab.Player.ActionBuffer.LastOutcome?.Result;
            t.True(outcome != null && outcome.Contains("too late"), $"refused as too late: {outcome}");
            t.False(lab.Player.ActionBuffer.HasCommand, "nothing left waiting");
        }

        await h.Unload(lab);
        lab = await Load(h, AttackThenTap(34));
        using (var recorder = new CombatRecorder(lab))
        {
            await h.RunTicks(lab.World, 50);
            t.True(Find(recorder).Upper == null, "tap after the swing ended (tick 34 of 30): no Upper Slash");
            t.True(lab.Player.ActionBuffer.LastOutcome?.Result.Contains("no ground swing") == true, $"reason: {lab.Player.ActionBuffer.LastOutcome?.Result}");
        }

        await h.Unload(lab);
    }

    private static async Task BufferLimitAndPriority(IntegrationHarness h, TestContext t)
    {
        LabInstance lab = await Load(h, AttackThenTap(2));
        lab.World.SetRules(lab.World.Resolver.Rules.CopyWith(action: lab.World.Resolver.Rules.Action with { ActionBufferTicks = 5 }));
        using (var recorder = new CombatRecorder(lab))
        {
            await h.RunTicks(lab.World, 40);
            t.True(Find(recorder).Upper == null, "a 5-tick buffer can't carry a tick-2 press to tick 12");
            t.Equal("expired", lab.Player.ActionBuffer.LastOutcome?.Result ?? "none", "the press expired");
        }

        await h.Unload(lab);

        // Attack pressed again at tick 4 (buffered for the chain window at 19), action at tick 6.
        lab = await Load(h, tick => new ScriptedPad { Attack = tick < 2 || tick is >= 4 and < 6, Action = tick is >= 6 and < 8 });
        using (var recorder = new CombatRecorder(lab))
        {
            await h.RunTicks(lab.World, 45);
            List<string> attacks = recorder.AttackIds.ToList();
            t.Equal("ground_slash_a,upper_slash", string.Join(",", attacks.Take(2)), "Upper Slash, not the buffered second swing");
            t.Equal("dropped superseded by Upper Slash", lab.Player.AttackBuffer.LastOutcome?.Result ?? "none", "the older Attack press was dropped");
            t.False(attacks.Skip(2).Any(), $"nothing chained from the stale Attack press ({string.Join(",", attacks)})");
        }

        await h.Unload(lab);
    }

    private static async Task ContextualRules(IntegrationHarness h, TestContext t)
    {
        async Task<string> Refusal(AbilityLoadout loadout, System.Func<int, ScriptedPad> script, int ticks, int layout = -1)
        {
            LabInstance lab = await Load(h, script, loadout, layout);
            using var recorder = new CombatRecorder(lab);
            await h.RunTicks(lab.World, ticks);
            bool started = recorder.AttackIds.Contains(AbilityLoadout.UpperSlash.ToString());
            string reason = lab.Player.ActionBuffer.LastOutcome?.Result ?? "none";
            await h.Unload(lab);
            return started ? "STARTED" : reason;
        }

        string notEquipped = await Refusal(new AbilityLoadout(), AttackThenTap(15), 30);
        t.True(notEquipped.Contains("not equipped"), $"not equipped: {notEquipped}");
        string idle = await Refusal(Equipped(), tick => new ScriptedPad { Action = tick < 2 }, 20);
        t.True(idle.Contains("no ground swing"), $"no combo running: {idle}");
        string air = await Refusal(Equipped(), tick => new ScriptedPad { Jump = tick < 10, Action = tick is >= 14 and < 16 }, 30);
        t.True(air.Contains("airborne"), $"airborne: {air}");
        // 120 u fixture: first two swings connect, so after the second the count reaches the combo's end.
        string atEnd = await Refusal(Equipped(), tick => new ScriptedPad { Attack = tick < 2 || tick is >= 20 and < 22, Action = tick is >= 34 and < 36 }, 60,
            CombatLab.Fixture120LayoutIndex);
        t.True(atEnd.Contains("last step is the finisher"), $"combo end: {atEnd}");
    }

    private static async Task LabValues(IntegrationHarness h, TestContext t)
    {
        LabInstance lab = await Load(h, AttackThenTap(1));
        AerialTuningPanel panel = lab.Lab.AerialPanel!;
        ContextualActionTuning defaults = lab.World.Resolver.Rules.Action;
        t.Equal(new ContextualActionTuning(), defaults, "authored defaults: window [12,30), buffer 20");
        panel.ApplyActionForTest(defaults with { UpperSlashWindowStart = 5 });
        t.Equal(5, lab.Player.ContextualAction.UpperSlashWindowStart, "the actor sees the new window");
        using (var recorder = new CombatRecorder(lab))
        {
            await h.RunTicks(lab.World, 30);
            (AbilityExecution swing, AbilityExecution? upper) = Find(recorder);
            t.Equal(swing.StartWorldTick + 5, upper?.StartWorldTick ?? -1, "window start 5: the buffered tap fires at tick 5");
        }

        panel.ApplyActionForTest(defaults with { UpperSlashWindowStart = 40, UpperSlashWindowEnd = 10, ActionBufferTicks = 999 });
        ContextualActionTuning clamped = lab.World.Resolver.Rules.Action;
        t.True(clamped.UpperSlashWindowEnd > clamped.UpperSlashWindowStart, $"end stays after start ({clamped.UpperSlashWindowStart}..{clamped.UpperSlashWindowEnd})");
        t.Equal(ContextualActionTuning.MaxTicks, clamped.ActionBufferTicks, "buffer clamps to the slider's maximum");
        ContextualActionTuning? roundTrip = JsonSerializer.Deserialize<ContextualActionTuning>(JsonSerializer.Serialize(clamped));
        t.Equal(clamped, roundTrip, "the saved form round-trips");
        panel.ApplyActionForTest(defaults);
        t.Equal(defaults, lab.World.Resolver.Rules.Action, "restore defaults");
        t.Equal(lab.World.Resolver.Rules.AttackBufferTicks, 20, "Attack buffer untouched");
        await h.Unload(lab);
    }

    private static async Task MonitorLine(IntegrationHarness h, TestContext t)
    {
        LabInstance lab = await Load(h, AttackThenTap(3));
        var lines = new Dictionary<int, string>();
        void Sample(int tick) => lines[tick] = lab.Context.GetInputMonitorSnapshot().ActionButtonLine;
        lab.World.TickCompleted += Sample;
        await h.RunTicks(lab.World, 16);
        lab.World.TickCompleted -= Sample;
        string waiting = lines.Values.First(line => line.Contains("buffered"));
        t.True(waiting.Contains("waiting") && waiting.Contains("window opens at t12"), waiting);
        t.True(lines.Values.Any(line => line.Contains("last press") && line.Contains("used after")), "after it fired: the press was used");
        t.Note(waiting);
        await h.Unload(lab);

        lab = await Load(h, AttackThenTap(8));
        string? ready = null;
        void Ready(int tick)
        {
            string line = lab.Context.GetInputMonitorSnapshot().ActionButtonLine;
            if (line.Contains("READY"))
            {
                ready ??= line;
            }
        }

        lab.Player.Combo!.SetLoadout(Equipped());
        lab.World.TickCompleted += Ready;
        h.SetScript(lab, tick => new ScriptedPad { Attack = tick < 2 });
        await h.RunTicks(lab.World, 20);
        lab.World.TickCompleted -= Ready;
        t.True(ready != null && ready.Contains("in the window t12-30"), ready ?? "never READY");
        lab.Player.Combo.SetLoadout(new AbilityLoadout());
        string none = lab.Context.GetInputMonitorSnapshot().ActionButtonLine;
        t.True(none.Contains("no - Upper Slash is not equipped"), none);
        await h.Unload(lab);
    }
}
