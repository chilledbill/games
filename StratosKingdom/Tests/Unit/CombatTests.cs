using System.Collections.Generic;
using System.Linq;
using Godot;
using StratosKingdom.Abilities;
using StratosKingdom.Combat;
using StratosKingdom.Core;
using StratosKingdom.InputSystem;
using StratosKingdom.Tests.Framework;

namespace StratosKingdom.Tests.Unit;

/// <summary>
/// Pure Milestone 2 rules: the combo selector (ported reference tests plus the reported
/// T04/T05/T06 sequences on the real data table), counters, damage, overlap and sweep, hit
/// ledger, knockback curves, root motion sampling and the attack buffer.
/// </summary>
public static class CombatTests
{
    private const string TablePath = "res://Data/ComboRules/SoraBaseGround.tres";
    private static readonly ActorId TargetId = new(2);

    public static IEnumerable<UnitTestCase> All()
    {
        yield return new UnitTestCase("CMB-01", "Reference combo.rs tests: table order, finishers, alternation, windows", ReferenceSelectorTests);
        yield return new UnitTestCase("T04-a", "120 u connected chain selects 151 -> 153 -> 155 (real table)", Sequence120);
        yield return new UnitTestCase("T05-a", "250 u connected chain selects 153 -> 151 -> 155 (real table)", Sequence250);
        yield return new UnitTestCase("T06-a", "Ground whiff: count stays 1, 151 <-> 153, no finisher; Combo Master reaches it", WhiffAlternation);
        yield return new UnitTestCase("T09-a", "Boundaries: near inclusive, far exclusive, dot lower-exclusive upper-inclusive, height window", Boundaries);
        yield return new UnitTestCase("T10-a", "Repeated eligible row: later row first, substitute only if needed, fallback stable", RepeatedRow);
        yield return new UnitTestCase("T11-a", "Row with a required ability is rejected with a reason when not equipped", AbilityOff);
        yield return new UnitTestCase("CMB-02", "Counter update: free state, connected, whiff, Combo Master, air, finishers", CounterRules);
        yield return new UnitTestCase("DMG-01", "Damage: stat - defense, clamp, x power and weaknesses, round up, no minimum 1", DamageRules);
        yield return new UnitTestCase("HIT-01", "Overlap tests are strict; sweep adds copies one radius apart", OverlapAndSweep);
        yield return new UnitTestCase("T13-a", "Ledger: once per live attack, re-hit interval, group timer, cleared at attack end", LedgerRules);
        yield return new UnitTestCase("KB-01", "Hit-back 125 u slides ~115 u; launch brakes 0.8 with a 0.1 floor", KnockbackCurves);
        yield return new UnitTestCase("ROOT-01", "Root motion keys sample to per-tick deltas that sum to the total", RootMotionSampling);
        yield return new UnitTestCase("T12-h", "Attack buffer: one slot, replace, actor-time expiry, consumed once", BufferRules);
    }

    // ---- Helpers ----

    private static ComboRowData Row(int id, int kind, int sub, int flags, int motion, float near, float far) =>
        new(id, kind, sub, 0, flags, motion, $"a{motion}", near, far, 100.0f, -300.0f, -2.0f, 2.0f, new StringName());

    private static ComboTargetGeometry Geometry(float distance, float dy = 0.0f, float facingDot = 1.0f) =>
        new(TargetId, distance, dy, 0.0f, 50.0f, facingDot);

    private static ComboSituation Situation(int count, int motion, ComboTargetGeometry? primary, int maxCount = 3, int finishers = 1, IReadOnlySet<StringName>? equipped = null)
    {
        var all = primary is { } target ? new List<ComboTargetGeometry> { target } : new List<ComboTargetGeometry>();
        return new ComboSituation(false, count, finishers, maxCount, motion, primary, all, ActorId.None, equipped ?? new HashSet<StringName>(), 185.0f);
    }

    private static List<ComboRowData> RealTable()
    {
        var table = ResourceLoader.Load<ComboTable>(TablePath, null, ResourceLoader.CacheMode.Ignore);
        return table.Rows.Select(ComboRowData.From).ToList();
    }

