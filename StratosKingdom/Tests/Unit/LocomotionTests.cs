using System.Collections.Generic;
using Godot;
using StratosKingdom.Characters;
using StratosKingdom.Core;
using StratosKingdom.Tests.Framework;

namespace StratosKingdom.Tests.Unit;

/// <summary>
/// Exact checks of the KH2 locomotion model on a flat test floor (reference values in KH2
/// units are converted with 100 u = 1 m). These mirror the reference's own simulation tests.
/// </summary>
public static class LocomotionTests
{
    private const float Unit = 0.01f;

    public static IEnumerable<UnitTestCase> All()
    {
        yield return new UnitTestCase("T01-a", "Run is 8 u/frame with instant start and stop", RunSpeedInstantStartStop);
        yield return new UnitTestCase("T01-b", "Facing turns 15 deg/tick, separately from velocity", TurnRateCapped);
        yield return new UnitTestCase("T01-c", "Velocity is recomputed at 30 Hz and held for two ticks", ThirtyHertzCadence);
        yield return new UnitTestCase("T01-d", "Walk below the run threshold, idle inside the dead zone", WalkRunThresholds);
        yield return new UnitTestCase("T02-a", "Held jump: takeoff tick 4, apex 185 u, landing near frame 65", HeldJumpTimeline);
        yield return new UnitTestCase("T02-b", "Variable height: tap ~115 u, longer holds higher, full 185 u", VariableJumpHeight);
        yield return new UnitTestCase("T02-c", "Takeoff release rule: exe reading (default) vs port toggle", TakeoffReleaseModes);
        yield return new UnitTestCase("T02-d", "Air steering 0.9/0.1 and no-input drag 0.95 per velocity tick", AirSteeringAndDrag);
        yield return new UnitTestCase("T02-e", "Hold request zeroes horizontal velocity without turning", HoldRequest);
    }

    private static void RunSpeedInstantStartStop(TestContext t)
    {
        var world = new LocomotionHarness();
        Vector3 first = world.Step(new Vector2(1, 0), false);
        t.Near(8 * Unit, first.X, 1e-6, "full speed on the first tick (no acceleration)");
        for (int tick = 0; tick < 9; tick++)
        {
            world.Step(new Vector2(1, 0), false);
        }

        t.Near(80 * Unit, world.Position.X, 1e-5, "10 ticks at 8 u/frame = 80 u");
        Vector3 stopped = world.Step(Vector2.Zero, false);
        Vector3 after = world.Step(Vector2.Zero, false);
        t.Near(0.0, stopped.Length(), 1e-6, "stops on the next velocity tick (even tick)");
        t.Near(0.0, after.Length(), 1e-6, "stays stopped");
    }

    private static void TurnRateCapped(TestContext t)
    {
        var world = new LocomotionHarness();

        // Facing yaw 0 looks along -Z; the stick points along +Z: a 180 degree turn.
        var facings = new List<float>();
        var displacements = new List<Vector3>();
        for (int tick = 0; tick < 13; tick++)
        {
            displacements.Add(world.Step(new Vector2(0, 1), false));
            facings.Add(world.Model.FacingYaw);
        }

        t.Near(Mathf.DegToRad(15.0f), Mathf.Abs(facings[0]), 1e-5, "first tick turns 15 degrees");
        t.True(Mathf.Abs(Mathf.Abs(facings[10]) - Mathf.Pi) > 0.01f, "not yet turned after 11 ticks");
        t.Near(Mathf.Pi, Mathf.Abs(facings[11]), 1e-4, "180 degrees reached on tick 12 (pi / 15 deg)");
        t.Near(8 * Unit, displacements[0].Z, 1e-6, "moves along the stick immediately, before facing it");
    }

    private static void ThirtyHertzCadence(TestContext t)
    {
        var world = new LocomotionHarness();
        Vector3 tick0 = world.Step(new Vector2(1, 0), false);
        Vector3 tick1 = world.Step(new Vector2(0, 1), false);
        Vector3 tick2 = world.Step(new Vector2(0, 1), false);
        t.Near(8 * Unit, tick0.X, 1e-6, "tick 0 (even) takes the stick");
        t.Near(8 * Unit, tick1.X, 1e-6, "tick 1 (odd) holds the previous velocity");
        t.Near(0.0, tick1.Z, 1e-6, "tick 1 ignores the new direction");
        t.Near(8 * Unit, tick2.Z, 1e-6, "tick 2 (even) takes the new direction");
    }

    private static void WalkRunThresholds(TestContext t)
    {
        var world = new LocomotionHarness();
        t.Near(2 * Unit, world.Step(new Vector2(0.3f, 0), false).X, 1e-6, "0.3 tilt walks at 2 u/frame");
        world.Step(new Vector2(0.3f, 0), false);
        t.Near(8 * Unit, world.Step(new Vector2(0.5f, 0), false).X, 1e-6, "0.5 tilt runs (threshold inclusive)");
        world.Step(new Vector2(0.5f, 0), false);
        t.Near(0.0, world.Step(new Vector2(0.09f, 0), false).Length(), 1e-6, "0.09 tilt is inside the 0.1 dead zone");
    }

