using System.Collections.Generic;
using Godot;
using StratosKingdom.Abilities;
using StratosKingdom.Characters;
using StratosKingdom.Combat;

namespace StratosKingdom.Debug;

/// <summary>One line of the ability readout, with the color it should be drawn in.</summary>
public readonly record struct ReadoutLine(string Text, Color Color);

/// <summary>Everything the ability readout shows, built from read-only state (testable without a window).</summary>
public sealed record AbilityReadoutModel(
    string Title,
    bool IsFinisher,
    string Phase,
    string ComboLine,
    string Reason,
    string? IsolationBanner,
    IReadOnlyList<ReadoutLine> History);

/// <summary>
/// Builds the ability readout from an actor's ASC, combo component and <see cref="AbilityHistory"/>.
/// Works for any ability: melee phases come from its hit windows, anything else shows its timeline
/// tick, and the reason comes from <see cref="AbilitySelectionInfo"/>, which future systems (air rows,
/// magic, guard, Reaction Commands) fill in the same way.
/// </summary>
public static class AbilityReadoutText
{
    public static readonly Color Normal = new(0.92f, 0.95f, 1.0f);
    public static readonly Color Dim = new(0.65f, 0.7f, 0.78f);
    public static readonly Color HitColor = new(0.45f, 1.0f, 0.55f);
    public static readonly Color MissColor = new(0.75f, 0.75f, 0.75f);
    public static readonly Color InterruptColor = new(1.0f, 0.45f, 0.4f);
    public static readonly Color FinisherColor = new(1.0f, 0.78f, 0.25f);

    public static AbilityReadoutModel Build(CombatActor pawn, AbilityHistory? history, int historyLines = 6)
    {
        AbilityExecution? active = pawn.Abilities?.ActiveExecution;
        AbilityExecution? shown = active ?? history?.Latest?.Execution;
        string title = shown == null ? "—" : ShortName(shown.Ability.DisplayName).ToUpperInvariant();
        bool finisher = shown?.Melee?.IsFinisher ?? shown?.Selection?.IsFinisher ?? false;
        string phase = active == null ? (shown == null ? "idle" : "idle (last ability shown)") : Phase(active);

        ComboComponent? combo = pawn.Combo;
        string comboLine = ComboLine(shown?.Selection, combo, active?.Melee != null);
        string reason = shown?.Selection?.Reason ?? (shown == null ? string.Empty : "not chosen by the combo (movement or reaction)");
        string? isolation = combo?.IsolatedAbility is { } isolated
            ? $"ISOLATION TEST: Attack repeats {isolated} | key 0 panel: Return to contextual combat"
            : null;

        var lines = new List<ReadoutLine>();
        if (history != null)
        {
            IReadOnlyList<AbilityHistoryEntry> entries = history.Entries;
            for (int index = entries.Count - 1; index >= 0 && lines.Count < historyLines; index--)
            {
                AbilityHistoryEntry entry = entries[index];
                string badge = entry.IsFinisher ? " [FINISHER]" : string.Empty;
                lines.Add(new ReadoutLine($"t{entry.StartWorldTick,-6} {ShortName(entry.Name)}{badge}  {entry.OutcomeText}", ColorFor(entry)));
            }
        }

        return new AbilityReadoutModel(title, finisher, phase, comboLine, reason, isolation, lines);
    }

    /// <summary>"wind-up 5/8", "SWING 2/4", "recovery 7/18" for attacks; "tick 3/26" otherwise.</summary>
    public static string Phase(AbilityExecution execution)
    {
        int tick = execution.LocalTick;
        int duration = execution.Ability.DurationTicks;
        if (execution.Melee is { Attack.Hits.Count: > 0 } melee)
        {
            int start = melee.Attack.Hits[0].StartTick;
            int end = melee.Attack.Hits[^1].EndTickExclusive;
            if (tick < start)
            {
                return $"wind-up {tick + 1}/{start}";
            }

            if (tick < end)
            {
                return $"SWING {tick - start + 1}/{end - start}";
            }

            return $"recovery {tick - end + 1}/{System.Math.Max(1, duration - end)}";
        }

        return $"tick {tick + 1}/{duration}";
    }

    /// <summary>"Slapshot (ref motion 162, reported)" -> "Slapshot": evidence notes stay in the overlay.</summary>
    public static string ShortName(string displayName)
    {
        int open = displayName.IndexOf(" (", System.StringComparison.Ordinal);
        return open > 0 ? displayName[..open] : displayName;
    }

    private static string ComboLine(AbilitySelectionInfo? selection, ComboComponent? combo, bool attacking)
    {
        if (selection == null || combo == null)
        {
            return combo == null ? string.Empty
                : $"combo: ground {combo.MaxGroundCount} / air {combo.MaxAirCount} steps, {combo.MaxFinishers} finisher(s)";
        }

        if (selection.Isolated)
        {
            return $"isolation run {selection.Step}";
        }

        string finisher = selection.IsFinisher
            ? $"FINISHER {selection.FinisherNumber} of {selection.MaxFinishers}"
            : $"finishers allowed: {selection.MaxFinishers}";
        string state = attacking ? string.Empty : combo.State.AirCarry ? " (air combo continues until landing)" : " (combo over)";
        string domain = selection.Air ? "Air combo step" : "Combo step";
        return $"{domain} {selection.Step} of {selection.MaxSteps} | {finisher}{state}";
    }

    private static Color ColorFor(AbilityHistoryEntry entry) => entry.Outcome switch
    {
        AbilityOutcome.Hit => entry.IsFinisher ? FinisherColor : HitColor,
        AbilityOutcome.Miss => MissColor,
        AbilityOutcome.Interrupted => InterruptColor,
        AbilityOutcome.Running => Normal,
        _ => Dim,
    };
}
