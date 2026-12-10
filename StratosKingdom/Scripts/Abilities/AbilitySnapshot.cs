using System.Collections.Generic;
using System.Linq;
using Godot;
using StratosKingdom.Combat;

namespace StratosKingdom.Abilities;

/// <summary>Runtime window record (Master v2.1 §4.2 contract).</summary>
public readonly record struct ActionWindow(ActionWindowKind Kind, int StartTick, int EndTickExclusive)
{
    public bool Contains(int tick) => tick >= StartTick && tick < EndTickExclusive;

    public override string ToString() => $"{Kind}[{StartTick},{EndTickExclusive})";
}

public readonly record struct ActionEvent(ActionEventKind Kind, int Tick);

/// <summary>
/// Immutable copy of an <see cref="AbilityDefinition"/> taken at activation. The running
/// execution reads only this, so live tuning or a resource reload can never rewrite an action
/// that is already playing (Runtime v0.2 §7).
/// </summary>
public sealed class AbilitySnapshot
{
    private AbilitySnapshot(AbilityDefinition definition)
    {
        Id = definition.Id;
        DisplayName = string.IsNullOrEmpty(definition.DisplayName) ? definition.Id.ToString() : definition.DisplayName;
        Category = definition.Category;
        Behavior = definition.Behavior;
        DurationTicks = System.Math.Max(1, definition.DurationTicks);

        // An open-ended window (-1) is stored as ending with the action.
        Windows = definition.Windows
            .Where(window => window != null)
            .Select(window => new ActionWindow(
                window.Kind,
                window.StartTick,
                window.EndTickExclusive < 0 ? DurationTicks : window.EndTickExclusive))
            .ToArray();
        Events = definition.Events
            .Where(actionEvent => actionEvent != null)
            .Select(actionEvent => new ActionEvent(actionEvent.Kind, actionEvent.Tick))
            .ToArray();
        RequiredTags = definition.RequiredTags.ToArray();
        BlockedTags = definition.BlockedTags.ToArray();
        GrantedTags = definition.GrantedTags.ToArray();
        DistanceMeters = definition.DistanceMeters;
        RiseMeters = definition.RiseMeters;
        GuardHalfAngleDegrees = definition.GuardHalfAngleDegrees;
        RecoveryTicks = System.Math.Max(0, definition.RecoveryTicks);
        Melee = definition.Melee != null ? MeleeAttackSnapshot.From(definition.Melee, DurationTicks) : null;
    }

    public StringName Id { get; }

    public string DisplayName { get; }

    public AbilityCategory Category { get; }

    public AbilityBehaviorKind Behavior { get; }

    public int DurationTicks { get; }

    public IReadOnlyList<ActionWindow> Windows { get; }

    public IReadOnlyList<ActionEvent> Events { get; }

    public IReadOnlyList<StringName> RequiredTags { get; }

    public IReadOnlyList<StringName> BlockedTags { get; }

    public IReadOnlyList<StringName> GrantedTags { get; }

    public float DistanceMeters { get; }
    public float RiseMeters { get; }
    public float GuardHalfAngleDegrees { get; }
    public int RecoveryTicks { get; }

    /// <summary>Melee data copied at activation (null for non-attacks).</summary>
    public MeleeAttackSnapshot? Melee { get; }

    public static AbilitySnapshot From(AbilityDefinition definition) => new(definition);

    public bool IsWindowOpen(ActionWindowKind kind, int tick)
    {
        foreach (ActionWindow window in Windows)
        {
            if (window.Kind == kind && window.Contains(tick))
            {
                return true;
            }
        }

        return false;
    }

    /// <summary>First tick of the given event, or null when the timeline has none.</summary>
    public int? FirstEventTick(ActionEventKind kind)
    {
        int? first = null;
        foreach (ActionEvent actionEvent in Events)
        {
            if (actionEvent.Kind == kind && (first == null || actionEvent.Tick < first))
            {
                first = actionEvent.Tick;
            }
        }

        return first;
    }

    /// <summary>First tick at or after <paramref name="tick"/> where a window of this kind is open (for rejection messages).</summary>
    public int? NextWindowStart(ActionWindowKind kind, int tick)
    {
        int? next = null;
        foreach (ActionWindow window in Windows)
        {
            if (window.Kind != kind || window.EndTickExclusive <= tick)
            {
                continue;
            }

            int start = System.Math.Max(window.StartTick, tick);
            if (next == null || start < next)
            {
                next = start;
            }
        }

        return next;
    }
}
