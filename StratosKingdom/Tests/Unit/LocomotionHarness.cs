using Godot;
using StratosKingdom.Characters;

namespace StratosKingdom.Tests.Unit;

/// <summary>
/// Pure locomotion fixture on an infinite flat floor at y = 0, like the reference
/// <c>tests/sim.rs</c> World: grounded when the feet are at or below 0. Reproduces the jump
/// action's takeoff event (tick 4 from the press) without the ASC so the KH2 curve can be
/// checked frame by frame.
/// </summary>
public sealed class LocomotionHarness
{
    public const int TakeoffTick = 4;

    private int _ticksSinceJumpPress = -1;
    private bool _jumpWasHeld;

    public LocomotionHarness(MovementParameters? parameters = null)
    {
        Model = new LocomotionModel(LocomotionConstants.FromParameters(parameters ?? new MovementParameters()));
        Model.Reset(0.0f);
    }

    public LocomotionModel Model { get; }

    public Vector3 Position { get; private set; }

    /// <summary>One tick with held-state input. A fresh jump press on the ground starts a takeoff.</summary>
    public Vector3 Step(Vector2 stick, bool jumpHeld, MotionRequest? request = null)
    {
        bool jumpPressed = jumpHeld && !_jumpWasHeld;
        _jumpWasHeld = jumpHeld;
        if (jumpPressed && !Model.IsAirborne && _ticksSinceJumpPress < 0)
        {
            _ticksSinceJumpPress = 0;
            Model.OnJumpActionStarted(jumpHeld);
        }

        if (_ticksSinceJumpPress >= 0 && _ticksSinceJumpPress >= TakeoffTick)
        {
            Model.BeginButtonJump(jumpHeld);
            _ticksSinceJumpPress = -1;
        }
        else if (_ticksSinceJumpPress >= 0)
        {
            _ticksSinceJumpPress++;
        }

        Vector3 displacement = Model.Step(new LocomotionInput(stick, jumpHeld, request ?? MotionRequest.FreeLocomotion));
        Vector3 position = Position + displacement;
        if (position.Y < 0.0f)
        {
            position.Y = 0.0f;
        }

        Position = position;
        Model.ApplyContact(grounded: Position.Y <= 0.0f, hitCeiling: false);
        return displacement;
    }
}
