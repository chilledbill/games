using System;
using Godot;
using StratosKingdom.Core;

namespace StratosKingdom.Camera;

/// <summary>The player as the camera sees it.</summary>
public readonly record struct CameraSubject(Vector3 Feet, float FacingYaw, float RunSpeedUnits);

/// <summary>Camera controls for one tick. Sticks are raw stick space (X right, Y forward/up).</summary>
public readonly record struct CameraControls(Vector2 MoveStick, Vector2 LookStick, bool Reset, bool AutoSwing);

/// <summary>Ray against camera-blocking geometry: (from, to) -> hit position and normal, or null.</summary>
public delegate (Vector3 Position, Vector3 Normal)? CameraWallQuery(Vector3 from, Vector3 to);

/// <summary>
/// KH2FM field and lock-on camera (REF-EXE), ported from the reference <c>kh2-camera</c> crate
/// (MIT OR Apache-2.0; see THIRD_PARTY_NOTICES.md). Engine-independent and stepped once per
/// 60 Hz simulation tick, so it behaves identically at any render rate; the
/// <see cref="CameraRig"/> interpolates between ticks for display.
///
/// <list type="bullet">
/// <item>Free follow: look point 170 units above the feet; the eye sits <c>dist</c> away at yaw
/// <c>yaw</c>, its height above the look point following <c>k (dist - 250)^2 - 150</c>. There is
/// no pitch control: zooming in lowers the camera along the curve.</item>
/// <item>Swing behind while running with the right stick idle (about 1 degree per tick).</item>
/// <item>Lock-on: look 30% of the way from the chest to the target; no rotation while both are on
/// screen; when one leaves the screen, turn to stand behind Sora facing the target.</item>
/// <item>Walls pull the eye in; look point and eye follow their goals with KH2's spring.</item>
/// </list>
///
/// Yaw is the direction from the look point to the eye: <c>eye = at + dist (sin yaw, h, cos yaw)</c>.
/// That equals a Godot camera's rotation.y, so "behind the player" is simply the player's facing yaw.
/// </summary>
public sealed class Kh2CameraModel
{
    [Flags]
    public enum ScreenFlags
    {
        OnScreen = 0,
        Top = 1,
        Bottom = 2,
        Left = 4,
        Right = 8,
        Near = 16,
    }

    private Vector3 _lookGoal;
    private Vector3 _eyeGoal;
    private Vector3 _previousLookGoal;
    private Vector3 _previousEyeGoal;
    private Vector3? _lastFeet;

    public Kh2CameraModel(CameraParameters parameters, CameraSubject subject)
    {
        Parameters = parameters;
        SnapBehind(subject);
    }

    public CameraParameters Parameters { get; private set; }

    public float Yaw { get; private set; }

    public float GoalYaw { get; private set; }

    /// <summary>Horizontal distance from the look point to the eye, meters.</summary>
    public float Distance { get; private set; }

    /// <summary>Smoothed look point (what is rendered).</summary>
    public Vector3 LookPoint { get; private set; }

    /// <summary>Smoothed eye position (what is rendered).</summary>
    public Vector3 Eye { get; private set; }

    public bool IsLockFraming { get; private set; }

    public bool LastTickWallHit { get; private set; }

    /// <summary>Vertical FOV for a renderer; the game's frame is 4:3.</summary>
    public float VerticalFovDegrees => Mathf.RadToDeg(2.0f * Mathf.Atan(Mathf.Tan(Parameters.HorizontalFovRadians4By3 * 0.5f) * 0.75f));

    /// <summary>Planar direction the camera looks along (eye to look point), for camera-relative input.</summary>
    public Vector2 PlanarViewForward
    {
        get
        {
            Vector2 view = AngleMath.ToPlanar(LookPoint - Eye);
            return view.LengthSquared() > 1e-8f ? view.Normalized() : AngleMath.DirectionFromYaw(Yaw);
        }
    }

    private float Meters(float units) => Kh2Units.UnitsToMeters(units);

    public void ReplaceParameters(CameraParameters parameters)
    {
        Parameters = parameters;
    }

