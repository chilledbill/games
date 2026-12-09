using System.Collections.Generic;
using System.Linq;
using Godot;
using StratosKingdom.Combat;
using StratosKingdom.Core;
using StratosKingdom.Tests.Framework;

namespace StratosKingdom.Tests.Unit;

/// <summary>
/// Milestone 3 selection rules on the real data table: loadout counts (T08), close / mid / far
/// rows with and without their abilities, the crowd finisher, KH2's kind-2 candidate rule vs the
/// reference's port option, and the per-row explanations.
/// </summary>
public static class Milestone3Tests
{
    private const string TablePath = "res://Data/ComboRules/SoraBaseGround.tres";
    private static readonly ActorId Front = new(2);
    private static readonly ActorId Side = new(3);

    public static IEnumerable<UnitTestCase> All()
    {
        yield return new UnitTestCase("M3-01", "Loadout: Combo Plus, Negative Combo and Finishing Plus change the counts only as specified", LoadoutCounts);
        yield return new UnitTestCase("T08-a", "Connected chains with Combo Plus / Negative / Finishing Plus (real table)", ModifierSequences);
        yield return new UnitTestCase("M3-02", "Distance fixtures: close Slapshot, mid base swings, far Slide Dash; abilities off fall back", DistanceRows);
        yield return new UnitTestCase("M3-03", "Crowd finisher needs a second foe off the aim; single foe keeps the base finisher", CrowdFinisher);
        yield return new UnitTestCase("M3-04", "Kind-2 rows: KH2 every-target rule; reference lock filter only as the port option", Kind2LockRule);
        yield return new UnitTestCase("M3-05", "Explanations name the reason for each skipped row", Explanations);
    }

    private static List<ComboRowData> Rows() =>
        ResourceLoader.Load<ComboTable>(TablePath, null, ResourceLoader.CacheMode.Ignore).Rows.Select(ComboRowData.From).ToList();

    /// <summary>A target as the training dummy measures: radius 40, middle and half span 91.5 (KH2 units).</summary>
    private static ComboTargetGeometry Target(ActorId id, float distance, float facingDot = 1.0f) =>
        new(id, distance, 91.5f, 40.0f, 91.5f, facingDot);

    private static ComboSituation Situation(int count, int finishers, int maxCount, int motion, ComboTargetGeometry? primary,
        IEnumerable<ComboTargetGeometry>? others = null, IEnumerable<StringName>? equipped = null, ActorId? lockId = null, bool portLock = false)
    {
        var all = new List<ComboTargetGeometry>();
        if (primary is { } p)
        {
            all.Add(p);
        }

        all.AddRange(others ?? Enumerable.Empty<ComboTargetGeometry>());
        return new ComboSituation(false, count, finishers, maxCount, motion, primary, all, lockId ?? ActorId.None,
            new HashSet<StringName>(equipped ?? Enumerable.Empty<StringName>()), 185.0f)
        {
            LockFiltersBaseKind2Rows = portLock,
        };
    }

    /// <summary>Connected presses at a fixed distance with the real counter rule; stops when the combo is complete.</summary>
    private static List<int> Chain(AbilityLoadout loadout, float distance, int presses)
    {
        List<ComboRowData> rows = Rows();
        var state = new ComboState();
        var motions = new List<int>();
        bool fromAttack = false;
        bool previousFinisher = false;
        for (int press = 0; press < presses; press++)
        {
            (int count, int finishers) = ComboCounter.Next(state, fromAttack, true, previousFinisher, loadout.ComboMaster, false, loadout.MaxFinishers);
            if (previousFinisher && finishers <= state.Finishers)
            {
                break; // COMBO_COMPLETE (ComboComponent's gate)
            }

            ComboChoice choice = ComboResolver.Select(rows, Situation(count, finishers, loadout.GroundMaxCount, state.CurrentMotion,
                Target(Front, distance), equipped: loadout.Equipped))!;
            state.Count = count;
            state.Finishers = finishers;
            state.CurrentMotion = choice.Row.Motion;
            motions.Add(choice.Row.Motion);
            fromAttack = true;
            previousFinisher = choice.IsFinisher;
        }

        return motions;
    }

    private static void LoadoutCounts(TestContext t)
    {
        var loadout = new AbilityLoadout();
        t.Equal(3, loadout.GroundMaxCount, "base: 3 steps");
        t.Equal(1, loadout.MaxFinishers, "base: 1 finisher");
        loadout.ComboPlus = 2;
        t.Equal(5, loadout.GroundMaxCount, "Combo Plus x2 adds two");
        loadout.NegativeCombo = true;
        t.Equal(4, loadout.GroundMaxCount, "Negative Combo removes one");
        loadout.ComboPlus = 0;
        t.Equal(2, loadout.GroundMaxCount, "Negative alone: 2 steps");
        loadout.FinishingPlus = 1;
        t.Equal(2, loadout.MaxFinishers, "Finishing Plus adds a finisher");
        AbilityLoadout copy = loadout.Copy();
        copy.SetEquipped(AbilityLoadout.Slapshot, true);
        t.False(loadout.IsEquipped(AbilityLoadout.Slapshot), "a copy never changes the original (shared resource stays read-only)");
    }

