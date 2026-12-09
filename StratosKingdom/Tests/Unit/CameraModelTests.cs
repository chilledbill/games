using System.Collections.Generic;
using Godot;
using StratosKingdom.Camera;
using StratosKingdom.Core;
using StratosKingdom.Tests.Framework;

namespace StratosKingdom.Tests.Unit;

/// <summary>
/// Ports of the reference kh2-camera crate tests, converted to meters and to the Godot facing
/// convention (facing yaw 0 looks along -Z, so "behind" is +Z).
/// </summary>
public static class CameraModelTests
{
    private const float Unit = 0.01f;

    public static IEnumerable<UnitTestCase> All()
    {
        yield return new UnitTestCase("CAM-01", "Height follows k (dist - 250)^2 - 150; FOV 69.9 vertical", HeightCurve);
        yield return new UnitTestCase("CAM-02", "A new camera sits behind the player at the default distance", NewCameraBehind);
        yield return new UnitTestCase("CAM-03", "Running sideways swings the camera behind about 1 degree per tick", SwingBehind);
        yield return new UnitTestCase("CAM-04", "Spring closes about 16% (look) and 9% (eye) per tick", SpringRates);
        yield return new UnitTestCase("T03-a", "Lock-on turns to bring an off-screen target in, then stops", LockOnFraming);
        yield return new UnitTestCase("CAM-05", "Walls pull the eye in front of them", WallPullIn);
        yield return new UnitTestCase("CAM-06", "Right stick: half-tilt threshold, 3 deg/tick turn, 8 u/tick zoom", ManualControl);
    }

    private static CameraSubject Subject(Vector3 feet, float facing) => new(feet, facing, 8.0f);

    private static void HeightCurve(TestContext t)
    {
        var camera = new Kh2CameraModel(new CameraParameters(), Subject(Vector3.Zero, 0.0f));
        t.Near(251.2 * Unit, camera.Eye.Y, 1e-4, "eye 251.2 u above the feet at 420");
        t.Near(420 * Unit, camera.Eye.Z, 1e-4, "eye 420 u behind (+Z)");
        t.Near(69.87, camera.VerticalFovDegrees, 0.05, "vertical FOV from 1.5 rad on 4:3");
    }

    private static void NewCameraBehind(TestContext t)
    {
        var feet = new Vector3(3.0f, 0.4f, -9.0f);
        float facing = 2.2f;
        var camera = new Kh2CameraModel(new CameraParameters(), Subject(feet, facing));
        t.Near(420 * Unit, camera.Distance, 1e-5, "default distance");
        t.Near(0.0, (camera.LookPoint - (feet + Vector3.Up * 1.7f)).Length(), 1e-4, "look point 170 u above the feet");
        Vector2 back = AngleMath.ToPlanar(camera.Eye - feet);
        Vector2 ahead = AngleMath.DirectionFromYaw(facing);
        t.Near(4.2, back.Length(), 1e-4, "planar distance");
        t.Near(-1.0, back.Normalized().Dot(ahead), 1e-4, "eye is opposite the facing");
    }

    private static void SwingBehind(TestContext t)
    {
        var camera = new Kh2CameraModel(new CameraParameters(), Subject(Vector3.Zero, 0.0f));
        float startYaw = camera.Yaw;
        var controls = new CameraControls(new Vector2(1, 0), Vector2.Zero, false, true);
        float facing = Mathf.Pi / 2.0f; // running toward -X
        Vector3 feet = Vector3.Zero;
        for (int tick = 0; tick < 10; tick++)
        {
            feet.X -= 8 * Unit;
            camera.Tick(Subject(feet, facing), controls, null, null);
        }

        float turned = Mathf.RadToDeg(Mathf.Abs(AngleMath.Wrap(camera.Yaw - startYaw)));
        t.Near(9.0, turned, 0.05, "9 degrees in 10 ticks (first tick has no previous position)");
    }

