namespace StratosKingdom.InputSystem;

/// <summary>
/// Produces one <see cref="InputFrame"/> per simulation tick. Implemented by the per-device
/// <see cref="PlayerInputSource"/>, by <see cref="ScriptedCommandSource"/> for tests and replays,
/// and later by enemy AI. Sources never touch HP, hitboxes or movement directly.
/// </summary>
public interface ICommandSource
{
    /// <summary>Drains captured edges and samples analog state for the given world tick.</summary>
    InputFrame CaptureFrame(int worldTick);

    /// <summary>Clears held state and pending edges (reset, death, device disconnect).</summary>
    void ClearPendingInput();

    string Describe();
}
