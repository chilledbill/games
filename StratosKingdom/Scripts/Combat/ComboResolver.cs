using System;
using System.Collections.Generic;
using System.Linq;
using Godot;
using StratosKingdom.Core;

namespace StratosKingdom.Combat;

/// <summary>Immutable copy of a <see cref="ComboRule"/> used by the resolver (live edits never touch a decision in progress).</summary>
public sealed record ComboRowData(
    int RowId,
    int Kind,
    int SubRowId,
    int ComboOffset,
    int Flags,
    int Motion,
    StringName AbilityId,
    float Near,
    float Far,
    float Low,
    float High,
    float InnerMin,
    float InnerMax,
    StringName RequiredAbility)
{
    // Jump / speed fields (KH2 units; reference "Attack movement"). Init-only so older call sites
    // and tests that build rows by position keep working.
    public float Jump { get; init; }

    public float JumpMin { get; init; }

    public float JumpMax { get; init; }

    public float SpeedMin { get; init; }

    public float SpeedMax { get; init; }

    /// <summary>A row that hops toward its target (air rows, the ground-to-air jump attack).</summary>
    public bool IsPursuit => Jump > 0.0f || JumpMax > 0.0f || SpeedMax > 0.0f;

    public const int FlagAir = 0x1;
    public const int FlagJumpAdjust = 0x2;
    public const int FlagFinisher = 0x4;
    public const int FlagLowSubtractsHeight = 0x8;
    public const int FlagHighAddsHeight = 0x10;

    public bool IsFinisher => (Flags & FlagFinisher) != 0;

    public bool IsAir => (Flags & FlagAir) != 0;

    public bool NeedsTarget => Kind is 1 or 2;

    public bool HasRequiredAbility => !RequiredAbility.IsEmpty;

    public static ComboRowData From(ComboRule rule) => new(
        rule.RowId, rule.Kind, rule.SubRowId, rule.ComboOffset, rule.Flags, rule.Motion, rule.AbilityId,
        rule.Near, rule.Far, rule.Low, rule.High, rule.InnerMin, rule.InnerMax, rule.RequiredAbility)
    {
        Jump = rule.Jump,
        JumpMin = rule.JumpMin,
        JumpMax = rule.JumpMax,
        SpeedMin = rule.SpeedMin,
        SpeedMax = rule.SpeedMax,
    };

    public override string ToString() => $"row {RowId} (motion {Motion}, {AbilityId})";
}

/// <summary>
/// A possible target relative to the attacker, in KH2 units and y-up (Godot convention).
/// <see cref="Dy"/> is the target's combo point (middle of its hurt span) minus the attacker's
/// feet; <see cref="Height"/> is half the hurt span (reference <c>TargetInfo::body</c>).
/// </summary>
public readonly record struct ComboTargetGeometry(
    ActorId Id,
    float Distance,
    float Dy,
    float Radius,
    float Height,
    float FacingDot);

/// <summary>Everything one selection needs. Counts are after this press's counter update.</summary>
public sealed record ComboSituation(
    bool Air,
    int Count,
    int Finishers,
    int MaxCount,
    int CurrentMotion,
    ComboTargetGeometry? Primary,
    IReadOnlyList<ComboTargetGeometry> All,
    ActorId Lock,
    IReadOnlySet<StringName> Equipped,
    float JumpHeight)
{
    /// <summary>PORT-ONLY option: locked on, kind-2 rows without a required ability see only the lock.</summary>
    public bool LockFiltersBaseKind2Rows { get; init; }
}

/// <summary>What the resolver chose, the target its range check passed on, and how.</summary>
public sealed record ComboChoice(ComboRowData Row, ComboTargetGeometry? Target, ComboChoiceRoute Route)
{
    public bool IsFinisher => Row.IsFinisher;

    public override string ToString() => $"{Row} via {Route}{(Target is { } target ? $" on {target.Id}" : string.Empty)}";
}

public enum ComboChoiceRoute
{
    /// <summary>The first passing row in table order whose motion was not already playing.</summary>
    TableOrder,

    /// <summary>The anti-repeat substitute (<c>sub</c>) of a passing row whose motion was playing.</summary>
    SubstituteForRepeat,

    /// <summary>Nothing passed: the fallback row (5 ground / 9 air) joined the walk.</summary>
    Fallback,

