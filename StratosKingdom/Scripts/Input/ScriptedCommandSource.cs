using System;
using Godot;

namespace StratosKingdom.InputSystem;

/// <summary>
/// Held-level description of one scripted tick. Edges are derived automatically, exactly like
/// the reference simulation tests (<c>Button::from_held</c>).
/// </summary>
public readonly record struct ScriptedPad
{
    public Vector2 Stick { get; init; }

    public Vector2 LookStick { get; init; }

    public bool Attack { get; init; }

    public bool Jump { get; init; }

    public bool Action { get; init; }

    public bool LockOn { get; init; }

    public bool CameraReset { get; init; }

    public bool TargetModifier { get; init; }

    public bool SwitchLeft { get; init; }

    public bool SwitchRight { get; init; }
}

/// <summary>
/// Command source for tests, replays and fixtures. The script is a function from a
/// source-local tick index (0, 1, 2, ...) to a held pad state. The stick is world-planar
/// by default so movement tests do not depend on camera smoothing.
/// </summary>
public sealed class ScriptedCommandSource : ICommandSource
{
    private readonly Func<int, ScriptedPad> _script;
    private ScriptedPad _previous;
    private int _localTick;

    public ScriptedCommandSource(Func<int, ScriptedPad> script, bool stickIsWorldSpace = true)
    {
        _script = script;
        StickIsWorldSpace = stickIsWorldSpace;
    }

    public bool StickIsWorldSpace { get; }

    public int TicksCaptured => _localTick;

    public InputFrame CaptureFrame(int worldTick)
    {
        ScriptedPad now = _script(_localTick);
        _localTick++;
        var frame = new InputFrame
        {
            MoveStick = now.Stick,
            LookStick = now.LookStick,
            MoveStickIsWorldSpace = StickIsWorldSpace,
            Attack = ButtonState.FromHeld(_previous.Attack, now.Attack),
            Jump = ButtonState.FromHeld(_previous.Jump, now.Jump),
            Action = ButtonState.FromHeld(_previous.Action, now.Action),
            LockOn = ButtonState.FromHeld(_previous.LockOn, now.LockOn),
            CameraReset = ButtonState.FromHeld(_previous.CameraReset, now.CameraReset),
            TargetModifierHeld = now.TargetModifier,
            TargetSwitchLeft = ButtonState.FromHeld(_previous.SwitchLeft, now.SwitchLeft),
            TargetSwitchRight = ButtonState.FromHeld(_previous.SwitchRight, now.SwitchRight),
        };
        _previous = now;
        return frame;
    }

    public void ClearPendingInput()
    {
        _previous = default;
    }

    public string Describe() => $"script (tick {_localTick})";
}
