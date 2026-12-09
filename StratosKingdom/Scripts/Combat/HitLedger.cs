using System;
using System.Collections.Generic;
using StratosKingdom.Abilities;
using StratosKingdom.Core;

namespace StratosKingdom.Combat;

/// <summary>
/// Stable identity of one live attack event: attacker, execution and hit index. Never reused
/// (execution ids are per-ASC and never reused), so a ledger mark can't match a later attack.
/// </summary>
public readonly record struct LiveAttackId(ActorId Attacker, ExecutionId Execution, int HitIndex)
{
    public override string ToString() => $"{Attacker}/{Execution}/h{HitIndex}";
}

/// <summary>Result of registering a contact in a defender's ledger.</summary>
public enum LedgerOutcome
{
    /// <summary>Already marked for this live attack (no re-hit allowed yet): nothing happens.</summary>
    AlreadyHit,

    /// <summary>Registered and effective: damage and reaction apply.</summary>
    Effective,

    /// <summary>Registered but ineffective (another group within the group timer): no effect.</summary>
    Ineffective,
}

/// <summary>
/// Per-defender hit record (reference <c>combat_core::HitRecord</c>, REF-EXE as reported):
/// <list type="bullet">
/// <item>A live attack's mark must be clear before it can hit; marking happens on every registered hit.</item>
/// <item>Effective if it comes from the defender's last group, its group is 0xff, or the group timer is â‰¤ 0.</item>
/// <item>Effective hits count up within the same group, or remember a new group and restart at 0.</item>
/// <item>Defenders with the timer flag (the player in KH2) set the group timer to 30 on each hit.</item>
/// <item>A nonzero re-hit interval clears the mark again after that many ticks.</item>
/// <item>When an attack ends, its mark is cleared everywhere (<see cref="ForgetExecution"/>).</item>
/// </list>
/// Ticks are world ticks (ledger timers are not actor-time; documented in DecisionLog D-016).
/// </summary>
public sealed class HitLedger
{
    public const int AnyGroup = 0xff;
    public const int PlayerGroupTimerTicks = 30;

    private const int MarkUntilExecutionEnds = int.MaxValue;

    private readonly Dictionary<LiveAttackId, int> _marks = new();
    // Collect keys before changing the dictionary during countdown or execution cleanup.
    private readonly List<LiveAttackId> _marksToUpdate = new();

    public HitLedger(bool usesGroupTimer)
    {
        UsesGroupTimer = usesGroupTimer;
    }

    public bool UsesGroupTimer { get; }

    public int LastGroup { get; private set; } = -1;

    /// <summary>Consecutive effective hits from <see cref="LastGroup"/> (0 for the first).</summary>
    public int ConsecutiveCount { get; private set; }

    public int GroupTimer { get; private set; }

    public int MarkCount => _marks.Count;

    /// <summary>True when the live attack may not hit this defender right now.</summary>
    public bool IsMarked(LiveAttackId attack) => _marks.ContainsKey(attack);

    /// <summary>Registers a contact. Call only after <see cref="IsMarked"/> was false (eligibility is checked first).</summary>
    public LedgerOutcome Register(LiveAttackId attack, int group, int rehitIntervalTicks)
    {
        if (_marks.ContainsKey(attack))
        {
            return LedgerOutcome.AlreadyHit;
        }

        bool effective = group == LastGroup || group == AnyGroup || GroupTimer <= 0;
        if (effective)
        {
            if (group == LastGroup)
            {
                ConsecutiveCount++;
            }
            else
            {
                LastGroup = group;
                ConsecutiveCount = 0;
            }

            if (UsesGroupTimer)
            {
                GroupTimer = PlayerGroupTimerTicks;
            }
        }

        // A zero interval keeps the mark until the attack ends; a positive one counts down.
        _marks[attack] = rehitIntervalTicks > 0 ? rehitIntervalTicks : MarkUntilExecutionEnds;
        return effective ? LedgerOutcome.Effective : LedgerOutcome.Ineffective;
    }

    /// <summary>Once per world tick: group timer and re-hit countdowns.</summary>
    public void Tick()
    {
        if (GroupTimer > 0)
        {
            GroupTimer--;
        }

        // Re-hit slots: count down; a slot that runs out clears the mark so the attack can hit again.
        _marksToUpdate.Clear();
        foreach ((LiveAttackId attack, int remaining) in _marks)
        {
            if (remaining != MarkUntilExecutionEnds)
            {
                _marksToUpdate.Add(attack);
            }
        }

        foreach (LiveAttackId attack in _marksToUpdate)
        {
            int remaining = _marks[attack] - 1;
            if (remaining <= 0)
            {
                _marks.Remove(attack);
            }
            else
            {
                _marks[attack] = remaining;
            }
        }
    }

    /// <summary>The attack ended: clear its marks (all hit indices of that execution).</summary>
    public void ForgetExecution(ActorId attacker, ExecutionId execution)
    {
        _marksToUpdate.Clear();
        foreach (LiveAttackId attack in _marks.Keys)
        {
            if (attack.Attacker == attacker && attack.Execution == execution)
            {
                _marksToUpdate.Add(attack);
            }
        }

        foreach (LiveAttackId attack in _marksToUpdate)
        {
            _marks.Remove(attack);
        }
    }

    public void Clear()
    {
        _marks.Clear();
        LastGroup = -1;
        ConsecutiveCount = 0;
        GroupTimer = 0;
    }
}

/// <summary>
/// KH2 damage routine, steps 1â€“4 (reference <c>combat-model.md</c> "Damage pipeline", REF-EXE as
/// reported): stat âˆ’ defense, clamp the base term, multiply by weaknesses and power, round up.
/// No minimum of 1 after weaknesses. Difficulty, boosts and low-HP rules are later milestones.
/// </summary>
public static class DamageCalculator
{
    public readonly record struct Attacker(int Strength, int Magic, int MinStrength = 1, int MaxStrength = 99999);

    public readonly record struct Defender(int Defense, int MinDamage = 1, int MaxDamage = 99999, int ElementWeakness = 100, int GeneralWeakness = 100);

    public static int Compute(in Attacker attacker, in Defender defender, int power, DamageStat stat)
    {
        int statValue = stat switch
        {
            DamageStat.Strength => attacker.Strength,
            DamageStat.Magic => attacker.Magic,
            _ => 0,
        };
        long baseTerm = statValue - defender.Defense;
        baseTerm = Math.Min(baseTerm, Math.Min(attacker.MaxStrength, defender.MaxDamage));
        baseTerm = Math.Max(baseTerm, Math.Max(attacker.MinStrength, defender.MinDamage));
        long numerator = (long)defender.ElementWeakness * defender.GeneralWeakness * power * baseTerm;
        // Each weakness and attack power is a percentage. Round once, after all three factors.
        const int percentageDivisor = 100 * 100 * 100;
        return (int)CeilDivide(numerator, percentageDivisor);
    }

    private static long CeilDivide(long numerator, long denominator)
    {
        if (numerator <= 0)
        {
            return 0;
        }

        return (numerator + denominator - 1) / denominator;
    }
}
