using System.Collections.Generic;
using Godot;
using StratosKingdom.Characters;
using StratosKingdom.Core;
using StratosKingdom.Tests.Framework;

namespace StratosKingdom.Tests.Unit;

public static class CoreMathTests
{
    public static IEnumerable<UnitTestCase> All()
    {
        yield return new UnitTestCase("U-MATH-01", "Yaw convention: yaw 0 faces -Z, +pi/2 faces -X", YawConvention);
        yield return new UnitTestCase("U-MATH-02", "TurnToward snaps within one step, else turns exactly one step", TurnToward);
        yield return new UnitTestCase("U-MATH-03", "Unit conversion: reference values convert as documented", UnitConversion);
        yield return new UnitTestCase("U-ARC-01", "Jump arc peaks at its height, is continuous, and caps the fall", JumpArcShape);
    }

    private static void YawConvention(TestContext t)
    {
        Vector2 forward = AngleMath.DirectionFromYaw(0.0f);
        t.Near(0.0, forward.X, 1e-6, "yaw 0 x");
        t.Near(-1.0, forward.Y, 1e-6, "yaw 0 z");
        Vector2 left = AngleMath.DirectionFromYaw(Mathf.Pi / 2.0f);
        t.Near(-1.0, left.X, 1e-6, "yaw +90 x");
        t.Near(0.0, left.Y, 1e-6, "yaw +90 z");
        t.Near(1.234, AngleMath.YawFromDirection(AngleMath.DirectionFromYaw(1.234f)), 1e-5, "round trip");
        t.Near(-Mathf.Pi + 0.1, AngleMath.Wrap(Mathf.Pi + 0.1f), 1e-5, "wrap");
    }

    private static void TurnToward(TestContext t)
    {
        float step = Mathf.DegToRad(15.0f);
        t.Near(0.1, AngleMath.TurnToward(0.0f, 0.1f, step), 1e-6, "snaps inside one step");
        t.Near(step, AngleMath.TurnToward(0.0f, 1.0f, step), 1e-6, "one step toward goal");
        t.Near(-step, AngleMath.TurnToward(0.0f, -1.0f, step), 1e-6, "one step the other way");
        // From +160ish degrees to -160ish degrees the short way crosses +-180.
        t.Near(Mathf.Pi - 0.5 + step, AngleMath.TurnToward(Mathf.Pi - 0.5f, -Mathf.Pi + 0.5f, step), 1e-4, "shortest way across +-pi");
    }

    private static void UnitConversion(TestContext t)
    {
        LocomotionConstants c = LocomotionConstants.FromParameters(new MovementParameters());
        t.Near(4.8, c.RunSpeed * Kh2Units.TicksPerSecond, 1e-5, "run 8 u/frame = 4.8 m/s");
        t.Near(1.2, c.WalkSpeed * Kh2Units.TicksPerSecond, 1e-5, "walk 2 u/frame = 1.2 m/s");
        t.Near(1.85, c.JumpHeight, 1e-6, "jump 185 u");
        t.Near(9.6, c.FallMax * Kh2Units.TicksPerSecond, 1e-5, "fall cap 16 u/frame = 9.6 m/s");
        t.Near(14.69, c.Gravity * Kh2Units.TicksPerSecond * Kh2Units.TicksPerSecond, 0.01, "gravity 20/49 u/frame^2 ~ 14.69 m/s^2");
        t.Near(0.0510, c.JumpReleaseHopHeight, 0.0002, "release hop g*0.5*5*5 ~ 5.1 u");
        t.Near(Mathf.DegToRad(15.0f), c.TurnRate, 1e-6, "turn 15 deg/tick");
    }

    private static void JumpArcShape(TestContext t)
    {
        float gravity = Kh2Units.UnitsToMeters(20.0f / 49.0f);
        JumpArc arc = JumpArc.Start(1.85f, gravity, holdable: true);
        t.Near(30.108, arc.Uptime, 0.01, "uptime T = sqrt(2h/g) ticks");
        t.Near(1.85, arc.HeightAt(arc.Uptime, gravity), 1e-5, "apex height");
        t.Near(arc.HeightAt(arc.Uptime - 1e-3f, gravity), arc.HeightAt(arc.Uptime + 1e-3f, gravity), 1e-4, "continuous at apex");
        // Double sine: a faster launch than a plain parabola with the same apex and uptime.
        float third = arc.Uptime / 3.0f;
        float parabola = 1.85f - 0.5f * gravity * (arc.Uptime - third) * (arc.Uptime - third);
        t.Near(1.85 * Mathf.Sin(Mathf.Pi / 4.0f), arc.HeightAt(third, gravity), 1e-4, "y(T/3) = h sin(pi/4)");
        t.True(arc.HeightAt(third, gravity) > parabola, "rises faster than a parabola, hangs near the apex");

        JumpArc fall = JumpArc.Fall();
        float fallMax = Kh2Units.UnitsToMeters(16.0f);
        float worst = 0.0f;
        for (int index = 0; index < 100; index++)
        {
            worst = Mathf.Min(worst, fall.Advance(2.0f, gravity, fallMax));
        }

        t.Near(-fallMax * 2.0, worst, 1e-6, "fall step capped at 16 u per frame");
    }
}
