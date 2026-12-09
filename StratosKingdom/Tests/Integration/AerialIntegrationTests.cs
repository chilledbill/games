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
/// Milestone 4 in the real Combat Lab with real physics: the whiffed air chain (T07), launch,
/// jump pursuit and the air finisher (T16), elevated and airborne targets, interruption and
/// landing cleanup, the limits that stop endless flight, the Lab's aerial values and the Input
/// Monitor's aerial lines.
/// </summary>
public static class AerialIntegrationTests
{
    public static IEnumerable<IntegrationTestCase> All()
    {
        yield return new IntegrationTestCase("T07-b", "Air whiff in physics: 181 -> 182 -> 183, nothing more before landing, sinks and lands", AirWhiffInPhysics);
        yield return new IntegrationTestCase("T07-c", "Air Combo Plus / Negative Combo / Finishing Plus in the air, in physics", AirModifiersInPhysics);
        yield return new IntegrationTestCase("T16-a", "Launch and aerial finisher: Upper Slash launches, jump pursuit, air combo, finisher, landing", LaunchAndAerialFinisher);
        yield return new IntegrationTestCase("T16-b", "Interrupted pursuit: a hit reaction ends the air attack and its combo; the landing returns to ground combat", InterruptedPursuit);
        yield return new IntegrationTestCase("M4-I1", "Elevated targets: the jump attack rises to them (capped), connects and the air combo goes on", ElevatedTargets);
        yield return new IntegrationTestCase("M4-I2", "Different elevations, measured on real dummies: ground swing / ground swing / jump attack / jump attack", DifferentElevations);
        yield return new IntegrationTestCase("M4-I3", "Multiple airborne targets: the air combo connects and ends; every hovering target stays finite", AirborneGroup);
        yield return new IntegrationTestCase("M4-I4", "No endless flight: isolation mashing in the air stops at the airtime limit; modifiers can't keep Sora up", NoInfiniteAirLoops);
        yield return new IntegrationTestCase("M4-I5", "Landing mid-swing ends the air attack through the ASC and clears the air combo", LandingCleanup);
        yield return new IntegrationTestCase("M4-I6", "Lab aerial values: pursuit caps and hang time apply to the next attack; restore and clamp", AerialTuningApplies);
        yield return new IntegrationTestCase("M4-I7", "Input Monitor shows the air combo, gravity policy, ability and windows; aerial finisher hits are marked", MonitorAndFeedback);
    }

    /// <summary>Per-tick watch of the player's height and air time.</summary>
    private sealed class AirWatch
    {
        public float MaxHeight;
        public int AirTicks;
        public int LongestAirStreak;
        private int _streak;
        public int LandedAt = -1;

        public void Sample(CombatActor player, int tick)
        {
            MaxHeight = Mathf.Max(MaxHeight, player.GlobalPosition.Y);
            if (!player.IsGrounded)
            {
                AirTicks++;
                _streak++;
                LongestAirStreak = Mathf.Max(LongestAirStreak, _streak);
            }
            else
            {
                if (_streak > 0 && LandedAt < 0)
                {
                    LandedAt = tick;
                }

                _streak = 0;
            }
        }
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

    private static async Task<AirWatch> Run(IntegrationHarness h, LabInstance lab, int ticks, System.Action<int>? extra = null)
    {
        var watch = new AirWatch();
        void Sample(int tick)
        {
            watch.Sample(lab.Player, tick);
            extra?.Invoke(tick);
        }

        lab.World.TickCompleted += Sample;
        await h.RunTicks(lab.World, ticks);
        lab.World.TickCompleted -= Sample;
        return watch;
    }

    /// <summary>Jump, then a press every 6 ticks while airborne-ish.</summary>
    private static ScriptedPad JumpAndMash(int tick, int until = 200) =>
        new() { Jump = tick < 20, Attack = tick >= 12 && tick < until && tick % 6 < 2 };