    /// <summary>The training dummy as the combo table sees it: radius 40, hurt span 0..183 (middle 91.5, half 91.5).</summary>
    private static ComboTargetGeometry Dummy(float centerDistance) => new(TargetId, centerDistance, 91.5f, 40.0f, 91.5f, 1.0f);

    /// <summary>Runs presses with the real counter rule; returns the motions chosen.</summary>
    private static List<int> RunPresses(List<ComboRowData> rows, IReadOnlyList<ComboTargetGeometry?> targets, bool connect, bool comboMaster = false)
    {
        var state = new ComboState();
        var motions = new List<int>();
        bool fromAttack = false;
        bool previousFinisher = false;
        foreach (ComboTargetGeometry? target in targets)
        {
            (int count, int finishers) = ComboCounter.Next(state, fromAttack, connect, previousFinisher, comboMaster, false, 1);
            ComboChoice choice = ComboResolver.Select(rows, Situation(count, state.CurrentMotion, target, finishers: finishers))!;
            state.Count = count;
            state.Finishers = finishers;
            state.CurrentMotion = choice.Row.Motion;
            motions.Add(choice.Row.Motion);
            fromAttack = !choice.IsFinisher;
            previousFinisher = choice.IsFinisher;
            if (choice.IsFinisher)
            {
                // The finisher has no chain window: the next press starts a new combo.
                state.Clear();
                fromAttack = false;
            }
        }

        return motions;
    }

    // ---- Tests ----

    private static void ReferenceSelectorTests(TestContext t)
    {
        const int finisher = ComboRowData.FlagFinisher;
        var rows = new List<ComboRowData>
        {
            Row(1, 1, 1, finisher, 155, 0, 200),
            Row(2, 1, 3, 0, 151, 0, 200),
            Row(3, 1, 2, 0, 153, 0, 200),
            Row(5, 3, 5, 0, 150, 0, 0),
        };
        t.Equal(151, ComboResolver.Select(rows, Situation(1, 0, Geometry(100)))!.Row.Motion, "in range, count 1: first non-finisher row");
        t.Equal(153, ComboResolver.Select(rows, Situation(2, 151, Geometry(100)))!.Row.Motion, "same motion playing: swap to sub row 3");
        t.Equal(155, ComboResolver.Select(rows, Situation(3, 153, Geometry(100)))!.Row.Motion, "count reached max: finisher row first in the table");
        t.Equal(150, ComboResolver.Select(rows, Situation(1, 0, Geometry(900)))!.Row.Motion, "out of range: condition-only row");
        t.Equal(150, ComboResolver.Select(rows, Situation(1, 0, null))!.Row.Motion, "no target: condition-only row");

        ComboRowData window = Row(1, 1, 1, 0, 1, 0, 200);
        ComboTargetGeometry target = Geometry(50);
        t.True(ComboResolver.InRange(window, target, 0), "plain target in range");
        t.False(ComboResolver.InRange(window, target with { Dy = 400 }, 0), "far above fails the height window");
        ComboRowData front = window with { InnerMin = 0.5f };
        t.False(ComboResolver.InRange(front, target with { FacingDot = -1 }, 0), "behind fails a front-only dot window");
    }

    private static void Sequence120(TestContext t)
    {
        List<ComboRowData> rows = RealTable();
        t.Require(rows.Count >= 4, "real combo table loaded");
        // Connected: the target stays in reach (motion is checked by the integration fixture).
        List<int> motions = RunPresses(rows, new ComboTargetGeometry?[] { Dummy(120), Dummy(120), Dummy(150) }, connect: true);
        t.Equal("151,153,155", string.Join(",", motions), "120 u fixture sequence");
    }

    private static void Sequence250(TestContext t)
    {
        List<ComboRowData> rows = RealTable();
        List<int> motions = RunPresses(rows, new ComboTargetGeometry?[] { Dummy(250), Dummy(285), Dummy(230) }, connect: true);
        t.Equal("153,151,155", string.Join(",", motions), "250 u fixture sequence (second press uses 153's substitute)");
        ComboChoice second = ComboResolver.Select(rows, Situation(2, 153, Dummy(285)))!;
        t.Equal((StringName)"ground_slash_a", second.Row.AbilityId, "at 285 u the 151 row is out of range; 153 is playing, so 151 comes next");
    }

