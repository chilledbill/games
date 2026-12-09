using System.Collections.Generic;
using Godot;

namespace StratosKingdom.InputSystem;

/// <summary>
/// Read-only snapshot of one device input source, for the Combat Lab Input Monitor and
/// diagnostics. Produced by <see cref="PlayerInputSource.SampleDiagnostics"/>; never fed back
/// into gameplay. Stick values use gameplay stick space (X right, +Y forward/up).
/// </summary>
public readonly record struct InputDeviceDiagnostics
{
    public int JoypadDevice { get; init; }

    public string JoypadName { get; init; }

    public bool JoypadConnected { get; init; }

    public bool UsesKeyboardAndMouse { get; init; }

    /// <summary>Pad left stick before any dead zone.</summary>
    public Vector2 RawMoveStick { get; init; }

    /// <summary>What gameplay receives (pad after the per-axis dead zone, or keyboard WASD).</summary>
    public Vector2 FilteredMoveStick { get; init; }

    public Vector2 RawLookStick { get; init; }

    /// <summary>What the camera receives before its own half-tilt rule.</summary>
    public Vector2 FilteredLookStick { get; init; }

    public float LeftTrigger { get; init; }

    public float RightTrigger { get; init; }

    public float MoveStickAxisDeadZone { get; init; }

    public float LookStickRadialDeadZone { get; init; }

    /// <summary>Dead zone of the target_modifier action (RT counts as held above it).</summary>
    public float TriggerActionDeadZone { get; init; }

    /// <summary>Input actions currently held on this source (live, between ticks too).</summary>
    public IReadOnlyList<string> HeldActions { get; init; }

    /// <summary>Press/release edges captured since the last tick (non-zero while paused).</summary>
    public int PendingEdgeCount { get; init; }
}