    private static async Task AirWhiffInPhysics(IntegrationHarness h, TestContext t)
    {
        // Far fixture, no lock: nothing is in an air row's reach.
        LabInstance lab = await Load(h, CombatLab.FarLayoutIndex, new AbilityLoadout(), tick => JumpAndMash(tick, 95));
        using var recorder = new CombatRecorder(lab);
        int carriedFinisherTicks = 0;
        ComboSelectionReport? refused = null;
        AirWatch watch = await Run(h, lab, 140, tick =>
        {
            if (lab.Player.Combo!.State.AirCarryFinisher)
            {
                carriedFinisherTicks++;
                if (lab.Player.Combo.LastReport is { Result: var result } report && result.Contains("COMBO_COMPLETE"))
                {
                    refused ??= report;
                }
            }
        });
        List<string> attacks = recorder.AttackIds.ToList();
        t.Equal("air_slash_a,air_slash_b,air_finisher", string.Join(",", attacks), "whiffed air chain: 181 -> 182 -> 183");
        t.True(recorder.Hits.Count == 0, "nothing was hit");
        t.True(carriedFinisherTicks > 0, "after the air finisher the combo is carried, finished, through the fall");
        t.Require(refused != null, "presses during that fall were refused");
        t.True(refused!.Result.Contains("until landing"), $"refusal says why: {refused.Result}");
        t.True(watch.LandedAt > 0, $"Sora lands (t{watch.LandedAt})");
        t.True(watch.LongestAirStreak < 120, $"finite airtime: {watch.LongestAirStreak} ticks (a plain jump is 65)");
        t.True(watch.MaxHeight <= 1.86f, $"no extra lift without a target: max {watch.MaxHeight:0.00} m (jump apex 1.85 m)");
        t.Equal(0, lab.Player.Combo!.State.Count, "landing ended the air combo");
        t.Note($"air time {watch.AirTicks} ticks, landed t{watch.LandedAt}");
        await h.Unload(lab);
    }

    private static async Task AirModifiersInPhysics(IntegrationHarness h, TestContext t)
    {
        async Task<string> Sequence(AbilityLoadout loadout)
        {
            LabInstance lab = await Load(h, CombatLab.FarLayoutIndex, loadout, tick => JumpAndMash(tick, 120));
            using var recorder = new CombatRecorder(lab);
            AirWatch watch = await Run(h, lab, 180);
            string sequence = string.Join(",", recorder.AttackIds.Where(id => id.StartsWith("air")));
            t.Note($"{loadout.Describe()}: {sequence}; airtime {watch.LongestAirStreak}");
            t.True(watch.LandedAt > 0, $"{loadout.Describe()}: lands");
            await h.Unload(lab);
            return sequence;
        }

        t.Equal("air_slash_a,air_slash_b,air_slash_a,air_finisher", await Sequence(new AbilityLoadout { AirComboPlus = 1 }), "Air Combo Plus: four air steps");
        t.Equal("air_slash_a,air_finisher", await Sequence(new AbilityLoadout { NegativeCombo = true }), "Negative Combo: two air steps");
        t.Equal("air_slash_a,air_slash_b,air_finisher,air_finisher", await Sequence(new AbilityLoadout { FinishingPlus = 1 }), "Finishing Plus: a second air finisher");
        t.Equal("air_slash_a,air_slash_b,air_finisher", await Sequence(new AbilityLoadout { ComboMaster = true }), "Combo Master: same air chain");
    }

    private static ScriptedPad LaunchScript(int tick) => new()
    {
        Attack = tick < 4 || (tick is >= 40 and < 140 && tick % 6 < 2),
        Action = tick is >= 20 and < 24,
    };