    private static void WhiffAlternation(TestContext t)
    {
        List<ComboRowData> rows = RealTable();
        var noTarget = Enumerable.Repeat<ComboTargetGeometry?>(null, 6).ToList();
        List<int> motions = RunPresses(rows, noTarget, connect: false);
        t.Equal("151,153,151,153,151,153", string.Join(",", motions), "no target: 151 <-> 153 forever");

        var state = new ComboState { Count = 1, Finishers = 1 };
        (int count, _) = ComboCounter.Next(state, fromAttack: true, previousConnected: false, previousWasFinisher: false, comboMaster: false, air: false, maxFinishers: 1);
        t.Equal(1, count, "a ground whiff does not advance the count");

        List<int> withTarget = RunPresses(rows, Enumerable.Repeat<ComboTargetGeometry?>(Dummy(120), 5).ToList(), connect: false);
        t.False(withTarget.Contains(155), $"no finisher from misses alone ({string.Join(",", withTarget)})");

        List<int> master = RunPresses(rows, noTarget.Take(3).ToList(), connect: false, comboMaster: true);
        t.Equal(155, master[2], "Combo Master: whiffs count, the third press is the finisher");
    }

    private static void Boundaries(TestContext t)
    {
        ComboRowData row = Row(2, 1, 2, 0, 151, 100, 200) with { InnerMin = 0.5f, InnerMax = 0.9f, Low = -20, High = -110 };
        var baseTarget = new ComboTargetGeometry(TargetId, 150, 50, 0, 0, 0.7f);
        t.True(ComboResolver.InRange(row, baseTarget with { Distance = 100 }, 0), "gap == near is inside (inclusive)");
        t.False(ComboResolver.InRange(row, baseTarget with { Distance = 200 }, 0), "gap == far is outside (exclusive)");
        t.True(ComboResolver.InRange(row, baseTarget with { Distance = 199.9f }, 0), "just under far is inside");
        t.True(ComboResolver.InRange(row, baseTarget with { Distance = 230, Radius = 40 }, 0), "the target radius is subtracted from the distance");
        t.False(ComboResolver.InRange(row, baseTarget with { FacingDot = 0.5f }, 0), "dot == inner_min is outside (exclusive)");
        t.True(ComboResolver.InRange(row, baseTarget with { FacingDot = 0.9f }, 0), "dot == inner_max is inside (inclusive)");
        // Height, y-up dy with height 0: valid when -110 < -dy <= -20, i.e. 20 <= dy < 110.
        t.True(ComboResolver.InRange(row, baseTarget with { Dy = 20 }, 0), "dy 20: low bound inclusive");
        t.False(ComboResolver.InRange(row, baseTarget with { Dy = 110 }, 0), "dy 110: high bound exclusive");
        t.False(ComboResolver.InRange(row, baseTarget with { Dy = 0 }, 0), "dy 0 below the window");
        t.True(ComboResolver.InRange(row, baseTarget with { Dy = 0, Height = 50 }, 0), "target height widens the window both ways");
        ComboRowData jump = row with { Flags = ComboRowData.FlagJumpAdjust };
        t.True(ComboResolver.InRange(jump, baseTarget with { Dy = 200 }, 185), "jump-adjust raises the high bound by the jump height");
    }