    /// <summary>Combat Lab isolation test: the row was picked by hand, not by the walk.</summary>
    Isolation,

    /// <summary>A row reached from a state or another button (kind 0): Upper Slash on the action button.</summary>
    Contextual,
}

/// <summary>Per-row explanation for the Combat Lab ("why that attack?").</summary>
public readonly record struct ComboRowVerdict(int RowId, int Motion, bool Passed, string Reason);

/// <summary>
/// The KH2 combo selector, ported from the reference <c>character-core/src/combo.rs</c>
/// (MIT; see THIRD_PARTY_NOTICES.md), which documents it as read from KH2FM's executable
/// (REF-EXE as reported). Pure: no nodes, no randomness, no score. Rules:
/// <list type="number">
/// <item>Row conditions: motion set, required ability equipped, air flag matches, finisher rows
/// need count + offset â‰¥ max, normal rows need finishers â‰¤ 1.</item>
/// <item>Range by kind: 1 primary target, 2 any candidate (the optional port filter narrows base rows
/// to the locked target), 3 conditions only, 0 never directly.</item>
/// <item>Walk passing rows in table order; take the first whose motion is not playing (or whose
/// sub is itself). Remember the first repeated row's sub as the answer if nothing else wins.</item>
/// <item>Nothing at all: the fallback row (5 ground, 9 air) joins the walk in its table place.</item>
/// </list>
/// </summary>
public static class ComboResolver
{
    public const int GroundFallbackRowId = 5;
    public const int AirFallbackRowId = 9;

    /// <summary>Row-level checks that don't depend on a target.</summary>
    public static bool Condition(ComboRowData row, ComboSituation situation)
    {
        if (row.Motion == 0 || (row.HasRequiredAbility && !situation.Equipped.Contains(row.RequiredAbility)))
        {
            return false;
        }

        if (row.IsAir != situation.Air)
        {
            return false;
        }

        return row.IsFinisher
            ? situation.Count + row.ComboOffset >= situation.MaxCount
            : situation.Finishers <= 1;
    }

    /// <summary>Range checks against one target. Near inclusive, far exclusive; height and dot windows as in the reference.</summary>
    public static bool InRange(ComboRowData row, in ComboTargetGeometry target, float jumpHeight) =>
        RangeMiss(row, target, jumpHeight) == null;

    /// <summary>Why one target fails a row's range checks, in words; null when it passes.</summary>
    public static string? RangeMiss(ComboRowData row, in ComboTargetGeometry target, float jumpHeight)
    {
        float gap = target.Distance - target.Radius;
        if (!(row.Near <= gap && gap < row.Far))
        {
            return $"{gap:0} u away (needs {row.Near:0}..{row.Far:0})";
        }

        // Original y-down convention: valid when high' < âˆ’dy â‰¤ low'.
        float dyDown = -target.Dy;
        float low = row.Low;
        float high = row.High;
        if ((row.Flags & ComboRowData.FlagJumpAdjust) != 0)
        {
            high -= jumpHeight;
        }

        low = (row.Flags & ComboRowData.FlagLowSubtractsHeight) != 0 ? low - target.Height : low + target.Height;
        high = (row.Flags & ComboRowData.FlagHighAddsHeight) != 0 ? high + target.Height : high - target.Height;
        if (!(high < dyDown && dyDown <= low))
        {
            return $"{target.Dy:0} u up (needs {-low:0}..{-high:0})";
        }

        if (!(row.InnerMin < target.FacingDot && target.FacingDot <= row.InnerMax))
        {
            float degrees = Mathf.RadToDeg(Mathf.Acos(Mathf.Clamp(target.FacingDot, -1.0f, 1.0f)));
            return $"{degrees:0}Â° from the aim (needs dot {row.InnerMin:0.###}..{row.InnerMax:0.###})";
        }

        return null;
    }

    /// <summary>
    /// The targets a kind-2 row is checked against. KH2: every target near (Checked (data) in the
    /// reference notes). The reference's own lock-only rule for rows without an ability is a port
    /// choice and is applied only when <see cref="ComboSituation.LockFiltersBaseKind2Rows"/> is set.
    /// </summary>
    public static IEnumerable<ComboTargetGeometry> Candidates(ComboRowData row, ComboSituation situation) =>
        situation.All.Where(target =>
            !situation.LockFiltersBaseKind2Rows
            || row.HasRequiredAbility
            || !situation.Lock.IsValid
            || target.Id == situation.Lock);

