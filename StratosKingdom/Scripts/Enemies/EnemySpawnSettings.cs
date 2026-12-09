using System;

namespace StratosKingdom.Enemies;

public enum EncounterMode { Manual, Respawn, EndlessWaves, Fixed }

/// <summary>PROVISIONAL encounter parameters, in meters, degrees and 60 Hz ticks.</summary>
public sealed record EnemySpawnSettings
{
    public const string Mixed = "mixed";
    public const int MaxCount = 128;
    public const int MaxSimultaneous = 48;
    public const int MaxDelayTicks = 7200;
    public const int MaxHealth = 99999;
    public const float MinDistance = 0.25f;
    public const float MaxDistance = 80.0f;
    public const float MaxAngleDegrees = 360.0f;

    public EncounterMode Mode { get; init; } = EncounterMode.Respawn;
    public string EnemyType { get; init; } = Mixed;
    public int Count { get; init; } = 3;
    public int Capacity { get; init; } = 3;
    public int DelayTicks { get; init; } = 90;
    public float Distance { get; init; } = 4.0f;
    public float AngleDegrees { get; init; }
    /// <summary>Zero uses the enemy scene's authored max HP.</summary>
    public int Health { get; init; }
    public bool Randomized { get; init; }
    public int Seed { get; init; } = 12345;

    public EnemySpawnSettings Normalize() => this with
    {
        Mode = Enum.IsDefined(Mode) ? Mode : EncounterMode.Respawn,
        Count = Math.Clamp(Count, 1, MaxCount),
        Capacity = Math.Clamp(Capacity, 1, MaxSimultaneous),
        DelayTicks = Math.Clamp(DelayTicks, 0, MaxDelayTicks),
        Distance = float.IsFinite(Distance) ? Math.Clamp(Distance, MinDistance, MaxDistance) : 4.0f,
        AngleDegrees = float.IsFinite(AngleDegrees) ? Math.Clamp(AngleDegrees, -MaxAngleDegrees, MaxAngleDegrees) : 0.0f,
        Health = Math.Clamp(Health, 0, MaxHealth),
        Seed = Math.Max(0, Seed),
    };
}
