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
/// What gravity did to an actor on its last movement tick (Combat Lab and Input Monitor).
/// </summary>
public enum GravityPolicy
{
    /// <summary>Feet on the floor.</summary>
    Grounded = 0,

    /// <summary>Rising on a jump or attack-hop arc.</summary>
    Rising = 1,

    /// <summary>Falling under KH2 gravity (capped fall speed).</summary>
    Falling = 2,

    /// <summary>An attack's no-gravity window: vertical speed 0, the arc paused (KH2 range 3/24).</summary>
    Suspended = 3,

    /// <summary>Vertical motion supplied by an ability (launch flight).</summary>
    Driven = 4,

    /// <summary>A Lab flyer holding its fixed height (MovementController hover).</summary>
    Hover = 5,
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

    /// <summary>
    /// Driven only: no gravity this tick (KH2 no-gravity window). Vertical speed is 0 and the arc
    /// is paused, so it resumes where it stopped once the window closes.
    /// </summary>
    public bool SuspendGravity { get; init; }

    /// <summary>
    /// Driven only: start a new, non-holdable arc of this height (meters) on this tick: an attack
    /// hop toward a target. Negative = none. The actor becomes airborne while the arc rises.
    /// </summary>
    public float StartArcHeight { get; init; } = -1.0f;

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