    /// <summary>Hard reset: behind the subject at the default distance, no smoothing.</summary>
    public void SnapBehind(CameraSubject subject)
    {
        Yaw = AngleMath.Wrap(subject.FacingYaw);
        GoalYaw = Yaw;
        Distance = Meters(Parameters.DefaultDistanceUnits);
        LookPoint = subject.Feet + Vector3.Up * Meters(Parameters.LookHeightUnits);
        Eye = PlaceEye(LookPoint);
        _lookGoal = LookPoint;
        _eyeGoal = Eye;
        _previousLookGoal = LookPoint;
        _previousEyeGoal = Eye;
        _lastFeet = null;
        IsLockFraming = false;
    }

    /// <summary>The eye for a given anchor at the current yaw and distance.</summary>
    public Vector3 PlaceEye(Vector3 anchor)
    {
        float distanceUnits = Kh2Units.MetersToUnits(Distance);
        float heightUnits = Parameters.HeightCoefficient * Mathf.Pow(distanceUnits - Parameters.MinDistanceUnits, 2) - Parameters.EyeDropAtMinimumUnits;
        return anchor + new Vector3(Mathf.Sin(Yaw) * Distance, Meters(heightUnits), Mathf.Cos(Yaw) * Distance);
    }

    /// <summary>
    /// Screen test of a point against the current smoothed view on the game's 512x416 frame with
    /// 32 px side and 8 px top/bottom margins (REF-EXE).
    /// </summary>
    public ScreenFlags ScreenTest(Vector3 point)
    {
        Vector3 forward = (LookPoint - Eye).Normalized();
        Vector3 right = forward.Cross(Vector3.Up).Normalized();
        Vector3 up = right.Cross(forward);
        Vector3 offset = point - Eye;
        float depth = offset.Dot(forward);
        if (depth < Meters(1.0f))
        {
            return ScreenFlags.Near;
        }

        float tanHalf = Mathf.Tan(Parameters.HorizontalFovRadians4By3 * 0.5f);
        float x = offset.Dot(right) / (depth * tanHalf);
        float y = offset.Dot(up) / (depth * tanHalf * 0.75f);
        float marginX = 1.0f - 32.0f / 256.0f;
        float marginY = 1.0f - 8.0f / 208.0f;
        var flags = ScreenFlags.OnScreen;
        if (x < -marginX)
        {
            flags |= ScreenFlags.Left;
        }

        if (x > marginX)
        {
            flags |= ScreenFlags.Right;
        }

        if (y > marginY)
        {
            flags |= ScreenFlags.Top;
        }

        if (y < -marginY)
        {
            flags |= ScreenFlags.Bottom;
        }

        return flags;
    }

    /// <summary>
    /// One 60 Hz tick. <paramref name="lockCameraPoint"/> is the hard-locked target's camera
    /// point, or null for the free camera.
    /// </summary>
    public void Tick(in CameraSubject subject, in CameraControls controls, Vector3? lockCameraPoint, CameraWallQuery? wallQuery)
    {
        CameraParameters p = Parameters;
        Vector3 chest = subject.Feet + Vector3.Up * Meters(p.LookHeightUnits);
        bool moved = _lastFeet.HasValue && (_lastFeet.Value.X != subject.Feet.X || _lastFeet.Value.Z != subject.Feet.Z);
        _lastFeet = subject.Feet;
        float behind = AngleMath.Wrap(subject.FacingYaw);
        Vector2 look = ApplyStickThreshold(controls.LookStick);

        Vector3 lookGoal = lockCameraPoint.HasValue
            ? TickLockMode(subject, controls, look, chest, lockCameraPoint.Value)
            : TickFreeMode(subject, controls, look, chest, behind, moved);

        Yaw = AngleMath.ApproachAngle(Yaw, GoalYaw, Mathf.DegToRad(p.YawGoalLimitDegreesPerTick));

        // The eye is placed from the chest in both modes, then pulled in front of walls.
        Vector3 eyeGoal = PlaceEye(chest);
        LastTickWallHit = false;
        if (wallQuery?.Invoke(chest, eyeGoal) is { } goalHit)
        {
            eyeGoal = goalHit.Position + goalHit.Normal * Meters(p.WallGapUnits);
            LastTickWallHit = true;
        }

        _previousLookGoal = _lookGoal;
        _previousEyeGoal = _eyeGoal;
        _lookGoal = lookGoal;
        _eyeGoal = eyeGoal;

        // The game's rates are per 30 Hz frame, halved at 60 Hz. Sora's run speed (8) adds nothing.
        float rate = (p.SpringBaseRate + (subject.RunSpeedUnits - 8.0f) * 0.0006f) * 0.5f;
        float band = Meters(p.SpringDeadBandUnits);
        LookPoint = Spring(LookPoint, _lookGoal, _previousLookGoal, rate + 0.03f, band);
        Vector3 eye = Spring(Eye, _eyeGoal, _previousEyeGoal, rate, band);
        if (wallQuery?.Invoke(chest, eye) is { } smoothedHit)
        {
            eye = smoothedHit.Position + smoothedHit.Normal * Meters(p.WallGapUnits);
            LastTickWallHit = true;
        }

        Eye = eye;
    }

