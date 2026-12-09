using System.Collections.Generic;
using System.Linq;
using Godot;
using StratosKingdom.Characters;
using StratosKingdom.Combat;
using StratosKingdom.Core;
using StratosKingdom.Tests.Framework;

namespace StratosKingdom.Tests.Unit;

/// <summary>
/// Milestone 4, pure: air combo lengths (Air Combo Plus / Negative Combo), T07's whiffed air chain
/// on the real tables (air whiffs advance the count), the elevation windows that send a target to
/// the ground rows, the jump attack or the air rows, and the movement model's gravity policies
/// (suspended arc, attack hop, flyer hover).
/// </summary>
public static class AerialTests
{
    private const string GroundTable = "res://Data/ComboRules/SoraBaseGround.tres";
    private const string AirTable = "res://Data/ComboRules/SoraBaseAir.tres";
    private static readonly ActorId Front = new(2);

    public static IEnumerable<UnitTestCase> All()
    {
        yield return new UnitTestCase("M4-01", "Air Combo Plus / Negative Combo change the air length only as specified", AirLengths);
        yield return new UnitTestCase("T07-a", "Air whiff (real tables): 181 -> 182 -> 183, then nothing; Air Combo Plus / Negative / Finishing Plus", AirWhiffChain);
        yield return new UnitTestCase("M4-02", "Elevation: ground rows for a standing foe, the jump attack for one 1.1 m+ up, air rows in the air", ElevationRows);
        yield return new UnitTestCase("M4-03", "Gravity policies: suspended arc keeps height and time; attack hop rises; flyer hover", GravityPolicies);
        yield return new UnitTestCase("M4-04", "Air attack data: no-gravity windows, Lab scale, airborne requirement", AirAttackData);
    }

    private static List<ComboRowData> Rows() =>
        ResourceLoader.Load<ComboTable>(GroundTable, null, ResourceLoader.CacheMode.Ignore).Rows
            .Concat(ResourceLoader.Load<ComboTable>(AirTable, null, ResourceLoader.CacheMode.Ignore).Rows)
            .Select(ComboRowData.From).ToList();

    private static ComboSituation Situation(bool air, int count, int finishers, int maxCount, int motion, ComboTargetGeometry? primary,
        IEnumerable<StringName>? equipped = null) =>
        new(air, count, finishers, maxCount, motion, primary, primary is { } p ? new[] { p } : System.Array.Empty<ComboTargetGeometry>(),
            ActorId.None, new HashSet<StringName>(equipped ?? Enumerable.Empty<StringName>()), 185.0f);

    private static void AirLengths(TestContext t)
    {
        t.Equal(3, new AbilityLoadout().AirMaxCount, "base air combo: 3");
        t.Equal(4, new AbilityLoadout { AirComboPlus = 1 }.AirMaxCount, "Air Combo Plus: 4");
        t.Equal(3, new AbilityLoadout { AirComboPlus = 1 }.GroundMaxCount, "Air Combo Plus leaves the ground combo at 3");
        t.Equal(4, new AbilityLoadout { ComboPlus = 1 }.GroundMaxCount, "Combo Plus: ground 4");
        t.Equal(3, new AbilityLoadout { ComboPlus = 1 }.AirMaxCount, "Combo Plus leaves the air combo at 3");
        t.Equal(2, new AbilityLoadout { NegativeCombo = true }.AirMaxCount, "Negative Combo: air 2");
        t.Equal(2, new AbilityLoadout { NegativeCombo = true }.GroundMaxCount, "Negative Combo: ground 2 too");
        t.Equal(5, new AbilityLoadout { AirComboPlus = 3, NegativeCombo = true }.AirMaxCount, "3 Air Combo Plus with Negative: 5");
    }

    /// <summary>Presses in the air with nothing in reach, the real counter and selector; stops at the combo's end.</summary>
    private static List<int> AirWhiff(AbilityLoadout loadout, int presses)
    {
        List<ComboRowData> rows = Rows();
        var state = new ComboState();
        var motions = new List<int>();
        bool fromAttack = false;
        bool previousFinisher = false;
        for (int press = 0; press < presses; press++)
        {
            (int count, int finishers) = ComboCounter.Next(state, fromAttack, false, previousFinisher, false, true, loadout.MaxFinishers);
            if (previousFinisher && finishers <= state.Finishers)
            {
                break; // COMBO_COMPLETE: nothing until landing
            }

            ComboChoice choice = ComboResolver.Select(rows, Situation(true, count, finishers, loadout.AirMaxCount, state.CurrentMotion, null))!;
            state.Count = count;
            state.Finishers = finishers;
            state.CurrentMotion = choice.Row.Motion;
            motions.Add(choice.Row.Motion);
            fromAttack = true;
            previousFinisher = choice.IsFinisher;
        }

        return motions;
    }

    private static void AirWhiffChain(TestContext t)
    {
        string Seq(AbilityLoadout loadout) => string.Join(",", AirWhiff(loadout, 12));
        t.Equal("181,182,183", Seq(new AbilityLoadout()), "whiffed air chain ends in its finisher (reported 181 -> 182 -> 183)");
        t.Equal("181,182,181,183", Seq(new AbilityLoadout { AirComboPlus = 1 }), "Air Combo Plus: one more air swing");
        t.Equal("181,183", Seq(new AbilityLoadout { NegativeCombo = true }), "Negative Combo: one fewer");
        t.Equal("181,182,183,183", Seq(new AbilityLoadout { FinishingPlus = 1 }), "Finishing Plus: a second air finisher (air whiffs count)");
        t.Equal("181,182,183", Seq(new AbilityLoadout { ComboMaster = true }), "Combo Master changes nothing in the air (whiffs already count)");
    }