    private static void RepeatedRow(TestContext t)
    {
        var rows = new List<ComboRowData>
        {
            Row(2, 1, 3, 0, 151, 0, 200),
            Row(3, 1, 2, 0, 153, 0, 200),
            Row(4, 1, -1, 0, 157, 0, 200),
            Row(5, 3, 5, 0, 150, 0, 0),
        };
        ComboChoice playing151 = ComboResolver.Select(rows, Situation(2, 151, Geometry(100)))!;
        t.Equal(153, playing151.Row.Motion, "151 playing: the next valid row in table order (153), not a repeat");
        t.Equal(ComboChoiceRoute.TableOrder, playing151.Route, "taken in table order, not as a substitute");

        var onlyOne = new List<ComboRowData> { rows[0], rows[1] with { Near = 500, Far = 600 } };
        ComboChoice substitute = ComboResolver.Select(onlyOne, Situation(2, 151, Geometry(100)))!;
        t.Equal(153, substitute.Row.Motion, "only 151 valid while playing: its sub (153) is used");
        t.Equal(ComboChoiceRoute.SubstituteForRepeat, substitute.Route, "route is the substitute");

        var noSub = new List<ComboRowData> { rows[2], rows[3] };
        ComboChoice fallback = ComboResolver.Select(noSub, Situation(2, 157, Geometry(100)))!;
        t.Equal(150, fallback.Row.Motion, "a repeated row without a sub falls back to row 5");
        ComboChoice again = ComboResolver.Select(noSub, Situation(2, 150, null))!;
        t.Equal(150, again.Row.Motion, "fallback stays stable (self-sub row 5 may repeat)");
    }

    private static void AbilityOff(TestContext t)
    {
        StringName ability = "slapshot";
        var rows = new List<ComboRowData>
        {
            Row(7, 1, -1, 0, 162, 0, 200) with { RequiredAbility = ability },
            Row(5, 3, 5, 0, 151, 0, 0),
        };
        ComboSituation off = Situation(1, 0, Geometry(100));
        t.Equal(151, ComboResolver.Select(rows, off)!.Row.Motion, "not equipped: the row is skipped");
        string? reason = ComboResolver.Miss(rows[0], off);
        t.True(reason != null && reason.Contains("not equipped"), $"reason given: {reason}");
        ComboSituation on = Situation(1, 0, Geometry(100), equipped: new HashSet<StringName> { ability });
        t.Equal(162, ComboResolver.Select(rows, on)!.Row.Motion, "equipped: the row is taken");
    }

    private static void CounterRules(TestContext t)
    {
        var state = new ComboState { Count = 2, Finishers = 1 };
        t.Equal((1, 1), ComboCounter.Next(state, false, true, false, false, false, 1), "from a free state: 1/1");
        t.Equal((3, 1), ComboCounter.Next(state, true, true, false, false, false, 1), "connected swing: +1");
        t.Equal((2, 1), ComboCounter.Next(state, true, false, false, false, false, 1), "ground whiff: unchanged");
        t.Equal((3, 1), ComboCounter.Next(state, true, false, false, true, false, 1), "Combo Master: whiff counts");
        t.Equal((3, 1), ComboCounter.Next(state, true, false, false, false, true, 1), "air whiff counts (REF-OBS)");
        t.Equal((3, 2), ComboCounter.Next(state, true, true, true, false, false, 2), "connected finisher below max finishers: finishers +1");
        t.Equal((3, 1), ComboCounter.Next(state, true, true, true, false, false, 1), "finishers capped at the maximum");
    }

    private static void DamageRules(TestContext t)
    {
        var attacker = new DamageCalculator.Attacker(Strength: 10, Magic: 3);
        t.Equal(10, DamageCalculator.Compute(attacker, new DamageCalculator.Defender(0), 100, DamageStat.Strength), "10 strength, 0 defense, 100%");
        t.Equal(6, DamageCalculator.Compute(attacker, new DamageCalculator.Defender(4), 100, DamageStat.Strength), "minus defense");
        t.Equal(8, DamageCalculator.Compute(attacker, new DamageCalculator.Defender(4), 125, DamageStat.Strength), "6 x 125% = 7.5 rounds up to 8");
        t.Equal(1, DamageCalculator.Compute(attacker, new DamageCalculator.Defender(50), 100, DamageStat.Strength), "base term raised to the attacker minimum 1");
        t.Equal(0, DamageCalculator.Compute(attacker, new DamageCalculator.Defender(0, ElementWeakness: 0), 100, DamageStat.Strength), "0% weakness: 0 damage, no minimum");
        t.Equal(3, DamageCalculator.Compute(attacker, new DamageCalculator.Defender(0), 100, DamageStat.Magic), "magic stat source");
        t.Equal(5, DamageCalculator.Compute(attacker, new DamageCalculator.Defender(0, MaxDamage: 5), 100, DamageStat.Strength), "defender max damage bounds the base term");
    }

