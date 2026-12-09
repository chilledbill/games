namespace StratosKingdom.Core;

/// <summary>
/// Stable runtime identity of a combat actor, assigned by <see cref="CombatWorld"/> on
/// registration. IDs are never reused within one world, so a stale ID cannot silently refer to
/// a different actor (Runtime v0.2 §6). Authored ability IDs are separate StringNames.
/// </summary>
public readonly record struct ActorId(int Value)
{
    public static readonly ActorId None = new(0);

    public bool IsValid => Value > 0;

    public override string ToString() => IsValid ? $"A{Value}" : "none";
}

/// <summary>Team used to decide who can target whom. Friendly fire rules come later.</summary>
public enum ActorTeam
{
    Player = 0,
    Enemy = 1,
    Neutral = 2,
}
