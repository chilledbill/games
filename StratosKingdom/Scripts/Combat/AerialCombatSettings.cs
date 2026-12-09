using Godot;
using StratosKingdom.Core;

namespace StratosKingdom.Combat;

/// <summary>
/// Live aerial combat values (Milestone 4). Immutable: the Combat Lab replaces the whole record.
/// Every value is PROVISIONAL unless noted; none is extracted KH2 data. Per-attack timing stays in
/// the attack resources; these are the caps and shared constants around them.
/// </summary>
public sealed record AerialTuning
{
    // Wide, physically sane limits for the Lab sliders.
    public const float MaxRiseLimit = 10.0f;
    public const float MaxSpeedLimit = 30.0f;
    public const float MaxScaleLimit = 5.0f;
    public const float MaxHopLimit = 5.0f;
    public const float MaxDriftFactorLimit = 1.0f;

    /// <summary>Most an air attack may hop up toward a target, meters.</summary>
    public float AirPursuitMaxRise { get; init; } = 0.6f;

    /// <summary>Fastest planar pursuit of an air attack, meters per second.</summary>
    public float AirPursuitMaxSpeed { get; init; } = 3.6f;

    /// <summary>Most the ground-to-air jump attack may rise, meters.</summary>
    public float GroundToAirMaxRise { get; init; } = 3.0f;

    /// <summary>Fastest planar speed of the ground-to-air jump attack, meters per second.</summary>
    public float GroundToAirMaxSpeed { get; init; } = 4.8f;

    /// <summary>Multiplies each air attack's authored no-gravity window (0 = air swings fall the whole time).</summary>
    public float HoverWindowScale { get; init; } = 1.0f;

    /// <summary>Hop of a defender hit while airborne, meters (reference: 50 units, KH2 air flinch).</summary>
    public float AirFlinchHop { get; init; } = 0.5f;

    /// <summary>Airborne defender's drift per knockback unit (reference sstm hit_back_to_jump 0.048).</summary>
    public float HitBackToJump { get; init; } = 0.048f;

    /// <summary>Multiplies the up speed of every launch (1 = authored values).</summary>
    public float LaunchUpScale { get; init; } = 1.0f;

    /// <summary>Air pursuit speed cap in meters per tick.</summary>
    public float AirPursuitMaxSpeedPerTick => AirPursuitMaxSpeed * Kh2Units.SecondsPerTick;

    public float GroundToAirMaxSpeedPerTick => GroundToAirMaxSpeed * Kh2Units.SecondsPerTick;

    /// <summary>Clamps every field to its Lab range (used on load and import).</summary>
    public AerialTuning Clamped() => this with
    {
        AirPursuitMaxRise = Mathf.Clamp(AirPursuitMaxRise, 0.0f, MaxRiseLimit),
        AirPursuitMaxSpeed = Mathf.Clamp(AirPursuitMaxSpeed, 0.0f, MaxSpeedLimit),
        GroundToAirMaxRise = Mathf.Clamp(GroundToAirMaxRise, 0.0f, MaxRiseLimit),
        GroundToAirMaxSpeed = Mathf.Clamp(GroundToAirMaxSpeed, 0.0f, MaxSpeedLimit),
        HoverWindowScale = Mathf.Clamp(HoverWindowScale, 0.0f, MaxScaleLimit),
        AirFlinchHop = Mathf.Clamp(AirFlinchHop, 0.0f, MaxHopLimit),
        HitBackToJump = Mathf.Clamp(HitBackToJump, 0.0f, MaxDriftFactorLimit),
        LaunchUpScale = Mathf.Clamp(LaunchUpScale, 0.0f, MaxScaleLimit),
    };
}

/// <summary>
/// Authored defaults for <see cref="AerialTuning"/> (Data/Combat/AerialCombat.tres). Shared and
/// read-only; the world keeps the live record.
/// </summary>
[GlobalClass]
public partial class AerialCombatSettings : Resource
{
    [Export] public float AirPursuitMaxRise { get; set; } = 0.6f;
    [Export] public float AirPursuitMaxSpeed { get; set; } = 3.6f;
    [Export] public float GroundToAirMaxRise { get; set; } = 3.0f;
    [Export] public float GroundToAirMaxSpeed { get; set; } = 4.8f;
    [Export] public float HoverWindowScale { get; set; } = 1.0f;
    [Export] public float AirFlinchHop { get; set; } = 0.5f;
    [Export] public float HitBackToJump { get; set; } = 0.048f;
    [Export] public float LaunchUpScale { get; set; } = 1.0f;

    [Export]
    public EvidenceLabel Evidence { get; set; } = EvidenceLabel.Provisional;

    [Export(PropertyHint.MultilineText)]
    public string EvidenceNotes { get; set; } = string.Empty;

    public AerialTuning ToTuning() => new AerialTuning
    {
        AirPursuitMaxRise = AirPursuitMaxRise,
        AirPursuitMaxSpeed = AirPursuitMaxSpeed,
        GroundToAirMaxRise = GroundToAirMaxRise,
        GroundToAirMaxSpeed = GroundToAirMaxSpeed,
        HoverWindowScale = HoverWindowScale,
        AirFlinchHop = AirFlinchHop,
        HitBackToJump = HitBackToJump,
        LaunchUpScale = LaunchUpScale,
    }.Clamped();
}
