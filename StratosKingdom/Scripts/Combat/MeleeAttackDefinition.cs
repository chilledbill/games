using System;
using System.Collections.Generic;
using System.Linq;
using Godot;
using StratosKingdom.Core;

namespace StratosKingdom.Combat;

/// <summary>Reusable procedural sword primitives (Master v2.1 §7). Presentation only.</summary>
public enum SwordMotionKind
{
    Vertical = 0,
    Horizontal = 1,
    Thrust = 2,
    Rising = 3,
    Spin = 4,
    Descending = 5,

    /// <summary>Short wrist snap from the shoulder (close-range modifiers such as Slapshot).</summary>
    Snap = 6,

    /// <summary>Low, wide full turn that sweeps every side (crowd finishers).</summary>
    Whirl = 7,

    /// <summary>Vertical somersault cut (air finisher: KH2 "Air V-Rotate" family).</summary>
    Flip = 8,

    /// <summary>Upward launching cut from a low crouch (Upper Slash).</summary>
    Launcher = 9,


    /// <summary>Leaping diagonal cut that carries the attacker up (ground-to-air jump attack).</summary>
    Leap = 10,
    Counterguard = 11,
}

/// <summary>
/// Melee data attached to an attack ability: authored root displacement and hit events
/// (Master v2.1 §7 <c>MotionProfile</c> + <c>HitDefinition</c>). Shared and read-only; the
/// ASC copies it into a <see cref="MeleeAttackSnapshot"/> at activation.
/// </summary>
[GlobalClass]
public partial class MeleeAttackDefinition : Resource
{
    /// <summary>Reference motion id (e.g. 151). Drives the combo anti-repeat rule.</summary>
    [Export]
    public int ReferenceMotionId { get; set; }

    /// <summary>
    /// Cumulative forward root displacement: (local tick, meters along the attack facing).
    /// Linear between keys, clamped outside. Movement per tick k = sample(k + 1) − sample(k).
    /// </summary>
    [Export]
    public Vector2[] RootMotionKeys { get; set; } = Array.Empty<Vector2>();

    [Export]
    public Godot.Collections.Array<HitDefinition> Hits { get; set; } = new();

    [Export]
    public SwordMotionKind SwordMotion { get; set; } = SwordMotionKind.Vertical;

    /// <summary>
    /// Air attacks: half-open window [start, end) of local ticks with no gravity (KH2 motion range
    /// 3/24): the attacker hangs, its arc paused. End &lt;= start = none (ground attacks).
    /// </summary>
    [Export]
    public int NoGravityStartTick { get; set; }

    [Export]
    public int NoGravityEndTickExclusive { get; set; }

    [Export]
    public EvidenceLabel Evidence { get; set; } = EvidenceLabel.Provisional;

    [Export(PropertyHint.MultilineText)]
    public string EvidenceNotes { get; set; } = string.Empty;
}

/// <summary>Immutable runtime copy of one <see cref="HitDefinition"/>.</summary>
public sealed record HitSnapshot(
    int Index,
    StringName HitId,
    int StartTick,
    int EndTickExclusive,
    float Radius,
    IReadOnlyList<Vector3> PathPoints,
    int Power,
    DamageStat Stat,
    HitReactionKind Reaction,
    float KnockbackUnits,
    float LaunchUpSpeed,
    float LaunchHorizontalSpeed,
    int RehitIntervalTicks,
    int AttackGroup,
    int HitstopTicks,
    bool RequiresLineOfSight, bool PiercesGuard = false)
{
    public bool IsLive(int localTick) => localTick >= StartTick && localTick < EndTickExclusive;

    /// <summary>Actor-local centre of the volume at a local tick inside the window (even sampling of the path).</summary>
    public Vector3 LocalCenter(int localTick)
    {
        if (PathPoints.Count == 0)
        {
            return Vector3.Zero;
        }

        if (PathPoints.Count == 1)
        {
            return PathPoints[0];
        }

        int span = Math.Max(1, EndTickExclusive - StartTick - 1);
        float u = Mathf.Clamp((localTick - StartTick) / (float)span, 0.0f, 1.0f);
        float scaled = u * (PathPoints.Count - 1);
        int segment = Math.Min((int)scaled, PathPoints.Count - 2);
        return PathPoints[segment].Lerp(PathPoints[segment + 1], scaled - segment);
    }
}