    private static (float Apex, int ApexTick, int LandTick, int TakeoffTick) SimulateJump(int holdTicks, MovementParameters? parameters = null)
    {
        var world = new LocomotionHarness(parameters);
        float apex = 0.0f;
        int apexTick = -1;
        int landTick = -1;
        int takeoffTick = -1;
        bool wasAirborne = false;
        for (int tick = 0; tick < 200; tick++)
        {
            world.Step(Vector2.Zero, tick < holdTicks);
            if (takeoffTick < 0 && world.Model.IsAirborne)
            {
                takeoffTick = tick;
            }

            if (world.Position.Y > apex + 1e-6f)
            {
                apex = world.Position.Y;
                apexTick = tick;
            }

            if (wasAirborne && !world.Model.IsAirborne && landTick < 0)
            {
                landTick = tick;
            }

            wasAirborne = world.Model.IsAirborne;
        }

        return (apex, apexTick, landTick, takeoffTick);
    }

    private static void HeldJumpTimeline(TestContext t)
    {
        (float apex, int apexTick, int landTick, int takeoffTick) = SimulateJump(holdTicks: 200);
        t.Equal(4, takeoffTick, "airborne from the takeoff tick (frame 4)");
        t.Near(185 * Unit, apex, 0.2 * Unit, "apex reaches 185 u (sampled on velocity ticks)");
        t.True(apexTick >= 32 && apexTick <= 35, $"apex frame near the reported 33 (got {apexTick})");
        t.True(landTick >= 63 && landTick <= 67, $"landing frame near the reported 65 (got {landTick})");
        t.Note($"held jump: takeoff frame {takeoffTick}, apex {apex / Unit:0.0} u at frame {apexTick}, landing frame {landTick} (reference reports 4 / 185 at 33 / 65)");
    }

    private static void VariableJumpHeight(TestContext t)
    {
        float tap = SimulateJump(holdTicks: 6).Apex;
        float mid = SimulateJump(holdTicks: 16).Apex;
        float full = SimulateJump(holdTicks: 200).Apex;
        t.Near(115 * Unit, tap, 3 * Unit, "release just after takeoff gives about 115 u (reported)");
        t.True(tap < mid && mid < full, $"monotonic: tap {tap / Unit:0} < mid {mid / Unit:0} < full {full / Unit:0}");
        t.Near(185 * Unit, full, 0.2 * Unit, "held to the apex gives 185 u");
        t.Note($"jump height by hold: 6 ticks {tap / Unit:0.0} u, 16 ticks {mid / Unit:0.0} u, held {full / Unit:0.0} u");
    }

    private static void TakeoffReleaseModes(TestContext t)
    {
        // Pressed for one tick only: released during the takeoff frames.
        float exeReading = SimulateJump(holdTicks: 1).Apex;
        var portParameters = new MovementParameters { CountJumpReleaseDuringTakeoff = true };
        float portBehavior = SimulateJump(holdTicks: 1, portParameters).Apex;
        t.Near(185 * Unit, exeReading, 0.2 * Unit, "default (exe reading): a release before takeoff does not shorten the jump");
        t.Near(115 * Unit, portBehavior, 3 * Unit, "port toggle: a release before takeoff shortens the jump");
        t.Note($"1-tick tap: exe reading {exeReading / Unit:0.0} u, port behavior {portBehavior / Unit:0.0} u (OPEN: verify with footage)");
    }

    private static void AirSteeringAndDrag(TestContext t)
    {
        var world = new LocomotionHarness();
        for (int tick = 0; tick < 4; tick++)
        {
            world.Step(new Vector2(1, 0), tick == 0);
        }

        // Tick 4: takeoff with the stick still held (air steering toward the same speed).
        world.Step(new Vector2(1, 0), true);
        t.Near(8 * Unit, world.Model.HorizontalVelocity.X, 1e-6, "steering toward the run speed keeps it");

        // Stick released: x 0.95 on each velocity tick only.
        Vector3 tick5 = world.Step(Vector2.Zero, true);
        Vector3 tick6 = world.Step(Vector2.Zero, true);
        Vector3 tick7 = world.Step(Vector2.Zero, true);
        Vector3 tick8 = world.Step(Vector2.Zero, true);
        t.Near(8 * Unit, tick5.X, 1e-6, "odd tick holds");
        t.Near(8 * Unit * 0.95, tick6.X, 1e-6, "no input: x 0.95");
        t.Near(tick6.X, tick7.X, 1e-7, "held for the odd tick");
        t.Near(8 * Unit * 0.95 * 0.95, tick8.X, 1e-6, "x 0.95 again");

        // Opposite stick: v = 0.9 v + 0.1 target.
        world.Step(new Vector2(-1, 0), true);
        Vector3 reversed = world.Step(new Vector2(-1, 0), true);
        float expected = 8 * Unit * 0.95f * 0.95f * 0.9f + (-8 * Unit) * 0.1f;
        t.Near(expected, world.Model.HorizontalVelocity.X, 1e-6, "steer: 0.9 v + 0.1 target");
        t.True(reversed.Y > 0.0f, "still rising while steering");
    }

    private static void HoldRequest(TestContext t)
    {
        var world = new LocomotionHarness();
        world.Model.FacingYaw = 0.0f;
        var hold = MotionRequest.Hold(new Abilities.ExecutionId(1));
        Vector3 displacement = world.Step(new Vector2(1, 0), false, hold);
        t.Near(0.0, displacement.Length(), 1e-7, "no horizontal motion while held");
        t.Near(0.0, world.Model.FacingYaw, 1e-7, "no turning while held");
    }
}
