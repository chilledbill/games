using StratosKingdom.Core;

namespace StratosKingdom.Characters;

/// <summary>
/// Movement numbers converted to engine units: meters and 60 Hz ticks. Velocities are meters
/// per tick, so the reference formulas (written per frame) can be used unchanged.
/// Immutable snapshot; build a new one to apply tuning.
/// </summary>
public sealed record LocomotionConstants
{
    public float WalkSpeed { get; init; }

    public float RunSpeed { get; init; }

    public float RunTiltThreshold { get; init; }

    public float MoveTiltDeadZone { get; init; }

    /// <summary>Radians per tick.</summary>
    public float TurnRate { get; init; }

    public int VelocityUpdateIntervalTicks { get; init; }

    public float JumpHeight { get; init; }

    /// <summary>Meters per tick squared.</summary>
    public float Gravity { get; init; }

    public float FallMax { get; init; }

    public float JumpReleaseMinRiseTicks { get; init; }

    public float JumpReleaseApexMarginTicks { get; init; }

    public float JumpReleaseHopHeight { get; init; }

    public bool CountJumpReleaseDuringTakeoff { get; init; }

    public float AirSteerKeep { get; init; }

    public float AirNoInputDrag { get; init; }

    public float FloorSnapLength { get; init; }

    public float FloorMaxAngleRadians { get; init; }

    public static LocomotionConstants FromParameters(MovementParameters parameters)
    {
        float gravity = Kh2Units.UnitsToMeters(parameters.GravityUnitsPerTickSquared);
        float hopTicks = parameters.JumpReleaseHopTicks;
        return new LocomotionConstants
        {
            WalkSpeed = Kh2Units.UnitsToMeters(parameters.WalkSpeedUnitsPerTick),
            RunSpeed = Kh2Units.UnitsToMeters(parameters.RunSpeedUnitsPerTick),
            RunTiltThreshold = parameters.RunTiltThreshold,
            MoveTiltDeadZone = parameters.MoveTiltDeadZone,
            TurnRate = Kh2Units.DegreesToRadians(parameters.TurnRateDegreesPerTick),
            VelocityUpdateIntervalTicks = System.Math.Max(1, parameters.VelocityUpdateIntervalTicks),
            JumpHeight = Kh2Units.UnitsToMeters(parameters.JumpHeightUnits),
            Gravity = gravity,
            FallMax = Kh2Units.UnitsToMeters(parameters.FallMaxUnitsPerTick),
            JumpReleaseMinRiseTicks = parameters.JumpReleaseMinRiseTicks,
            JumpReleaseApexMarginTicks = parameters.JumpReleaseApexMarginTicks,
            // REF-EXE: g x 0.5 x 5 x 5.
            JumpReleaseHopHeight = gravity * 0.5f * hopTicks * hopTicks,
            CountJumpReleaseDuringTakeoff = parameters.CountJumpReleaseDuringTakeoff,
            AirSteerKeep = parameters.AirSteerKeep,
            AirNoInputDrag = parameters.AirNoInputDrag,
            FloorSnapLength = Kh2Units.UnitsToMeters(parameters.FloorSnapUnits),
            FloorMaxAngleRadians = Kh2Units.DegreesToRadians(parameters.FloorMaxAngleDegrees),
        };
    }
}