    private static async Task LaunchAndAerialFinisher(IntegrationHarness h, TestContext t)
    {
        var loadout = new AbilityLoadout();
        loadout.SetEquipped(AbilityLoadout.UpperSlash, true);
        LabInstance lab = await Load(h, CombatLab.LaunchLayoutIndex, loadout, LaunchScript);
        using var recorder = new CombatRecorder(lab);
        CombatActor dummy = lab.Dummy(0);
        float dummyApexAfterLaunch = 0.0f;
        float dummyMax = 0.0f;
        bool landStarted = false;
        int dummyLandedAt = -1;
        AirWatch watch = await Run(h, lab, 230, tick =>
        {
            if (dummy.Abilities!.ActiveExecution?.Ability.Id == PlayerActionRouter.HitLaunchAbility && recorder.AttackIds.Count() <= 2)
            {
                dummyApexAfterLaunch = Mathf.Max(dummyApexAfterLaunch, dummy.GlobalPosition.Y);
            }

            dummyMax = Mathf.Max(dummyMax, dummy.GlobalPosition.Y);
            landStarted |= lab.Player.Abilities!.ActiveExecution?.Ability.Id == PlayerActionRouter.LandAbility;
            if (dummyMax > 0.5f && dummy.IsGrounded && dummyLandedAt < 0)
            {
                dummyLandedAt = tick;
            }
        });
        List<string> attacks = recorder.AttackIds.ToList();
        t.Note($"sequence {string.Join(",", attacks)}; dummy launch apex {dummyApexAfterLaunch:0.00} m, max {dummyMax:0.00} m; player max {watch.MaxHeight:0.00} m");
        t.Equal("ground_slash_a,upper_slash,jump_slash,air_slash_a,air_finisher", string.Join(",", attacks.Take(5)), "ground swing, Upper Slash, jump pursuit, air swing, air finisher");
        string[] connected = recorder.Hits.Where(hit => hit.Outcome == HitOutcome.Effective).Select(hit => hit.AbilityId.ToString()).ToArray();
        foreach (string id in new[] { "upper_slash", "jump_slash", "air_slash_a", "air_finisher" })
        {
            t.True(connected.Contains(id), $"{id} connects");
        }

        t.True(dummyApexAfterLaunch > 1.5f, $"Upper Slash launches the dummy ({dummyApexAfterLaunch:0.00} m up)");
        HitResult finisher = recorder.Hits.First(hit => hit.AbilityId == "air_finisher" && hit.Outcome == HitOutcome.Effective);
        t.Equal(HitReactionKind.Launch, finisher.Reaction, "the air finisher knocks the target away");
        t.True(finisher.IsAerial && finisher.IsFinisher, "marked as an aerial finisher (stronger cues)");
        AbilityExecution jump = recorder.Started.First(s => s.AbilityId == "jump_slash").Execution;
        t.Require(jump.Melee!.Pursuit is { FromGround: true }, "the jump attack chose a pursuit from the ground");
        t.True(jump.Melee.Pursuit!.RiseMeters <= lab.Player.Aerial.GroundToAirMaxRise + 1e-4f, $"height policy: rise {jump.Melee.Pursuit.RiseMeters:0.00} m within the cap");
        t.True(watch.MaxHeight <= dummyMax + 0.5f, $"Sora never climbs far above the target ({watch.MaxHeight:0.00} vs {dummyMax:0.00} m)");
        t.True(landStarted && lab.Player.IsGrounded, "valid landing: the land action ran and Sora is grounded");
        t.True(dummyLandedAt > 0, $"the dummy lands too (t{dummyLandedAt})");
        t.True(watch.LongestAirStreak < 150, $"finite combo: {watch.LongestAirStreak} ticks in the air");
        t.Equal(0, lab.Player.Combo!.State.Count, "back on the ground the combo is over");
        await h.Unload(lab);
    }