    private static void ModifierSequences(TestContext t)
    {
        t.Equal("151,153,155", string.Join(",", Chain(new AbilityLoadout(), 120, 6)), "base: three steps, then the combo is complete");
        t.Equal("151,153,151,155", string.Join(",", Chain(new AbilityLoadout { ComboPlus = 1 }, 120, 6)), "Combo Plus: one more normal before the finisher");
        t.Equal("151,155", string.Join(",", Chain(new AbilityLoadout { NegativeCombo = true }, 120, 6)), "Negative Combo: finisher on the second step");
        t.Equal("151,153,155,155", string.Join(",", Chain(new AbilityLoadout { FinishingPlus = 1 }, 120, 6)), "Finishing Plus: a second connected finisher, then complete");
        t.Equal("151,153,155", string.Join(",", Chain(new AbilityLoadout { ComboMaster = true }, 120, 6)), "Combo Master alone adds no step");
    }

    private static void DistanceRows(TestContext t)
    {
        List<ComboRowData> rows = Rows();
        StringName[] both = { AbilityLoadout.Slapshot, AbilityLoadout.SlideDash };
        int Pick(float distance, IEnumerable<StringName>? equipped) =>
            ComboResolver.Select(rows, Situation(1, 1, 3, 0, Target(Front, distance), equipped: equipped))!.Row.Motion;

        t.Equal(162, Pick(90, both), "0.9 m (gap 50): Slapshot");
        t.Equal(151, Pick(90, null), "0.9 m without Slapshot: base 151");
        t.Equal(151, Pick(120, both), "1.2 m (gap 80): outside Slapshot's 0..70, base 151");
        t.Equal(153, Pick(250, both), "2.5 m (gap 210): below Slide Dash's 300, base 153");
        t.Equal(164, Pick(500, both), "5 m (gap 460): Slide Dash");
        t.Equal(151, Pick(500, null), "5 m without Slide Dash: no row in range, fallback row 5 (151)");
        t.Equal(151, Pick(800, both), "8 m (gap 760): beyond Slide Dash's 650, fallback");
    }

    private static void CrowdFinisher(TestContext t)
    {
        List<ComboRowData> rows = Rows();
        int Finisher(IEnumerable<ComboTargetGeometry> others) =>
            ComboResolver.Select(rows, Situation(3, 1, 3, 153, Target(Front, 120), others))!.Row.Motion;

        t.Equal(155, Finisher(Enumerable.Empty<ComboTargetGeometry>()), "one foe: single-target finisher");
        t.Equal(154, Finisher(new[] { Target(Side, 150, -0.15f) }), "a foe beside/behind within 300 u: crowd finisher");
        t.Equal(155, Finisher(new[] { Target(Side, 150, 0.9f) }), "a second foe almost in line with the aim: single finisher");
        t.Equal(155, Finisher(new[] { Target(Side, 400, -0.15f) }), "the second foe too far (gap 360): single finisher");
        ComboChoice normal = ComboResolver.Select(rows, Situation(2, 1, 3, 151, Target(Front, 120), new[] { Target(Side, 150, -0.15f) }))!;
        t.Equal(153, normal.Row.Motion, "before the last step the crowd finisher row is not eligible");
    }

    private static void Kind2LockRule(TestContext t)
    {
        List<ComboRowData> rows = Rows();
        ComboTargetGeometry[] side = { Target(Side, 150, -0.15f) };
        int kh2 = ComboResolver.Select(rows, Situation(3, 1, 3, 153, Target(Front, 120), side, lockId: Front))!.Row.Motion;
        t.Equal(154, kh2, "KH2 rule: locked on, the foe beside still counts (crowd finisher)");
        int port = ComboResolver.Select(rows, Situation(3, 1, 3, 153, Target(Front, 120), side, lockId: Front, portLock: true))!.Row.Motion;
        t.Equal(155, port, "port option: locked on, base kind-2 rows see only the lock (single finisher)");
    }

    private static void Explanations(TestContext t)
    {
        List<ComboRowData> rows = Rows();
        List<ComboRowVerdict> verdicts = ComboResolver.Explain(rows, Situation(1, 1, 3, 0, Target(Front, 500)));
        string Reason(int row) => verdicts.First(verdict => verdict.RowId == row).Reason;
        t.True(Reason(11).Contains("not equipped"), $"Slapshot row: {Reason(11)}");
        t.True(Reason(12).Contains("not equipped"), $"Slide Dash row: {Reason(12)}");
        t.True(Reason(2).Contains("away"), $"151 row says how far: {Reason(2)}");
        t.True(Reason(10).Contains("finisher"), $"crowd finisher row says it is a finisher: {Reason(10)}");
        t.Note(string.Join(" | ", verdicts.Select(verdict => $"row {verdict.RowId}: {verdict.Reason}")));
    }
}
