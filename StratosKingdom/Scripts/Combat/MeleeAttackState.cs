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

    /// <summary>Air pursuit chosen at activation (null: no hop, no pursuit).</summary>
    public AirPursuit? Pursuit { get; set; }

    /// <summary>Planar pursuit velocity still carried, meters per tick (decays by air drag).</summary>
    public Vector2 PursuitVelocity { get; set; }

    /// <summary>True when the attacker was airborne at the attack's start (or it hopped into the air).</summary>
    public bool Aerial { get; set; }

    /// <summary>Lab scale on the authored no-gravity window (1 = authored).</summary>
    public float HoverWindowScale { get; set; } = 1.0f;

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

/// <summary>
/// The hop and planar chase an air attack (or the ground-to-air jump attack) commits to at its
/// start. Reference "Attack movement" for rows with a jump: height = the target's height
/// difference clamped to the row's window (else its default), planar speed = gap / uptime clamped
/// to the row's speed window. Capped further by <see cref="AerialTuning"/>. No homing: the
/// direction is fixed at the start and collision still stops the body.
/// </summary>
public sealed record AirPursuit(float RiseMeters, Vector2 PlanarVelocityPerTick, bool FromGround, string Reason)
{
    public override string ToString() =>
        $"hop {RiseMeters:0.00} m, chase {PlanarVelocityPerTick.Length() * Kh2Units.TicksPerSecond:0.0} m/s{(FromGround ? " from the ground" : string.Empty)}";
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
    /// <summary>Hop of the air flinch when the defender is airborne, meters (KH2: 50 units).</summary>
    public float AirHopMeters { get; init; } = 0.5f;

    /// <summary>Airborne drift per knockback unit (KH2 sstm hit_back_to_jump, 0.048).</summary>
    public float HitBackToJump { get; init; } = 0.048f;

    /// <summary>Strongest-reaction rule for several hits in one tick: launch beats flinch beats push.</summary>
    public int Strength => Kind switch
    {
        HitReactionKind.Launch => 3,
        HitReactionKind.Flinch => 2,
        HitReactionKind.PushOnly => 1,
        _ => 0,
    };
}
