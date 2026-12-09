using System.Collections.Generic;
using StratosKingdom.InputSystem;

namespace StratosKingdom.Core;

/// <summary>One button edge from the input history: pressed (down) or released (up) on a tick.</summary>
public readonly record struct InputEdgeRecord(int WorldTick, string Button, bool Pressed);

/// <summary>
/// Read-only input state of one player slot for the Input Monitor (see
/// <see cref="PlayerContext.GetInputMonitorSnapshot"/>). <see cref="Device"/> is null when the
/// player is driven by a script or replay.
/// Milestone 2: add the attack input buffer here (buffered command and its expiry tick).
/// </summary>
public sealed record PlayerInputMonitorSnapshot(
    int PlayerIndex,
    string SourceDescription,
    int LastFrameTick,
    InputFrame LastFrame,
    InputDeviceDiagnostics? Device,
    IReadOnlyList<InputEdgeRecord> RecentEdges);
