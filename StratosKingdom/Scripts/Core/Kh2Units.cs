using Godot;

namespace StratosKingdom.Core;

/// <summary>
/// Converts between KH2 reference units and engine units. All reference numbers in this
/// project (Master spec, PM2CRAZY reference) are given in KH2 world units and 60 Hz frames.
///
/// PROVISIONAL mapping: 100 KH2 units = 1 Godot meter (Master v2.1 §6). Keep every conversion
/// in this file so the mapping can be changed in one place.
/// </summary>
public static class Kh2Units
{
    /// <summary>Meters per KH2 world unit (PROVISIONAL: the reference describes units as "about 1 cm").</summary>
    public const float MetersPerUnit = 0.01f;

    /// <summary>Combat simulation rate. All authored tick counts are 60 Hz ticks.</summary>
    public const int TicksPerSecond = 60;

    public const float SecondsPerTick = 1.0f / TicksPerSecond;

    /// <summary>KH2 gravity, units per frame² (REF-EXE as reported: 20/49). Movement reads its own copy from MovementParameters.</summary>
    public const float Gravity = 20.0f / 49.0f;

    /// <summary>KH2 fall speed cap, units per frame (REF-DATA as reported: sstm fall_max 16).</summary>
    public const float FallMax = 16.0f;

    public static float UnitsToMeters(float units) => units * MetersPerUnit;

    public static float MetersToUnits(float meters) => meters / MetersPerUnit;

    public static float TicksToMilliseconds(int ticks) => ticks * 1000.0f / TicksPerSecond;

    public static float DegreesToRadians(float degrees) => Mathf.DegToRad(degrees);
}
