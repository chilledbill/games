using System.Collections.Generic;
using Godot;
using StratosKingdom.Core;

namespace StratosKingdom.Combat;

/// <summary>
/// Per-execution melee runtime state (owned by one <c>AbilityExecution</c>; GAS-Lite §2 "hit
/// records, contact confirmation"). Written by the melee behavior (facing, target) and the
/// <see cref="CombatResolver"/> (contacts); read by the combo selector and the Combat Lab.
/// </summary>
public sealed class MeleeAttackState
{
    public MeleeAttackState(MeleeAttackSnapshot attack, ComboChoice? combo)
    {
        Attack = attack;
        Combo = combo;
        int hitCount = attack.Hits.Count;
        PreviousCenters = new Vector3?[hitCount];
        LastSamples = new List<Vector3>[hitCount];
        Groups = new int[hitCount];
        for (int index = 0; index < hitCount; index++)
        {
            LastSamples[index] = new List<Vector3>();
        }
    }

    public MeleeAttackSnapshot Attack { get; }

    /// <summary>The combo row that started this attack (null when started directly, e.g. by a test).</summary>
    public ComboChoice? Combo { get; }

    public int MotionId => Attack.ReferenceMotionId;

    public bool IsFinisher => Combo?.IsFinisher ?? false;

    /// <summary>The target chosen at activation (may become invalid; never dereferenced without a lookup).</summary>
    public ActorId Target { get; set; } = ActorId.None;

    /// <summary>World-space facing the swing committed to at its start (radians).</summary>
    public float CommittedYaw { get; set; }

    /// <summary>True once any hit of this attack was effective (drives the combo count, REF-EXE "connected").</summary>
    public bool Connected { get; set; }

    public int EffectiveHits { get; set; }

    /// <summary>Contacts registered (effective or not) and contacts refused (wall, ineffective).</summary>
    public int Contacts { get; set; }

    /// <summary>Previous tick's centre of each hit volume while it is live (null = first live tick).</summary>
    internal Vector3?[] PreviousCenters { get; }

    /// <summary>Centres tested on the most recent live tick of each hit (Combat Lab drawing).</summary>
    public List<Vector3>[] LastSamples { get; }

    /// <summary>World tick of <see cref="LastSamples"/>.</summary>
    public int LastSampleWorldTick { get; internal set; } = -1;

    /// <summary>Attack group per hit, assigned on first contact (0 in data = fresh group).</summary>
    internal int[] Groups { get; }
}

/// <summary>Forced hit reaction for a defender (resolver → ASC phase 2 of the next tick).</summary>
public sealed record HitReactionRequest(
    HitReactionKind Kind,
    ActorId Attacker,
    Vector2 PushDirection,
    float KnockbackUnits,
    float LaunchUpSpeed,
    float LaunchHorizontalSpeed,
    int WorldTick)
{
    /// <summary>Strongest-reaction rule for several hits in one tick: launch beats flinch beats push.</summary>
    public int Strength => Kind switch
    {
        HitReactionKind.Launch => 3,
        HitReactionKind.Flinch => 2,
        HitReactionKind.PushOnly => 1,
        _ => 0,
    };
}