/// <summary>Immutable runtime copy of a <see cref="MeleeAttackDefinition"/>, with root motion pre-sampled per tick.</summary>
public sealed class MeleeAttackSnapshot
{
    private readonly float[] _cumulativeForward;

    private MeleeAttackSnapshot(MeleeAttackDefinition definition, int durationTicks)
    {
        ReferenceMotionId = definition.ReferenceMotionId;
        SwordMotion = definition.SwordMotion;
        NoGravityStartTick = definition.NoGravityStartTick;
        NoGravityEndTickExclusive = definition.NoGravityEndTickExclusive;
        Hits = definition.Hits
            .Where(hit => hit != null)
            .Select((hit, index) => new HitSnapshot(
                index, hit.HitId, hit.StartTick, hit.EndTickExclusive, hit.Radius, hit.PathPoints.ToArray(),
                hit.Power, hit.Stat, hit.Reaction, hit.KnockbackUnits, hit.LaunchUpSpeed, hit.LaunchHorizontalSpeed,
                hit.RehitIntervalTicks, hit.AttackGroup, hit.HitstopTicks, hit.RequiresLineOfSight, hit.PiercesGuard))
            .ToArray();
        _cumulativeForward = SampleRootMotion(definition.RootMotionKeys, durationTicks);
    }

    public int ReferenceMotionId { get; }

    public SwordMotionKind SwordMotion { get; }

    public int NoGravityStartTick { get; }

    public int NoGravityEndTickExclusive { get; }

    public bool HasNoGravityWindow => NoGravityEndTickExclusive > NoGravityStartTick;

    /// <summary>
    /// Whether gravity is off at <paramref name="localTick"/>. <paramref name="scale"/> stretches the
    /// window's length from its start (Lab tuning; 1 = authored, 0 = no window).
    /// </summary>
    public bool IsGravitySuspended(int localTick, float scale = 1.0f)
    {
        if (!HasNoGravityWindow || scale <= 0.0f)
        {
            return false;
        }

        int length = Mathf.RoundToInt((NoGravityEndTickExclusive - NoGravityStartTick) * scale);
        return localTick >= NoGravityStartTick && localTick < NoGravityStartTick + length;
    }

    public IReadOnlyList<HitSnapshot> Hits { get; }

    /// <summary>Total authored forward displacement in meters.</summary>
    public float TotalRootDistance => _cumulativeForward[^1];

    public static MeleeAttackSnapshot From(MeleeAttackDefinition definition, int durationTicks) => new(definition, durationTicks);

    /// <summary>Forward meters to move during local tick <paramref name="localTick"/> (next sample − current).</summary>
    public float RootDeltaAt(int localTick)
    {
        if (localTick < 0 || localTick + 1 >= _cumulativeForward.Length)
        {
            return 0.0f;
        }

        return _cumulativeForward[localTick + 1] - _cumulativeForward[localTick];
    }

    public float CumulativeRootAt(int localTick) =>
        _cumulativeForward[Math.Clamp(localTick, 0, _cumulativeForward.Length - 1)];

    /// <summary>Samples the keys at ticks 0..duration (inclusive). Pure; exposed for tests.</summary>
    public static float[] SampleRootMotion(IReadOnlyList<Vector2> keys, int durationTicks)
    {
        var samples = new float[Math.Max(1, durationTicks) + 1];
        if (keys.Count == 0)
        {
            return samples;
        }

        Vector2[] sorted = keys.OrderBy(key => key.X).ToArray();
        for (int tick = 0; tick < samples.Length; tick++)
        {
            samples[tick] = Evaluate(sorted, tick);
        }

        return samples;
    }

    private static float Evaluate(Vector2[] keys, float tick)
    {
        if (tick <= keys[0].X)
        {
            return keys[0].Y;
        }

        for (int index = 1; index < keys.Length; index++)
        {
            if (tick <= keys[index].X)
            {
                float span = keys[index].X - keys[index - 1].X;
                float t = span <= 0.0f ? 1.0f : (tick - keys[index - 1].X) / span;
                return Mathf.Lerp(keys[index - 1].Y, keys[index].Y, t);
            }
        }

        return keys[^1].Y;
    }
}