    private static async Task InterruptedPursuit(IntegrationHarness h, TestContext t)
    {
        LabInstance lab = await Load(h, CombatLab.ElevatedLayoutIndex, new AbilityLoadout(), tick => new ScriptedPad { Attack = tick < 2 || (tick is >= 18 and < 20) });
        using var recorder = new CombatRecorder(lab);
        AbilityExecution? interrupted = null;
        bool airFlinch = false;
        AirWatch watch = await Run(h, lab, 160, tick =>
        {
            AbilityExecution? active = lab.Player.Abilities!.ActiveExecution;
            if (interrupted == null && active?.Ability.Id == "air_slash_a" && active.LocalTick == 6)
            {
                interrupted = active;
                // The same path an enemy hit takes: the resolver queues it, phase 2 starts it through the ASC.
                lab.Player.QueueReaction(new HitReactionRequest(HitReactionKind.Flinch, lab.Dummy(0).Id, Vector2.Up, 125.0f, 0.0f, 0.0f, tick));
            }

            airFlinch |= active?.Ability.Id == PlayerActionRouter.HitFlinchAbility && !lab.Player.IsGrounded;
        });
        t.Require(interrupted != null, "an air swing was running when the hit came");
        t.Equal(AbilityEndReason.ForcedTransition, interrupted!.EndReason, "the hit reaction replaced it through the ASC");
        t.True(airFlinch, "Sora took the air flinch (hop, then fall)");
        t.True(lab.Player.Combo!.AirStepsThisAirtime == 0 && lab.Player.IsGrounded, "landed; the airtime budget reset");
        t.Equal(0, lab.Player.Combo.State.Count, "the interrupted air combo was cleared");
        t.True(watch.LandedAt > 0, $"landed at t{watch.LandedAt}");
        h.SetScript(lab, tick => new ScriptedPad { Attack = tick < 2 });
        recorder.Started.Clear();
        await h.RunTicks(lab.World, 20);
        t.True(recorder.AttackIds.Any(), $"grounded again, Attack works ({string.Join(",", recorder.AttackIds)})");
        await h.Unload(lab);
    }

    private static async Task ElevatedTargets(IntegrationHarness h, TestContext t)
    {
        LabInstance lab = await Load(h, CombatLab.ElevatedLayoutIndex, new AbilityLoadout(), tick => CombatIntegrationTests.Mash(tick, 60));
        using var recorder = new CombatRecorder(lab);
        CombatActor high = lab.Dummy(0);
        t.Near(1.6, high.GlobalPosition.Y, 0.05, "the dummy hovers 1.6 m up");
        AirWatch watch = await Run(h, lab, 140);
        List<string> attacks = recorder.AttackIds.ToList();
        t.Equal("jump_slash", attacks.FirstOrDefault() ?? "none", "a target 1.6 m up: the jump attack, not a ground swing");
        t.True(recorder.Hits.Any(hit => hit.AbilityId == "jump_slash" && hit.Defender == high.Id && hit.Outcome == HitOutcome.Effective), "it connects");
        t.True(attacks.Skip(1).Take(2).All(id => id.StartsWith("air_")), $"the air combo goes on ({string.Join(",", attacks)})");
        t.True(watch.MaxHeight < 1.6f + 2.0f, $"pursuit is limited: Sora's feet peak at {watch.MaxHeight:0.00} m for a target hovering at 1.6 m");
        t.True(watch.LandedAt > 0, "lands afterwards");
        await h.Unload(lab);
        t.Note($"sequence {string.Join(",", attacks)}");
    }

    private static async Task DifferentElevations(IntegrationHarness h, TestContext t)
    {
        LabInstance lab = await Load(h, CombatLab.HeightsLayoutIndex, new AbilityLoadout(), _ => default);
        await h.RunTicks(lab.World, 30);
        ComboComponent combo = lab.Player.Combo!;
        var results = new List<string>();
        foreach (CombatActor dummy in lab.Lab.Dummies)
        {
            // Measured exactly as the combo measures it, with each dummy as the primary straight ahead.
            Vector2 toDummy = AngleMath.ToPlanar(dummy.GlobalPosition - lab.Player.GlobalPosition).Normalized();
            ComboTargetGeometry geometry = ComboComponent.Measure(lab.Player, dummy, toDummy) with { Distance = 120.0f + 40.0f };
            var situation = new ComboSituation(false, 1, 1, 3, 0, geometry, new[] { geometry }, ActorId.None,
                new HashSet<StringName>(), 185.0f);
            ComboChoice choice = ComboResolver.Select(combo.Rows, situation)!;
            results.Add($"{dummy.GlobalPosition.Y:0}m:{choice.Row.AbilityId}");
        }

        t.Equal("0m:ground_slash_a,1m:ground_slash_a,2m:jump_slash,3m:jump_slash", string.Join(",", results), "real hurt spans pick the right domain");
        await h.Unload(lab);
    }

