using StratosKingdom.Abilities;

namespace StratosKingdom.Characters;

/// <summary>How the horizontal channel moves while a request is active.</summary>
public enum HorizontalMotionPolicy
{
    /// <summary>Normal stick locomotion (ground) or air steering (airborne).</summary>
    Locomotion = 0,

    /// <summary>Horizontal velocity is zero (KH2 landing hold).</summary>
    Hold = 1,
}

/// <summary>
/// A scoped motion request submitted by an ability execution for the current tick only
/// (Runtime v0.2 §4: abilities never write the body; MovementController is the sole writer).
/// When no request is submitted, the movement controller applies normal locomotion.
/// Root-motion displacement curves join this request in Milestone 2.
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

    public static MotionRequest Locomotion(ExecutionId owner, bool allowTurning) =>
        new(owner, HorizontalMotionPolicy.Locomotion, allowTurning, Priority: 10);

    public static MotionRequest Hold(ExecutionId owner) =>
        new(owner, HorizontalMotionPolicy.Hold, AllowTurning: false, Priority: 10);
}
