using Godot;

namespace StratosKingdom.Characters;

/// <summary>
/// KH2's jump curve (REF-EXE, adapted from the reference <c>character-core</c> crate, MIT).
///
/// Rising: <c>y = h * sin(pi/2 * sin(pi/2 * t/T))</c> with <c>T = sqrt(2h/g)</c> - a fast launch and
/// a long hang near the apex. After the apex it is an ordinary parabola
/// <c>y = h - g/2 (t - T)^2</c>, and each step's drop is capped by the fall limit.
///
/// Heights are relative to where the arc started, and motion is applied as the difference
/// between two samples, so collision can truncate the arc at any point. Units: meters and
/// 60 Hz ticks (the formula is linear in length, so the conversion from KH2 units is exact).
/// </summary>
public sealed class JumpArc
{
    private JumpArc(float height, float uptime, bool holdable)
    {
        Height = height;
        Uptime = uptime;
        Holdable = holdable;
    }

    /// <summary>Apex height above the arc's start.</summary>
    public float Height { get; }

    /// <summary>Ticks from the start of the arc to the apex (T).</summary>
    public float Uptime { get; }

    /// <summary>Ticks elapsed along the arc.</summary>
    public float Time { get; private set; }

    /// <summary>
    /// Whether an early release of the jump button can still cut this arc short. Only button
    /// jumps (and later Aerial Dodge) are holdable; attack hops are not.
    /// </summary>
    public bool Holdable { get; private set; }

    public bool IsRising => Time < Uptime;

    public static JumpArc Start(float height, float gravity, bool holdable)
    {
        float clampedHeight = Mathf.Max(height, 0.0f);
        return new JumpArc(clampedHeight, ComputeUptime(clampedHeight, gravity), holdable);
    }

    /// <summary>Falling from rest: walking off a ledge, a ceiling bump, the end of a hop.</summary>
    public static JumpArc Fall() => new(0.0f, 0.0f, false);

    public static float ComputeUptime(float height, float gravity)
    {
        if (height <= 0.0f)
        {
            return 0.0f;
        }

        return Mathf.Sqrt(2.0f * height / Mathf.Max(gravity, 1e-9f));
    }

    /// <summary>Height above the arc's start after <paramref name="time"/> ticks.</summary>
    public float HeightAt(float time, float gravity)
    {
        if (time < Uptime)
        {
            float halfPi = Mathf.Pi * 0.5f;
            return Height * Mathf.Sin(halfPi * Mathf.Sin(halfPi * time / Uptime));
        }

        float fallTime = time - Uptime;
        return Height - 0.5f * gravity * fallTime * fallTime;
    }

    /// <summary>
    /// Advances by <paramref name="deltaTicks"/> and returns the height change, with the
    /// downward step limited to <paramref name="fallMaxPerTick"/> per tick.
    /// </summary>
    public float Advance(float deltaTicks, float gravity, float fallMaxPerTick)
    {
        float heightChange = HeightAt(Time + deltaTicks, gravity) - HeightAt(Time, gravity);
        Time += deltaTicks;
        return Mathf.Max(heightChange, -fallMaxPerTick * deltaTicks);
    }

    public void StopBeingHoldable()
    {
        Holdable = false;
    }

    public override string ToString() =>
        Uptime > 0.0f ? $"arc h={Height:0.00}m t={Time:0}/{Uptime:0.0}" : $"fall t={Time:0}";
}