    /// <summary>Whether a row passes, and the target it passed on (null target for kind 3 without a primary).</summary>
    public static bool Passes(ComboRowData row, ComboSituation situation, out ComboTargetGeometry? target)
    {
        target = null;
        if (!Condition(row, situation))
        {
            return false;
        }

        switch (row.Kind)
        {
            case 1:
                if (situation.Primary is { } primary && InRange(row, primary, situation.JumpHeight))
                {
                    target = primary;
                    return true;
                }

                return false;
            case 2:
                foreach (ComboTargetGeometry candidate in Candidates(row, situation))
                {
                    if (InRange(row, candidate, situation.JumpHeight))
                    {
                        target = candidate;
                        return true;
                    }
                }

                return false;
            case 3:
                target = situation.Primary;
                return true;
            default:
                return false;
        }
    }

    /// <summary>Why a row doesn't pass, in words; null when it does.</summary>
    public static string? Miss(ComboRowData row, ComboSituation situation)
    {
        if (row.Motion == 0)
        {
            return "no motion";
        }

        if (row.HasRequiredAbility && !situation.Equipped.Contains(row.RequiredAbility))
        {
            return $"ability {row.RequiredAbility} not equipped";
        }

        if (row.IsAir != situation.Air)
        {
            return row.IsAir ? "an air row, on the ground" : "a ground row, in the air";
        }

        if (row.IsFinisher && situation.Count + row.ComboOffset < situation.MaxCount)
        {
            return $"a finisher, the combo is at {situation.Count} of {situation.MaxCount}";
        }

        if (!row.IsFinisher && situation.Finishers > 1)
        {
            return "not a finisher, the combo is in its finishers";
        }

        switch (row.Kind)
        {
            case 1:
                if (situation.Primary is not { } primary)
                {
                    return "no primary target";
                }

                string? primaryMiss = RangeMiss(row, primary, situation.JumpHeight);
                return primaryMiss == null ? null : $"primary target {primaryMiss}";
            case 2:
                var misses = new List<string>();
                foreach (ComboTargetGeometry candidate in Candidates(row, situation))
                {
                    string? miss = RangeMiss(row, candidate, situation.JumpHeight);
                    if (miss == null)
                    {
                        return null;
                    }

                    misses.Add($"{candidate.Id} {miss}");
                }

                return misses.Count == 0
                    ? $"no target ({situation.All.Count} in all)"
                    : $"{misses.Count} target(s), none fits: {string.Join("; ", misses.Take(4))}";
            case 3:
                return null;
            default:
                return "reached only by id (sub or fallback)";
        }
    }

    /// <summary>
    /// Picks the next attack (reference <c>select</c>, b48 walk). Returns null only for a table
    /// with no passing row and no fallback row.
    /// </summary>
    public static ComboChoice? Select(IReadOnlyList<ComboRowData> rows, ComboSituation situation)
    {
        var valid = new List<ComboChoice>();
        foreach (ComboRowData row in rows)
        {
            if (Passes(row, situation, out ComboTargetGeometry? target))
            {
                valid.Add(new ComboChoice(row, target, ComboChoiceRoute.TableOrder));
            }
        }

        ComboChoice? chosen = Walk(rows, valid, situation);
        if (chosen != null)
        {
            return chosen;
        }

        int fallbackId = situation.Air ? AirFallbackRowId : GroundFallbackRowId;
        int fallbackIndex = IndexOf(rows, fallbackId);
        if (fallbackIndex < 0)
        {
            // A table without the default rows (test fixtures): repeat the first passing row.
            return valid.FirstOrDefault();
        }

        // The fallback row joins the marked rows at its table place and the walk runs again.
        int fallbackInsertionIndex = valid.Count(choice => IndexOf(rows, choice.Row.RowId) < fallbackIndex);
        valid.Insert(fallbackInsertionIndex, new ComboChoice(rows[fallbackIndex], situation.Primary, ComboChoiceRoute.Fallback));
        return Walk(rows, valid, situation);
    }