    /// <summary>
    /// KH2's camera spring: moves <paramref name="current"/> toward <paramref name="goal"/>,
    /// closing 2.5 r of the gap per tick, with a small term for the goal's own motion and a dead
    /// band (REF-EXE, linear in length so it works in meters unchanged).
    /// </summary>
    public static Vector3 Spring(Vector3 current, Vector3 goal, Vector3 previousGoal, float rate, float band)
    {
        Vector3 offset = current - goal;
        float length = offset.Length();
        if (length == 0.0f)
        {
            return current;
        }

        Vector3 direction = offset / length;
        float step = rate * (0.5f * offset.Dot((previousGoal - goal) * rate) / length + (band - length) * 2.5f);
        return current + direction * step;
    }

    private Vector3 TickFreeMode(in CameraSubject subject, in CameraControls controls, Vector2 look, Vector3 chest, float behind, bool moved)
    {
        CameraParameters p = Parameters;
        IsLockFraming = false;
        if (controls.Reset)
        {
            GoalYaw = behind;
            Distance = Meters(p.DefaultDistanceUnits);
            if (controls.MoveStick != Vector2.Zero)
            {
                // A hard cut when the left stick is held (REF-EXE).
                Yaw = behind;
            }

            return chest;
        }

        bool turnedManually = ApplyManualControl(look);
        float tilt = Mathf.Min(controls.MoveStick.Length(), 1.0f);
        Vector2 direction = controls.MoveStick.LengthSquared() > 0.0f ? controls.MoveStick.Normalized() : Vector2.Zero;

        // Swing behind only when: auto on, the player moved this tick, the left stick is tilted
        // and not pulled straight back, and the right stick is idle (REF-EXE).
        bool notPulledStraightBack = direction.Y > -0.9f;
        if (controls.AutoSwing && moved && tilt > 0.0f && !turnedManually && notPulledStraightBack)
        {
            float rate = p.SwingBehindBaseRadiansPerTick + (subject.RunSpeedUnits - 8.0f) * p.SwingBehindRunTermRadiansPerTick;
            float step = 2.0f * (Mathf.Abs(direction.X) + 1.0f) * (Mathf.Abs(direction.Y) + 1.0f) * tilt * rate;
            Yaw = AngleMath.ApproachAngle(Yaw, behind, Mathf.Max(step, 0.0f));
            GoalYaw = Yaw;

            float gap = Meters(p.DefaultDistanceUnits) - Distance;
            if (Mathf.Abs(gap) >= Meters(1.0f))
            {
                Distance = ClampDistance(Distance + Mathf.Sign(gap) * Meters(p.FreeDistanceDriftUnitsPerTick));
            }
        }

        return chest;
    }