    private static async Task AirborneGroup(IntegrationHarness h, TestContext t)
    {
        LabInstance lab = await Load(h, CombatLab.AirGroupLayoutIndex, new AbilityLoadout { AirComboPlus = 1 }, tick => CombatIntegrationTests.Mash(tick, 90));
        using var recorder = new CombatRecorder(lab);
        t.True(lab.Lab.Dummies.All(dummy => !dummy.IsGrounded || dummy.GlobalPosition.Y > 1.5f), "three hovering targets");
        AirWatch watch = await Run(h, lab, 200);
        var hitTargets = recorder.Hits.Where(hit => hit.Outcome == HitOutcome.Effective).Select(hit => hit.Defender).Distinct().ToList();
        t.True(hitTargets.Count >= 1, $"the air combo connects ({hitTargets.Count} target(s) hit)");
        t.True(recorder.AttackIds.Contains("air_finisher"), "it ends in the air finisher");
        t.True(watch.LandedAt > 0 && watch.LongestAirStreak < 200, $"Sora lands ({watch.LongestAirStreak} ticks up)");
        t.True(lab.Lab.Dummies.All(dummy => dummy.GlobalPosition.Y < 6.0f), "no target was juggled away into the sky");
        t.Note($"sequence {string.Join(",", recorder.AttackIds)}; targets hit {hitTargets.Count}");
        await h.Unload(lab);
    }

    private static async Task NoInfiniteAirLoops(IntegrationHarness h, TestContext t)
    {
        // Isolation test of an air swing among hovering targets, mashed for a long time.
        LabInstance lab = await Load(h, CombatLab.AirGroupLayoutIndex, new AbilityLoadout(), tick => JumpAndMash(tick, 400));
        lab.Player.Combo!.SetIsolation("air_slash_a");
        using (var recorder = new CombatRecorder(lab))
        {
            int limitRefusals = 0;
            AirWatch watch = await Run(h, lab, 420, _ =>
            {
                if (lab.Player.Combo.AirStepsThisAirtime >= lab.Player.Combo.AirStepLimit)
                {
                    limitRefusals++;
                }
            });
            int perAirtime = lab.Player.Combo.AirStepLimit;
            t.True(watch.LongestAirStreak < 260, $"isolation mashing still lands: longest airtime {watch.LongestAirStreak} ticks");
            t.True(limitRefusals > 0, "the airtime limit was reached and held");
            t.Note($"isolation: {recorder.AttackIds.Count()} air swings in 420 ticks, limit {perAirtime} per airtime, longest airtime {watch.LongestAirStreak}");
        }

        lab.Player.Combo.SetIsolation(null);
        await h.Unload(lab);

        // The most generous loadout, mashing near hovering targets.
        lab = await Load(h, CombatLab.AirGroupLayoutIndex,
            new AbilityLoadout { AirComboPlus = 3, FinishingPlus = 3, ComboMaster = true }, tick => CombatIntegrationTests.Mash(tick, 600));
        AirWatch generous = await Run(h, lab, 600);
        t.True(generous.LongestAirStreak < 400, $"Air Combo Plus x3 + Finishing Plus x3 + Combo Master: longest airtime {generous.LongestAirStreak} ticks");
        t.True(lab.Player.Combo!.AirStepsThisAirtime <= lab.Player.Combo.AirStepLimit, "never past the airtime limit");
        await h.Unload(lab);
    }

