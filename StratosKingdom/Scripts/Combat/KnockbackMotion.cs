using Godot;
using StratosKingdom.Core;

namespace StratosKingdom.Combat;

/// <summary>
/// KH2 hit-back push (reference <c>combat-model.md</c> "Hit reactions", REF-EXE as reported):
/// the push starts at distance × 0.1 per frame, decays × 0.9 per frame and stops below 1 unit,
/// about 0.9 × the distance in all. Pure; units are KH2 units per frame.
/// </summary>
public sealed class HitBackPush
{
    public const float StartFraction = 0.1f;
    public const float DecayPerTick = 0.9f;
    public const float StopBelowUnits = 1.0f;

    private float _speed;

    public HitBackPush(float distanceUnits)
    {
        _speed = Mathf.Max(0.0f, distanceUnits) * StartFraction;
    }

    public bool IsActive => _speed >= StopBelowUnits;

    /// <summary>Units to move this tick (0 once stopped).</summary>
    public float NextTickUnits()
    {
        if (!IsActive)
        {
            return 0.0f;
        }

        float move = _speed;
        _speed *= DecayPerTick;
        return move;
    }

    /// <summary>Total distance the push covers (for tests and the lab).</summary>
    public static float TotalUnits(float distanceUnits)
    {
        var push = new HitBackPush(distanceUnits);
        float total = 0.0f;
        while (push.IsActive)
        {
            total += push.NextTickUnits();
        }

        return total;
    }
}

/// <summary>
/// KH2 launch ("blow") flight (reference <c>combat-model.md</c>, REF-EXE as reported): start
/// speeds horizontal = ATKP knockback 2, up = knockback 1 (defaults 40 / 24 when both are 0).
/// Each 30 Hz tick: horizontal × 0.8 floored at 0.1 × start; rising speed × 0.8; then gravity
/// 20/49 per frame² is added (2 frames' worth) and the fall is capped. Velocities hold for both
/// frames of a 30 Hz tick. Ends when the body is grounded again (the caller decides).
/// </summary>
public sealed class LaunchFlight
{
    public const float DefaultHorizontal = 40.0f;
    public const float DefaultUp = 24.0f;
    public const float BrakeHorizontal = 0.8f;
    public const float FloorHorizontalFraction = 0.1f;
    public const float BrakeUp = 0.8f;

    private readonly float _startHorizontal;
    private readonly float _gravity;
    private readonly float _fallMax;
    private int _tick;

    public LaunchFlight(float upSpeed, float horizontalSpeed, float gravityUnitsPerFrame2, float fallMaxUnitsPerFrame)
    {
        if (upSpeed == 0.0f && horizontalSpeed == 0.0f)
        {
            upSpeed = DefaultUp;
            horizontalSpeed = DefaultHorizontal;
        }

        _startHorizontal = horizontalSpeed;
        HorizontalSpeed = horizontalSpeed;
        VerticalSpeed = upSpeed;
        _gravity = gravityUnitsPerFrame2;
        _fallMax = fallMaxUnitsPerFrame;
    }

    /// <summary>Units per frame, along the push direction.</summary>
    public float HorizontalSpeed { get; private set; }

    /// <summary>Units per frame, + up.</summary>
    public float VerticalSpeed { get; private set; }

    /// <summary>Returns this tick's (horizontal, vertical) displacement in KH2 units.</summary>
    public (float Horizontal, float Vertical) NextTick()
    {
        // The first tick flies at the start speeds; updates happen on every second tick after.
        if (_tick > 0 && _tick % 2 == 0)
        {
            HorizontalSpeed = Mathf.Max(HorizontalSpeed * BrakeHorizontal, _startHorizontal * FloorHorizontalFraction);
            if (VerticalSpeed > 0.0f)
            {
                VerticalSpeed *= BrakeUp;
            }

            VerticalSpeed = Mathf.Max(VerticalSpeed - _gravity * 2.0f, -_fallMax);
        }

        _tick++;
        return (HorizontalSpeed, VerticalSpeed);
    }

    public static LaunchFlight ForKh2(float upSpeed, float horizontalSpeed) =>
        new(upSpeed, horizontalSpeed, Kh2Units.Gravity, Kh2Units.FallMax);
}
