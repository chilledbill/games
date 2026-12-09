using System;
using System.Collections.Generic;
using StratosKingdom.Abilities;

namespace StratosKingdom.Debug;

/// <summary>How an ability run ended, as the readout shows it.</summary>
public enum AbilityOutcome
{
    Running,
    Hit,
    Miss,
    Done,
    Interrupted,
}

/// <summary>One ability run of one actor (diagnostics only).</summary>
public sealed class AbilityHistoryEntry
{
    public AbilityHistoryEntry(AbilityExecution execution, int worldTick)
    {
        Execution = execution;
        StartWorldTick = worldTick;
    }

    public AbilityExecution Execution { get; }

    public int StartWorldTick { get; }

    public string Name => Execution.Ability.DisplayName;

    public AbilityCategory Category => Execution.Ability.Category;

    public bool IsAttack => Execution.Melee != null;

    public bool IsFinisher => Execution.Melee?.IsFinisher ?? Execution.Selection?.IsFinisher ?? false;

    /// <summary>The ability that replaced this one through a legal cancel or chain window.</summary>
    public string? ChainedInto { get; set; }

    public AbilityOutcome Outcome
    {
        get
        {
            if (Execution.IsActive)
            {
                return AbilityOutcome.Running;
            }

            if (Execution.EndReason is AbilityEndReason.ForcedTransition or AbilityEndReason.Death or AbilityEndReason.Reset)
            {
                return AbilityOutcome.Interrupted;
            }

            if (Execution.Melee is { } melee)
            {
                return melee.Connected ? AbilityOutcome.Hit : AbilityOutcome.Miss;
            }

            return AbilityOutcome.Done;
        }
    }

    /// <summary>"HIT x2", "MISS", "INTERRUPTED (replaced by hit_flinch)", "chained -> Horizontal Slash".</summary>
    public string OutcomeText
    {
        get
        {
            string text = Outcome switch
            {
                AbilityOutcome.Running => "running",
                AbilityOutcome.Hit => $"HIT x{Execution.Melee!.EffectiveHits}",
                AbilityOutcome.Miss => "MISS",
                AbilityOutcome.Interrupted => $"INTERRUPTED ({Execution.EndDetail})",
                _ => "done",
            };

            // An attack that connected before being cut still shows its hits.
            if (Outcome == AbilityOutcome.Interrupted && Execution.Melee is { Connected: true } melee)
            {
                text = $"HIT x{melee.EffectiveHits}, then {text}";
            }

            return ChainedInto != null ? $"{text} -> {ChainedInto}" : text;
        }
    }
}

/// <summary>
/// Recent ability runs of one actor, from the ASC's own start/end events. Generic: every ability
/// the ASC runs (attacks, jumps, reactions, and later air moves, guard, magic, Reaction Commands)
/// lands here; the readout decides what to show. Read-only toward gameplay.
/// </summary>
public sealed class AbilityHistory : IDisposable
{
    private readonly List<AbilityHistoryEntry> _entries = new();
    private readonly Func<int> _worldTick;
    private AbilitySystemComponent? _abilities;

    public AbilityHistory(AbilitySystemComponent abilities, Func<int> worldTick, int capacity = 12)
    {
        _abilities = abilities;
        _worldTick = worldTick;
        Capacity = capacity;
        abilities.ExecutionStarted += OnStarted;
    }

    public int Capacity { get; }

    /// <summary>Oldest first.</summary>
    public IReadOnlyList<AbilityHistoryEntry> Entries => _entries;

    public AbilityHistoryEntry? Latest => _entries.Count > 0 ? _entries[^1] : null;

    public void Clear() => _entries.Clear();

    public void Dispose()
    {
        if (_abilities != null)
        {
            _abilities.ExecutionStarted -= OnStarted;
            _abilities = null;
        }
    }

    private void OnStarted(AbilityExecution execution)
    {
        // The ASC ends the previous execution before it starts the next one: if that happened by a
        // legal cancel or chain, remember what it chained into.
        if (Latest is { } previous && previous.Execution.EndReason == AbilityEndReason.CancelledByNewAction
            && previous.ChainedInto == null)
        {
            previous.ChainedInto = AbilityReadoutText.ShortName(execution.Ability.DisplayName);
        }

        _entries.Add(new AbilityHistoryEntry(execution, execution.StartWorldTick));
        while (_entries.Count > Capacity)
        {
            _entries.RemoveAt(0);
        }
    }
}
