namespace StratosKingdom.InputSystem;

/// <summary>A buffered press waiting for a legal window.</summary>
public sealed record BufferedCommand(string Button, int CapturedWorldTick, int LifetimeTicks, int RemainingTicks);

/// <summary>How the last buffered command ended (Input Monitor, trace).</summary>
public readonly record struct BufferOutcome(string Button, int WorldTick, string Result);

/// <summary>
/// Bounded one-slot buffer for one actor's attack press (Master v2.1 T12, Runtime v0.2 §3):
/// <list type="bullet">
/// <item>Holds at most one command; a new press replaces it (mashing can't stack swings).</item>
/// <item>Expiry counts actor ticks: ticks in hitstop don't use it up.</item>
/// <item>A command is consumed at most once; consuming, dropping and expiring are explicit.</item>
/// <item>Cleared on death, on a forced hit reaction and on reset.</item>
/// </list>
/// Lifetime is PROVISIONAL (Docs/DecisionLog D-017).
/// </summary>
public sealed class ActionInputBuffer
{
    public BufferedCommand? Command { get; private set; }

    public BufferOutcome? LastOutcome { get; private set; }

    public bool HasCommand => Command != null;

    /// <summary>Stores a press; tried the same tick by the router.</summary>
    public void Capture(string button, int worldTick, int lifetimeTicks)
    {
        if (Command != null)
        {
            LastOutcome = new BufferOutcome(Command.Button, worldTick, "replaced");
        }

        int lifetime = System.Math.Max(1, lifetimeTicks);
        Command = new BufferedCommand(button, worldTick, lifetime, lifetime);
    }

    public void Consume(int worldTick)
    {
        if (Command == null)
        {
            return;
        }

        LastOutcome = new BufferOutcome(Command.Button, worldTick, $"used after {worldTick - Command.CapturedWorldTick} t");
        Command = null;
    }

    public void Drop(int worldTick, string reason)
    {
        if (Command == null)
        {
            return;
        }

        LastOutcome = new BufferOutcome(Command.Button, worldTick, $"dropped {reason}");
        Command = null;
    }

    /// <summary>End of an unfrozen actor tick: one tick of lifetime used; expires at zero.</summary>
    public void AdvanceActorTick(int worldTick)
    {
        if (Command == null)
        {
            return;
        }

        int remaining = Command.RemainingTicks - 1;
        if (remaining <= 0)
        {
            LastOutcome = new BufferOutcome(Command.Button, worldTick, "expired");
            Command = null;
            return;
        }

        Command = Command with { RemainingTicks = remaining };
    }

    public void Clear()
    {
        Command = null;
        LastOutcome = null;
    }
}