    private static void OverlapAndSweep(TestContext t)
    {
        t.True(HitShapeMath.SphereSphere(Vector3.Zero, 1, new Vector3(1.99f, 0, 0), 1), "spheres overlap under r1 + r2");
        t.False(HitShapeMath.SphereSphere(Vector3.Zero, 1, new Vector3(2, 0, 0), 1), "touching is not a hit (strict)");
        Vector3 column = Vector3.Zero;
        t.True(HitShapeMath.SphereColumn(new Vector3(0.69f, 0, 0), 0.3f, column, 0.4f, 1.0f), "beside the column: r + rc");
        t.False(HitShapeMath.SphereColumn(new Vector3(0.72f, 0, 0), 0.3f, column, 0.4f, 1.0f), "beyond r + rc is outside");
        t.False(HitShapeMath.SphereColumn(new Vector3(0, 1.3f, 0), 0.3f, column, 0.4f, 1.0f), "|dy| = r + h is outside");
        t.True(HitShapeMath.SphereColumn(new Vector3(0.45f, 1.15f, 0), 0.3f, column, 0.4f, 1.0f), "past the end: shrunken radius still reaches");
        t.False(HitShapeMath.SphereColumn(new Vector3(0.67f, 1.15f, 0), 0.3f, column, 0.4f, 1.0f), "past the end: rim does not reach as far as beside it");

        var samples = new List<Vector3>();
        HitShapeMath.SweepSamples(null, Vector3.Zero, 0.2f, samples);
        t.Equal(1, samples.Count, "first live tick: no previous centre, one sample");
        samples.Clear();
        HitShapeMath.SweepSamples(new Vector3(0.29f, 0, 0), Vector3.Zero, 0.2f, samples);
        t.Equal(1, samples.Count, "moved under 1.5 r: no copies");
        samples.Clear();
        HitShapeMath.SweepSamples(new Vector3(1.0f, 0, 0), Vector3.Zero, 0.2f, samples);
        t.Equal(5, samples.Count, "1.0 m at r 0.2: copies at 0.2, 0.4, 0.6, 0.8 (remaining 0.2 <= 0.3)");
        t.Near(0.8, samples[^1].X, 1e-5, "last copy one radius apart");
    }

    private static void LedgerRules(TestContext t)
    {
        var attacker = new ActorId(1);
        var swing = new LiveAttackId(attacker, new ExecutionId(4), 0);
        var enemyLedger = new HitLedger(usesGroupTimer: false);
        t.Equal(LedgerOutcome.Effective, enemyLedger.Register(swing, 0x100, 0), "first contact is effective");
        t.True(enemyLedger.IsMarked(swing), "marked after a hit");
        t.Equal(LedgerOutcome.AlreadyHit, enemyLedger.Register(swing, 0x100, 0), "same live attack again: no second hit");
        for (int tick = 0; tick < 100; tick++)
        {
            enemyLedger.Tick();
        }

        t.True(enemyLedger.IsMarked(swing), "interval 0: still marked until the attack ends");
        enemyLedger.ForgetExecution(attacker, new ExecutionId(4));
        t.False(enemyLedger.IsMarked(swing), "attack ended: mark cleared");

        var multi = new LiveAttackId(attacker, new ExecutionId(5), 0);
        enemyLedger.Register(multi, 0x101, 8);
        int ticks = 0;
        while (enemyLedger.IsMarked(multi) && ticks < 50)
        {
            enemyLedger.Tick();
            ticks++;
        }

        t.Equal(8, ticks, "re-hit interval 8: hittable again after 8 ticks");
        t.Equal(LedgerOutcome.Effective, enemyLedger.Register(multi, 0x101, 8), "same group again: effective, consecutive count up");
        t.Equal(1, enemyLedger.ConsecutiveCount, "consecutive count within the group");

        var playerLedger = new HitLedger(usesGroupTimer: true);
        playerLedger.Register(new LiveAttackId(new ActorId(9), new ExecutionId(1), 0), 0x200, 0);
        t.Equal(LedgerOutcome.Ineffective,
            playerLedger.Register(new LiveAttackId(new ActorId(8), new ExecutionId(1), 0), 0x300, 0),
            "player: another group within the 30-tick timer is registered but ineffective");
    }