    /// <summary>One verdict per row, in table order (Combat Lab explanation).</summary>
    public static List<ComboRowVerdict> Explain(IReadOnlyList<ComboRowData> rows, ComboSituation situation)
    {
        var verdicts = new List<ComboRowVerdict>(rows.Count);
        foreach (ComboRowData row in rows)
        {
            string? miss = Miss(row, situation);
            string reason = miss ?? (row.Motion == situation.CurrentMotion && row.SubRowId != row.RowId
                ? "passes, but its motion is playing (anti-repeat)"
                : "passes");
            verdicts.Add(new ComboRowVerdict(row.RowId, row.Motion, miss == null, reason));
        }

        return verdicts;
    }

    private static ComboChoice? Walk(IReadOnlyList<ComboRowData> rows, List<ComboChoice> valid, ComboSituation situation)
    {
        ComboChoice? alternate = null;
        foreach (ComboChoice choice in valid)
        {
            if (choice.Row.SubRowId == choice.Row.RowId || choice.Row.Motion != situation.CurrentMotion)
            {
                return choice;
            }

            if (alternate == null && choice.Row.SubRowId >= 0)
            {
                int subIndex = IndexOf(rows, choice.Row.SubRowId);
                if (subIndex >= 0)
                {
                    alternate = new ComboChoice(rows[subIndex], choice.Target, ComboChoiceRoute.SubstituteForRepeat);
                }
            }
        }

        return alternate;
    }

    private static int IndexOf(IReadOnlyList<ComboRowData> rows, int rowId)
    {
        for (int index = 0; index < rows.Count; index++)
        {
            if (rows[index].RowId == rowId)
            {
                return index;
            }
        }

        return -1;
    }
}

/// <summary>Per-actor combo counters (reference convention: the first step is count 1).</summary>
public sealed class ComboState
{
    public int Count { get; set; }

    public int Finishers { get; set; }

    /// <summary>Reference motion of the attack this state belongs to (0 = none).</summary>
    public int CurrentMotion { get; set; }

    /// <summary>Effective hits landed since the combo began (display only).</summary>
    public int HitsThisCombo { get; set; }

    /// <summary>Attacks started in this combo (display only).</summary>
    public int StepsThisCombo { get; set; }

    /// <summary>
    /// An air swing ended in the air: the air combo goes on through the fall (the next press counts
    /// on from it) until landing. Reference port behavior, inferred from KH2's table (air rows queue
    /// the fall); prevents a press after each swing from restarting the count. DecisionLog D-028.
    /// </summary>
    public bool AirCarry { get; set; }

    /// <summary>The carried air swing was a finisher (after the last one nothing starts until landing).</summary>
    public bool AirCarryFinisher { get; set; }

    /// <summary>Whether the combo in progress is in the air.</summary>
    public bool Air { get; set; }

    public void Clear()
    {
        AirCarry = false;
        AirCarryFinisher = false;
        Air = false;
        Count = 0;
        Finishers = 0;
        CurrentMotion = 0;
        HitsThisCombo = 0;
        StepsThisCombo = 0;
    }
}

/// <summary>The counter update that runs before each selection (reference "Combo selection", step 1).</summary>
public static class ComboCounter
{
    /// <summary>
    /// <list type="bullet">
    /// <item>From a non-attack state: count 1, finishers 1.</item>
    /// <item>From an attack whose swing connected: count + 1; from a finisher that connected, finishers + 1 while below the maximum.</item>
    /// <item>Ground whiffs do not advance the count (REF-EXE); Combo Master makes them count; air whiffs advance it (REF-OBS, Milestone 4).</item>
    /// </list>
    /// </summary>
    public static (int Count, int Finishers) Next(
        ComboState state,
        bool fromAttack,
        bool previousConnected,
        bool previousWasFinisher,
        bool comboMaster,
        bool air,
        int maxFinishers)
    {
        if (!fromAttack)
        {
            return (1, 1);
        }

        bool counts = previousConnected || comboMaster || air;
        int count = state.Count + (counts ? 1 : 0);
        int finishers = state.Finishers;
        if (previousWasFinisher && counts && finishers < maxFinishers)
        {
            finishers++;
        }

        return (Math.Max(1, count), Math.Max(1, finishers));
    }
}
