using Godot;
using StratosKingdom.Abilities;

namespace StratosKingdom.Characters;

/// <summary>How the horizontal channel moves while a request is active.</summary>
public enum HorizontalMotionPolicy
{
    /// <summary>Normal stick locomotion (ground) or air steering (airborne).</summary>
    Locomotion = 0,

    /// <summary>Horizontal velocity is zero (KH2 landing hold).</summary>
    Hold = 1,

    /// <summary>
    /// The ability supplies this tick's displacement (authored root motion, hit-back push,
    /// launch flight). Collision still applies: MoveAndSlide truncates it at walls.
    /// </summary>
    Driven = 2,
}

/// <summary>
/// A scoped motion request submitted by an ability execution for the current tick only
/// (Runtime v0.2 §4: abilities never write the body; MovementController is the sole writer).
/// When no request is submitted, the movement controller applies normal locomotion.
/// </summary>
public readonly record struct MotionRequest(
    ExecutionId Owner,
    HorizontalMotionPolicy Horizontal,
    bool AllowTurning,
    int Priority)
{
    /// <summary>Default when nothing is submitted.</summary>
    public static readonly MotionRequest FreeLocomotion =
        new(ExecutionId.None, HorizontalMotionPolicy.Locomotion, AllowTurning: true, Priority: 0);

    /// <summary>World displacement in meters for a <see cref="HorizontalMotionPolicy.Driven"/> tick.</summary>
    public Vector3 Displacement { get; init; }

    /// <summary>Driven only: true when <see cref="Displacement"/>.Y replaces gravity (launch flight).</summary>
    public bool DriveVertical { get; init; }

    /// <summary>Facing to set this tick (radians), applied before moving. Null keeps the facing.</summary>
    public float? SetFacingYaw { get; init; }

    public static MotionRequest Locomotion(ExecutionId owner, bool allowTurning) =>
        new(owner, HorizontalMotionPolicy.Locomotion, allowTurning, Priority: 10);

    public static MotionRequest Hold(ExecutionId owner) =>
        new(owner, HorizontalMotionPolicy.Hold, AllowTurning: false, Priority: 10);

    /// <summary>Planar displacement authored by the ability; gravity unchanged (ground attacks keep their feet on the floor).</summary>
    public static MotionRequest DrivenPlanar(ExecutionId owner, Vector2 planarMeters, float? setFacingYaw = null) =>
        new(owner, HorizontalMotionPolicy.Driven, AllowTurning: false, Priority: 10)
        {
            Displacement = new Vector3(planarMeters.X, 0.0f, planarMeters.Y),
            SetFacingYaw = setFacingYaw,
        };

    /// <summary>Full 3D displacement (launch flight); vertical replaces gravity this tick.</summary>
    public static MotionRequest Driven3D(ExecutionId owner, Vector3 meters) =>
        new(owner, HorizontalMotionPolicy.Driven, AllowTurning: false, Priority: 10)
        {
            Displacement = meters,
            DriveVertical = true,
        };
}