    private static void ElevationRows(TestContext t)
    {
        List<ComboRowData> rows = Rows();
        // Dummy proportions: radius 40, half height 91.5 (KH2 units).
        ComboTargetGeometry At(float distance, float bottomUp) => new(Front, distance, bottomUp + 91.5f, 40.0f, 91.5f, 1.0f);
        int Ground(ComboTargetGeometry target) => ComboResolver.Select(rows, Situation(false, 1, 1, 3, 0, target))!.Row.Motion;
        int Air(ComboTargetGeometry target) => ComboResolver.Select(rows, Situation(true, 1, 1, 3, 0, target))!.Row.Motion;

        t.Equal(151, Ground(At(120, 0)), "standing foe 120 u ahead: ground swing 151");
        t.Equal(151, Ground(At(120, 100)), "foe 1.0 m up (span still overlaps 20..110): ground swing");
        t.Equal(901, Ground(At(120, 110)), "foe 1.1 m up: the jump attack (near inclusive height edge)");
        t.Equal(901, Ground(At(120, 300)), "foe 3 m up: the jump attack");
        t.Equal(151, Ground(At(300, 200)), "foe 2 m up but 2.6 m+ gap: out of the jump row's reach, ground fallback");
        t.Equal(181, Air(At(120, 0)), "in the air, a foe at the feet' level: air row 21 (181)");
        t.Equal(181, Air(At(500, 0)), "in the air, a foe 4.6 m gap: nothing in reach, air fallback 181");
        string jumpMiss = ComboResolver.Miss(rows.First(row => row.RowId == 13), Situation(false, 1, 1, 3, 0, At(120, 50)))!;
        t.True(jumpMiss.Contains("up"), $"jump row explains the height miss: {jumpMiss}");
        t.True(rows.First(row => row.RowId == 13).IsPursuit && rows.First(row => row.RowId == 21).IsPursuit, "jump and air rows carry pursuit fields");
        t.False(rows.First(row => row.RowId == 9).IsPursuit, "air fallback has no pursuit (no target: no chase)");
    }

    private static void GravityPolicies(TestContext t)
    {
        var model = new LocomotionModel(LocomotionConstants.FromParameters(new MovementParameters()));
        model.Reset(0.0f);
        Vector3 Step(MotionRequest request) => model.Step(new LocomotionInput(Vector2.Zero, false, request));
        var owner = new Abilities.ExecutionId(1);

        Vector3 hop = Step(MotionRequest.DrivenPlanar(owner, Vector2.Zero) with { StartArcHeight = 0.6f });
        t.True(model.IsAirborne && model.Arc is { IsRising: true }, "an attack hop makes the actor airborne on a rising arc");
        t.Equal(GravityPolicy.Rising, model.LastGravity, "policy: rising");
        t.True(hop.Y > 0.0f, $"it rises on its first tick ({hop.Y:0.0000} m)");
        for (int tick = 0; tick < 5; tick++)
        {
            Step(MotionRequest.DrivenPlanar(owner, Vector2.Zero));
        }

        float arcTime = model.Arc!.Time;
        float vertical = 0.0f;
        for (int tick = 0; tick < 10; tick++)
        {
            vertical += Step(MotionRequest.DrivenPlanar(owner, Vector2.Zero) with { SuspendGravity = true }).Y;
        }

        t.Near(0.0, vertical, 1e-6, "suspended: no vertical motion for 10 ticks");
        t.Near(arcTime, model.Arc.Time, 1e-6, "suspended: the arc is paused, not restarted");
        t.Equal(GravityPolicy.Suspended, model.LastGravity, "policy: suspended");
        Step(MotionRequest.DrivenPlanar(owner, Vector2.Zero));
        Step(MotionRequest.DrivenPlanar(owner, Vector2.Zero));
        t.True(model.Arc.Time > arcTime, "after the window the arc resumes where it stopped");

        Vector3 hover = model.StepHover(0.03f);
        t.Near(0.03, hover.Y, 1e-6, "hover: moves only by the requested climb");
        t.Equal(GravityPolicy.Hover, model.LastGravity, "policy: hover");
        t.True(model.Arc == null, "hover clears any arc (no gravity)");
    }

    private static void AirAttackData(TestContext t)
    {
        foreach (string id in new[] { "air_slash_a", "air_slash_b", "air_finisher" })
        {
            var ability = ResourceLoader.Load<Abilities.AbilityDefinition>($"res://Data/Abilities/{id}.tres", null, ResourceLoader.CacheMode.Ignore);
            MeleeAttackSnapshot snapshot = MeleeAttackSnapshot.From(ability.Melee!, ability.DurationTicks);
            t.True(ability.RequiredTags.Contains(Abilities.GameplayTags.Airborne), $"{id} needs State.Airborne");
            t.True(snapshot.HasNoGravityWindow, $"{id} has a no-gravity window");
            int start = snapshot.NoGravityStartTick;
            t.True(snapshot.IsGravitySuspended(start) && !snapshot.IsGravitySuspended(snapshot.NoGravityEndTickExclusive), $"{id} window is half-open");
            t.False(snapshot.IsGravitySuspended(start, 0.0f), $"{id}: Lab scale 0 removes the window");
            t.True(snapshot.Hits[0].StartTick >= start && snapshot.Hits[0].EndTickExclusive <= snapshot.NoGravityEndTickExclusive, $"{id}: the blade is live inside the hang");
        }

        var ground = ResourceLoader.Load<Abilities.AbilityDefinition>("res://Data/Abilities/ground_slash_a.tres", null, ResourceLoader.CacheMode.Ignore);
        t.False(MeleeAttackSnapshot.From(ground.Melee!, ground.DurationTicks).HasNoGravityWindow, "ground swings have no no-gravity window");
    }
}
