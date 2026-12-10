using System.Collections.Generic;
using StratosKingdom.InputSystem;

namespace StratosKingdom.Core;

/// <summary>One button edge from the input history: pressed (down) or released (up) on a tick.</summary>
public readonly record struct InputEdgeRecord(int WorldTick, string Button, bool Pressed);

/// <summary>
/// Read-only input state of one player slot for the Input Monitor (see
/// <see cref="PlayerContext.GetInputMonitorSnapshot"/>). <see cref="Device"/> is null when the
/// player is driven by a script or replay.
///
/// Attack buffer (Milestone 2): <see cref="Buffered"/> is the pawn's waiting attack press,
/// <see cref="BufferExpiresAtWorldTick"/> the last world tick it can still start an attack if
/// no hitstop intervenes (expiry counts actor ticks, so hitstop pushes it later), and
/// <see cref="LastBufferOutcome"/> how the previous one ended.
/// </summary>
public sealed record PlayerInputMonitorSnapshot(
    int PlayerIndex,
    string SourceDescription,
    int LastFrameTick,
    InputFrame LastFrame,
    InputDeviceDiagnostics? Device,
    IReadOnlyList<InputEdgeRecord> RecentEdges)
{
    public BufferedCommand? Buffered { get; init; }

    public int? BufferExpiresAtWorldTick { get; init; }

    public BufferOutcome? LastBufferOutcome { get; init; }

    /// <summary>Pawn hitstop ticks remaining (the buffer does not age while frozen).</summary>
    public int PawnHitstopRemaining { get; init; }

    /// <summary>Combo domain, count / length, finishers and the airtime budget (Milestone 4).</summary>
    public string ComboLine { get; init; } = string.Empty;

    /// <summary>Running ability, its tick, gravity policy, and the action windows open now / next.</summary>
    public string DefenseDecision { get; init; } = "";
    public string DefenseWindows { get; init; } = "";
    public string DefensePermissions { get; init; } = "";
    public string ActionLine { get; init; } = string.Empty;

    /// <summary>Upper Slash: ready / waiting / unavailable and why, the buffered action press, the last refusal.</summary>
    public string ActionButtonLine { get; init; } = string.Empty;

    /// <summary>Colour hint for <see cref="ActionButtonLine"/>: the action button's state.</summary>
    public Combat.ActionButtonState? ActionButtonState { get; init; }
}
