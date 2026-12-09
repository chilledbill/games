using Godot;

namespace StratosKingdom.InputSystem;

/// <summary>
/// Edge and level state of one button for one simulation tick. A press and release that both
/// happen between two ticks produce <c>Pressed = true, Held = false, Released = true</c>, so a
/// very short tap is never lost.
/// </summary>
public readonly record struct ButtonState(bool Pressed, bool Held, bool Released)
{
    public static readonly ButtonState Idle = new(false, false, false);

    /// <summary>Builds edges from the held level of the previous and current tick (scripted input).</summary>
    public static ButtonState FromHeld(bool heldBefore, bool heldNow)
    {
        return new ButtonState(!heldBefore && heldNow, heldNow, heldBefore && !heldNow);
    }

    public override string ToString() => Pressed ? "pressed" : Held ? "held" : Released ? "released" : "-";
}

/// <summary>
/// Everything one command source produced for one simulation tick. Produced by
/// <see cref="ICommandSource"/> (controller, script or AI) and consumed by exactly one actor.
///
/// <see cref="MoveStick"/> and <see cref="LookStick"/> are raw stick space: X right, Y forward/up,
/// magnitude 0..1. <see cref="MoveWorld"/> is the camera-relative planar move intent
/// (X = world x, Y = world z) filled in by the owning <see cref="PlayerContext"/> at the start
/// of the tick using the logical camera yaw snapshot.
/// </summary>
public readonly record struct InputFrame
{
    public Vector2 MoveStick { get; init; }

    public Vector2 LookStick { get; init; }

    /// <summary>When true (test scripts), <see cref="MoveStick"/> is already world-planar.</summary>
    public bool MoveStickIsWorldSpace { get; init; }

    public Vector2 MoveWorld { get; init; }

    public ButtonState Attack { get; init; }

    public ButtonState Jump { get; init; }

    /// <summary>Square / X: contextual action button (guard, dodge, Square moves) in later milestones.</summary>
    public ButtonState Action { get; init; }

    /// <summary>Triangle / Y: Reaction Command button (later milestone).</summary>
    public ButtonState Reaction { get; init; }

    public ButtonState LockOn { get; init; }

    public ButtonState CameraReset { get; init; }

    /// <summary>R2 / RT held: right stick switches target instead of moving the camera.</summary>
    public bool TargetModifierHeld { get; init; }

    public ButtonState TargetSwitchLeft { get; init; }

    public ButtonState TargetSwitchRight { get; init; }

    public static InputFrame Neutral => new();

    /// <summary>
    /// Every button with a short label, in a fixed order (Input Monitor, diagnostics).
    /// The R2/RT target modifier is reported as held-only.
    /// </summary>
    public (string Label, ButtonState State)[] NamedButtons() => new[]
    {
        ("Attack", Attack),
        ("Jump", Jump),
        ("Action", Action),
        ("Reaction", Reaction),
        ("Lock", LockOn),
        ("CamReset", CameraReset),
        ("RT mod", new ButtonState(false, TargetModifierHeld, false)),
        ("Sw L", TargetSwitchLeft),
        ("Sw R", TargetSwitchRight),
    };

    public bool AnyButtonPressed =>
        Attack.Pressed || Jump.Pressed || Action.Pressed || Reaction.Pressed || LockOn.Pressed ||
        CameraReset.Pressed || TargetSwitchLeft.Pressed || TargetSwitchRight.Pressed;
}