    private static void SpringRates(TestContext t)
    {
        Vector3 look = Kh2CameraModel.Spring(Vector3.Zero, Vector3.Right, Vector3.Right, 0.065f, 0.01f);
        t.Near(0.1625 * (1.0 - 0.01), look.X, 1e-4, "look point closes 16.25% (minus dead band)");
        Vector3 eye = Kh2CameraModel.Spring(Vector3.Zero, Vector3.Right, Vector3.Right, 0.035f, 0.01f);
        t.Near(0.0875 * (1.0 - 0.01), eye.X, 1e-4, "eye closes 8.75% (minus dead band)");
    }

    private static void LockOnFraming(TestContext t)
    {
        CameraSubject subject = Subject(Vector3.Zero, 0.0f);
        var camera = new Kh2CameraModel(new CameraParameters(), subject);
        var target = new Vector3(0.0f, 1.0f, 9.0f); // behind the camera
        t.True(camera.ScreenTest(target) != Kh2CameraModel.ScreenFlags.OnScreen, "target starts off screen");
        var none = new CameraControls(Vector2.Zero, Vector2.Zero, false, true);
        for (int tick = 0; tick < 120; tick++)
        {
            camera.Tick(subject, none, target, null);
        }

        t.Equal(Kh2CameraModel.ScreenFlags.OnScreen, camera.ScreenTest(target), "target on screen");
        t.Equal(Kh2CameraModel.ScreenFlags.OnScreen, camera.ScreenTest(Vector3.Up * 1.0f), "player on screen");
        float yaw = camera.Yaw;
        for (int tick = 0; tick < 30; tick++)
        {
            camera.Tick(subject, none, target, null);
        }

        t.Near(yaw, camera.Yaw, 1e-4, "no rotation while both are on screen");
        t.Near(380 * Unit, camera.Distance, 0.01, "drifts to the lock distance");
        t.True(camera.IsLockFraming, "lock framing flag");
    }

    private static void WallPullIn(TestContext t)
    {
        CameraSubject subject = Subject(Vector3.Zero, 0.0f);
        var camera = new Kh2CameraModel(new CameraParameters(), subject);

        // A wall at z = +2 facing -Z (between the player and the default eye at +4.2).
        CameraWallQuery wall = (from, to) =>
        {
            if (from.Z < 2.0f && to.Z > 2.0f)
            {
                float fraction = (2.0f - from.Z) / (to.Z - from.Z);
                return (from + (to - from) * fraction, Vector3.Forward);
            }

            return null;
        };
        var none = new CameraControls(Vector2.Zero, Vector2.Zero, false, true);
        for (int tick = 0; tick < 60; tick++)
        {
            camera.Tick(subject, none, null, wall);
        }

        t.True(camera.Eye.Z <= 2.0f - 0.049f, $"eye stays in front of the wall (z = {camera.Eye.Z:0.000})");
        t.True(camera.LastTickWallHit, "wall hit reported");
    }

    private static void ManualControl(TestContext t)
    {
        CameraSubject subject = Subject(Vector3.Zero, 0.0f);
        var camera = new Kh2CameraModel(new CameraParameters(), subject);
        float yaw = camera.Yaw;
        camera.Tick(subject, new CameraControls(Vector2.Zero, new Vector2(0.45f, 0.45f), false, true), null, null);
        t.Near(yaw, camera.Yaw, 1e-6, "below half tilt does nothing");
        t.Near(4.2, camera.Distance, 1e-6, "no zoom below half tilt");
        camera.Tick(subject, new CameraControls(Vector2.Zero, new Vector2(1.0f, 0.0f), false, true), null, null);
        t.Near(-3.0, Mathf.RadToDeg(AngleMath.Wrap(camera.Yaw - yaw)), 1e-3, "right turns the view right (yaw -3 deg)");
        camera.Tick(subject, new CameraControls(Vector2.Zero, new Vector2(0.0f, 1.0f), false, true), null, null);
        t.Near(4.12, camera.Distance, 1e-5, "up zooms in 8 u");
    }
}