    private static void KnockbackCurves(TestContext t)
    {
        float total = HitBackPush.TotalUnits(125);
        t.Note($"hit-back 125 u slides {total:0.0} u");
        t.True(total is > 100 and < 125, $"about 0.9 x the distance ({total:0.0})");
        t.Near(12.5, new HitBackPush(125).NextTickUnits(), 1e-4, "first tick distance x 0.1");

        LaunchFlight flight = LaunchFlight.ForKh2(4, 45);
        (float h0, float v0) = flight.NextTick();
        t.Near(45, h0, 1e-4, "first tick at the start speed");
        t.Near(4, v0, 1e-4, "up at the start speed");
        flight.NextTick();
        (float h2, float v2) = flight.NextTick();
        t.Near(36, h2, 1e-3, "30 Hz update: horizontal x 0.8");
        t.Near(4 * 0.8 - 2 * Kh2Units.Gravity, v2, 1e-3, "rising x 0.8 then gravity for two frames");
        for (int tick = 0; tick < 200; tick++)
        {
            flight.NextTick();
        }

        t.Near(4.5, flight.HorizontalSpeed, 1e-3, "horizontal floored at 0.1 x start");
        t.Near(-Kh2Units.FallMax, flight.VerticalSpeed, 1e-3, "fall capped");
    }

    private static void RootMotionSampling(TestContext t)
    {
        float[] samples = MeleeAttackSnapshot.SampleRootMotion(new[] { new Vector2(0, 0), new Vector2(3, 0.15f), new Vector2(10, 1.4f), new Vector2(14, 1.5f) }, 30);
        t.Equal(31, samples.Length, "ticks 0..30");
        t.Near(1.5, samples[^1], 1e-6, "total 1.5 m");
        t.Near(0.05, samples[1], 1e-6, "linear between keys");
        var definition = new MeleeAttackDefinition { RootMotionKeys = new[] { new Vector2(0, 0), new Vector2(10, 1.0f) } };
        MeleeAttackSnapshot snapshot = MeleeAttackSnapshot.From(definition, 20);
        float sum = 0;
        for (int tick = 0; tick < 20; tick++)
        {
            sum += snapshot.RootDeltaAt(tick);
        }

        t.Near(1.0, sum, 1e-5, "per-tick deltas sum to the total");
        t.Near(0.0, snapshot.RootDeltaAt(15), 1e-6, "no motion after the last key");
    }

    private static void BufferRules(TestContext t)
    {
        var buffer = new ActionInputBuffer();
        buffer.Capture("Attack", 10, 3);
        t.True(buffer.HasCommand, "captured");
        buffer.AdvanceActorTick(10);
        buffer.AdvanceActorTick(11);
        t.True(buffer.HasCommand, "still there after 2 of 3 actor ticks");
        buffer.Capture("Attack", 12, 3);
        t.Equal(3, buffer.Command!.RemainingTicks, "a new press replaces (refreshes) the slot, never stacks");
        t.Equal("replaced", buffer.LastOutcome?.Result, "replacement recorded");
        buffer.Consume(13);
        t.False(buffer.HasCommand, "consumed");
        buffer.Consume(13);
        t.True(buffer.LastOutcome?.Result.StartsWith("used") ?? false, "a second consume does nothing");
        buffer.Capture("Attack", 20, 2);
        buffer.AdvanceActorTick(20);
        buffer.AdvanceActorTick(21);
        t.False(buffer.HasCommand, "expired after its lifetime in actor ticks");
        t.Equal("expired", buffer.LastOutcome?.Result, "expiry recorded");
    }
}
