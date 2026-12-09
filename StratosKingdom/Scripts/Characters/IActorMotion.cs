using Godot;

namespace StratosKingdom.Characters;

/// <summary>
/// The narrow movement interface ability behaviors may use. Implemented by
/// <see cref="MovementController"/>, the only writer of body motion. Behaviors submit scoped
/// requests; they never touch the CharacterBody3D.
/// </summary>
public interface IActorMotion
{
    bool IsGrounded { get; }

    /// <summary>Current facing yaw (radians, Godot convention).</summary>
    float FacingYaw { get; }

    /// <summary>Whether a planar move intent counts as "stick moving" for this actor.</summary>
    bool HasMovementIntent(Vector2 moveWorld);

    /// <summary>Scoped motion request for the current tick only.</summary>
    void SubmitMotion(in MotionRequest request);

    /// <summary>A jump action began (button press). Used by the variable-height rule.</summary>
    void OnJumpActionStarted(bool jumpHeldNow);

    /// <summary>The jump's takeoff frame: start the airborne arc.</summary>
    void BeginButtonJump(bool jumpHeldNow);
}