    private static async Task LandingCleanup(IntegrationHarness h, TestContext t)
    {
        LabInstance lab = await Load(h, CombatLab.FarLayoutIndex, new AbilityLoadout(),
            tick => new ScriptedPad { Jump = tick < 20, Attack = tick is >= 54 and < 56 });
        // No hang: the late swing falls the whole time, so the floor comes before its end.
        lab.World.SetRules(lab.World.Resolver.Rules.CopyWith(aerial: lab.World.Resolver.Rules.Aerial with { HoverWindowScale = 0.0f }));
        using var recorder = new CombatRecorder(lab);
        AirWatch watch = await Run(h, lab, 90);
        AbilityExecution? swing = recorder.Started.Select(s => s.Execution).FirstOrDefault(e => e.Ability.Id == "air_slash_a");
        t.Require(swing != null, "a late air swing started");
        t.Equal(AbilityEndReason.ForcedTransition, swing!.EndReason, $"the landing ended it ({swing.EndDetail})");
        t.True(swing.EndDetail.Contains("land"), "replaced by the land action");
        t.Equal(1, swing.CleanupCount, "cleaned up exactly once");
        t.Equal(0, lab.Player.Combo!.State.Count, "the air combo ended on landing");
        t.False(lab.Player.Abilities!.Tags.Has(GameplayTags.Airborne), "grounded tags");
        h.SetScript(lab, tick => CombatIntegrationTests.Mash(tick, 40));
        recorder.Started.Clear();
        await h.RunTicks(lab.World, 50);
        t.True(recorder.AttackIds.FirstOrDefault()?.StartsWith("ground_") == true, $"ground combat again ({recorder.AttackIds.FirstOrDefault()})");
        t.Note($"landed t{watch.LandedAt}");
        await h.Unload(lab);
    }

    private static async Task AerialTuningApplies(IntegrationHarness h, TestContext t)
    {
        LabInstance lab = await Load(h, CombatLab.ElevatedLayoutIndex, new AbilityLoadout(), tick => new ScriptedPad { Attack = tick < 2 });
        AerialTuningPanel panel = lab.Lab.AerialPanel!;
        AerialTuning defaults = lab.World.Resolver.Rules.Aerial;
        panel.ApplyForTest(defaults with { GroundToAirMaxRise = 0.5f, AirPursuitMaxSpeed = 0.0f });
        t.Near(0.5, lab.Player.Aerial.GroundToAirMaxRise, 1e-6, "the actor sees the new cap");
        using var recorder = new CombatRecorder(lab);
        await h.RunTicks(lab.World, 30);
        AbilityExecution jump = recorder.Started.First(s => s.AbilityId == "jump_slash").Execution;
        t.True(jump.Melee!.Pursuit!.RiseMeters <= 0.5f + 1e-4f, $"the jump attack respects the Lab cap ({jump.Melee.Pursuit.RiseMeters:0.00} m)");
        panel.ApplyForTest(defaults with { HoverWindowScale = 99.0f, AirFlinchHop = -3.0f });
        t.Near(AerialTuning.MaxScaleLimit, lab.World.Resolver.Rules.Aerial.HoverWindowScale, 1e-6, "out-of-range values are clamped");
        t.Near(0.0, lab.World.Resolver.Rules.Aerial.AirFlinchHop, 1e-6, "negative hop clamps to 0");
        panel.ApplyForTest(defaults);
        t.Equal(defaults, lab.World.Resolver.Rules.Aerial, "restore defaults");
        t.True(lab.World.Resolver.Rules.HitstopEnabled == false, "other rules untouched");
        await h.Unload(lab);
    }

    private static async Task MonitorAndFeedback(IntegrationHarness h, TestContext t)
    {
        LabInstance lab = await Load(h, CombatLab.FarLayoutIndex, new AbilityLoadout(), tick => JumpAndMash(tick, 30));
        string? comboLine = null;
        string? actionLine = null;
        await Run(h, lab, 60, _ =>
        {
            if (actionLine == null && lab.Player.Movement!.Gravity == GravityPolicy.Suspended)
            {
                PlayerInputMonitorSnapshot snapshot = lab.Context.GetInputMonitorSnapshot();
                comboLine = snapshot.ComboLine;
                actionLine = snapshot.ActionLine;
            }
        });
        t.Require(actionLine != null, "an air swing hung in its no-gravity window");
        t.True(comboLine!.Contains("combo: air 1/3"), comboLine);
        t.True(comboLine.Contains("air budget 1/"), comboLine);
        t.True(actionLine!.Contains("air_slash_a") && actionLine.Contains("gravity Suspended"), actionLine);
        t.True(actionLine.Contains("next Chain@18"), actionLine);
        t.Note($"{comboLine} || {actionLine}");
        await h.Unload(lab);
    }
}