    private Vector3 TickLockMode(in CameraSubject subject, in CameraControls controls, Vector2 look, Vector3 chest, Vector3 target)
    {
        CameraParameters p = Parameters;
        IsLockFraming = true;
        Vector3 lookAt = chest + (target - chest) * p.LockLookWeight;
        Vector3 playerTestPoint = subject.Feet + Vector3.Up * Meters(p.LockPlayerTestHeightUnits);
        ScreenFlags targetFlags = ScreenTest(target);
        ScreenFlags playerFlags = ScreenTest(playerTestPoint);
        bool targetAtBottom = IsOnlyBottom(targetFlags);
        bool playerAtBottom = IsOnlyBottom(playerFlags);

        float shrink = Meters(p.LockBottomShrinkUnitsPerTick);
        if (targetAtBottom)
        {
            Distance -= shrink;
        }

        if (playerAtBottom)
        {
            Distance -= shrink;
        }

        Distance = ClampDistance(Distance);

        Vector3 result;
        Vector3 playerToLook = playerTestPoint - lookAt;
        bool targetUsable = playerToLook.Length() <= Meters(p.LockFarUnits) || playerToLook.Normalized().Y >= -0.5f;
        if (targetUsable)
        {
            if (!targetAtBottom && !playerAtBottom)
            {
                float gap = Meters(p.LockDistanceUnits) - Distance;
                float drift = Meters(p.LockDistanceDriftUnitsPerTick);
                Distance = ClampDistance(Distance + Mathf.Clamp(gap, -drift, drift));
            }

            ScreenFlags offScreen = targetFlags != ScreenFlags.OnScreen ? targetFlags : playerFlags;
            if (offScreen != ScreenFlags.OnScreen)
            {
                // Behind the player on the line from the look point through him; a target
                // escaping sideways pulls 20 degrees further (direction Inferred by the reference).
                float baseYaw = Mathf.Atan2(subject.Feet.X - _lookGoal.X, subject.Feet.Z - _lookGoal.Z);
                bool sideways = (offScreen & (ScreenFlags.Left | ScreenFlags.Right)) != 0;
                float side = sideways ? Mathf.DegToRad(p.LockSideOffsetDegrees) * Mathf.Sign(AngleMath.Wrap(baseYaw - Yaw)) : 0.0f;
                GoalYaw = AngleMath.Wrap(baseYaw + side);
            }

            result = lookAt;
        }
        else
        {
            result = chest;
        }

        if (controls.Reset)
        {
            GoalYaw = Mathf.Atan2(subject.Feet.X - _lookGoal.X, subject.Feet.Z - _lookGoal.Z);
            Distance = Meters(p.LockDistanceUnits);
        }
        else
        {
            ApplyManualControl(look);
        }

        return result;
    }

    /// <summary>Right stick: turn and zoom. Returns true when the stick moved the camera.</summary>
    private bool ApplyManualControl(Vector2 look)
    {
        CameraParameters p = Parameters;
        if (look.X != 0.0f)
        {
            // Right turns the view right: the eye swings the other way.
            Yaw = AngleMath.Wrap(Yaw - look.X * Mathf.DegToRad(p.StickYawDegreesPerTick));
            GoalYaw = Yaw;
        }

        if (look.Y != 0.0f)
        {
            // Up zooms in.
            Distance = ClampDistance(Distance - look.Y * Meters(p.StickZoomUnitsPerTick));
        }

        return look != Vector2.Zero;
    }

    /// <summary>KH2: each axis does nothing until past its threshold, then moves by its tilt.</summary>
    private Vector2 ApplyStickThreshold(Vector2 stick)
    {
        float threshold = Parameters.StickAxisThreshold;
        float x = Mathf.Abs(stick.X) > threshold ? Mathf.Clamp(stick.X, -1.0f, 1.0f) : 0.0f;
        float y = Mathf.Abs(stick.Y) > threshold ? Mathf.Clamp(stick.Y, -1.0f, 1.0f) : 0.0f;
        return new Vector2(x, y);
    }

    private float ClampDistance(float distance) =>
        Mathf.Clamp(distance, Meters(Parameters.MinDistanceUnits), Meters(Parameters.MaxDistanceUnits));

    private static bool IsOnlyBottom(ScreenFlags flags) =>
        (flags & (ScreenFlags.Top | ScreenFlags.Bottom)) == ScreenFlags.Bottom;
}
