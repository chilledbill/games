using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Godot;
using StratosKingdom.Abilities;
using StratosKingdom.Camera;
using StratosKingdom.Characters;
using StratosKingdom.Core;
using StratosKingdom.InputSystem;
using StratosKingdom.Targeting;
using StratosKingdom.Tests.Framework;

namespace StratosKingdom.Tests.Integration;

/// <summary>
/// Tests that load the real Combat Lab scene and run real Godot physics (CharacterBody3D,
/// MoveAndSlide, ray queries). Spatial values use stated tolerances; action IDs and ticks are
/// checked exactly (Master v2.1 §3.2: physics is not assumed deterministic across machines).
/// </summary>
public static class IntegrationTests
{
    private const float Unit = 0.01f;

    public static IEnumerable<IntegrationTestCase> All()
    {
        yield return new IntegrationTestCase("I-01", "Idle on the floor stays grounded, no landing at spawn", IdleStaysGrounded);
        yield return new IntegrationTestCase("T01-e", "Real body runs 8 u/tick and faces the stick at 15 deg/tick", RunAndTurnInPhysics);
        yield return new IntegrationTestCase("T02-f", "Real body: held jump apex 1.85 m, landing starts the land action", HeldJumpInPhysics);
        yield return new IntegrationTestCase("T02-g", "Landing holds 14 ticks with the stick held, no slide when neutral", LandingHoldInPhysics);
        yield return new IntegrationTestCase("T02-h", "Jump out of the landing hold; airborne jump explained as MISSING_TAG", JumpOutOfLanding);
        yield return new IntegrationTestCase("T14-a", "Running into a wall stops at the wall (no tunneling)", WallBlocksMovement);
        yield return new IntegrationTestCase("I-02", "Jump onto the 1 m platform, walk off, fall and land", PlatformJumpAndWalkOff);
        yield return new IntegrationTestCase("T03-b", "Lock-on: acquire nearest, switch right/left, release on defeat", LockOnFlow);
        yield return new IntegrationTestCase("T15-a", "Soft target follows facing; occluded target is soft-ineligible but lockable", SoftTargetAndOcclusion);
        yield return new IntegrationTestCase("I-03", "Camera eye is pulled in front of the arena wall", CameraWallInArena);
        yield return new IntegrationTestCase("I-04", "Move stick is camera-relative and follows manual camera turns", CameraRelativeMovement);
        yield return new IntegrationTestCase("CAM-08", "Sustained forward run: straight path, camera yaw and distance stable", SustainedForwardRunCameraStable);
        yield return new IntegrationTestCase("CAM-09", "Forward run with pad noise and drift (conditioned): camera stays stable", ForwardRunWithDriftCameraStable);
        yield return new IntegrationTestCase("CAM-10", "A deliberate sideways angle still swings the camera behind", DeliberateAngleStillSwings);
        yield return new IntegrationTestCase("I-05", "Pause stops ticks; single step advances exactly one", PauseAndStep);
        yield return new IntegrationTestCase("I-06", "Slow motion keeps per-tick displacement identical", SlowMotionKeepsTicks);
        yield return new IntegrationTestCase("I-07", "Diagnostic export writes JSON with actors, inputs and trace", DiagnosticExport);
        yield return new IntegrationTestCase("I-08", "Input Monitor snapshot: per player, ticks and edge history match the frames", InputMonitorSnapshot);
        yield return new IntegrationTestCase("I-09", "Input Monitor open and sampled every tick does not change the simulation", InputMonitorIsReadOnly);
        yield return new IntegrationTestCase("T26-a", "Arena reset restores the initial state", ArenaReset);
        yield return new IntegrationTestCase("T25-b", "Two player actors share resources but not runtime state", TwoActorIsolation);
        yield return new IntegrationTestCase("T24-a", "Scripted scenario digest is identical on repeated runs", RepeatableScenario);
    }

    // ---- Movement ----

    private static async Task IdleStaysGrounded(IntegrationHarness h, TestContext t)
    {
        LabInstance lab = h.LoadLab();
        using var recorder = new TickRecorder(lab.World, lab.Player);
        await h.RunTicks(lab.World, 120);
        t.True(recorder.Samples.All(s => s.Grounded), "grounded on every tick");
        t.True(recorder.Samples.All(s => Mathf.Abs(s.Position.Y) < 0.002f), "feet stay on the floor");
        t.True(recorder.Samples.All(s => s.Action == string.Empty), "no landing or other action at spawn");
        await h.Unload(lab);
    }

    private static async Task RunAndTurnInPhysics(IntegrationHarness h, TestContext t)
    {
        LabInstance lab = h.LoadLab(_ => new ScriptedPad { Stick = new Vector2(1, 0) });
        using var recorder = new TickRecorder(lab.World, lab.Player);
        await h.RunTicks(lab.World, 40);
        List<TickSample> s = recorder.Samples;
        t.Near(8 * Unit, s[0].ActualDisplacement.X, 1e-3, "full run speed on the first tick");
        float maxError = s.Max(sample => Mathf.Abs(sample.ActualDisplacement.X - 8 * Unit));
        t.True(maxError < 1e-3f, $"every tick moves 8 u (max error {maxError / Unit:0.000} u)");
        t.Near(40 * 8 * Unit, s[^1].Position.X, 0.01, "40 ticks = 3.2 m");
        t.Near(-Mathf.Pi / 2.0f, s[5].FacingYaw, 1e-3, "faces +X after 6 ticks (90 / 15)");
        t.True(Mathf.Abs(s[4].FacingYaw + Mathf.Pi / 2.0f) > 0.01f, "still turning after 5 ticks");
        await h.Unload(lab);
    }

    private static async Task HeldJumpInPhysics(IntegrationHarness h, TestContext t)
    {
        LabInstance lab = h.LoadLab(tick => new ScriptedPad { Jump = tick < 100 });
        using var recorder = new TickRecorder(lab.World, lab.Player);
        await h.RunTicks(lab.World, 100);
        List<TickSample> s = recorder.Samples;
        int firstAirborne = s.FindIndex(sample => !sample.Grounded);
        TickSample apex = s.OrderByDescending(sample => sample.Position.Y).First();
        int touchdown = s.FindIndex(firstAirborne, sample => sample.Grounded);
        t.Equal("jump", s[0].Action, "jump action on the press tick");
        t.Equal(4, firstAirborne, "airborne from takeoff tick 4");
        t.Near(1.85, apex.Position.Y, 0.02, "apex height");
        t.True(touchdown >= 63 && touchdown <= 67, $"touchdown near frame 65 (got {touchdown})");
        t.True(touchdown + 1 < s.Count && s[touchdown + 1].Action == "land", "landing action starts the tick after touchdown");
        t.Note($"physics jump: airborne at {firstAirborne}, apex {apex.Position.Y:0.000} m at {apex.WorldTick}, touchdown {touchdown}");
        await h.Unload(lab);
    }

    private static async Task LandingHoldInPhysics(IntegrationHarness h, TestContext t)
    {
        // Run and jump with the stick held the whole time.
        LabInstance lab = h.LoadLab(tick => new ScriptedPad { Stick = new Vector2(1, 0), Jump = tick < 50 });
        using var recorder = new TickRecorder(lab.World, lab.Player);
        await h.RunTicks(lab.World, 110);
        List<TickSample> s = recorder.Samples;
        int landStart = s.FindIndex(sample => sample.Action == "land");
        t.Require(landStart > 0, "landing happened");
        List<TickSample> landing = s.Skip(landStart).TakeWhile(sample => sample.Action == "land").ToList();
        t.Equal(14, landing.Count, "landing lasts 14 ticks with the stick held");

        // Velocities are recomputed at 30 Hz. When the landing starts between two velocity ticks,
        // its first tick still carries the held air velocity (same as the reference algorithm);
        // every later landing tick is still.
        float firstTickDrift = AngleMath.ToPlanar(landing[0].ActualDisplacement).Length();
        float laterDrift = landing.Skip(1).Sum(sample => AngleMath.ToPlanar(sample.ActualDisplacement).Length());
        t.True(firstTickDrift <= 8 * Unit + 1e-3f, $"at most one held air tick on touchdown ({firstTickDrift / Unit:0.0} u)");
        t.True(laterDrift < 1e-3f, $"still for the rest of the hold (drift {laterDrift:0.0000} m)");
        t.Note($"landing started on world tick {landing[0].WorldTick} ({(landing[0].WorldTick % 2 == 0 ? "velocity tick" : "held tick")}); first-tick carry {firstTickDrift / Unit:0.0} u");
        int resumed = s.FindIndex(landStart + landing.Count, sample => sample.ActualDisplacement.X > 7 * Unit);
        t.True(resumed >= 0 && resumed - (landStart + landing.Count) <= 1, "runs again on the first velocity tick after the hold");

        // Neutral stick from well before touchdown: the landing plays out without sliding.
        h.SetScript(lab, tick => new ScriptedPad { Stick = tick < 20 ? new Vector2(1, 0) : Vector2.Zero, Jump = tick < 3 });
        recorder.Samples.Clear();
        await h.RunTicks(lab.World, 110);
        List<TickSample> neutral = recorder.Samples.Where(sample => sample.Action == "land").ToList();
        t.True(neutral.Count >= 20, $"neutral landing plays out ({neutral.Count} ticks)");
        t.True(neutral.Skip(1).All(sample => AngleMath.ToPlanar(sample.ActualDisplacement).Length() < 1e-4f), "no slide after the touchdown tick");
        await h.Unload(lab);
    }

    private static async Task JumpOutOfLanding(IntegrationHarness h, TestContext t)
    {
        int landingTick = -1;
        LabInstance lab = h.LoadLab();
        using var recorder = new TickRecorder(lab.World, lab.Player);

        // Phase 1: jump and press jump again while airborne (should be refused with a reason).
        h.SetScript(lab, tick => new ScriptedPad { Jump = tick is < 2 or (>= 20 and < 22) });
        await h.RunTicks(lab.World, 30);
        RejectedRequest[] rejections = lab.Player.Abilities!.RecentRejections.ToArray();
        t.True(rejections.Any(r => r.AbilityId == "jump" && r.Result.Failure == ActivationFailure.MissingTag),
            "airborne jump refused with MISSING_TAG (no Aerial Dodge equipped)");

        // Phase 2: wait for the landing, then press jump two ticks into it.
        h.SetScript(lab, _ => default);
        for (int guard = 0; guard < 80 && landingTick < 0; guard++)
        {
            await h.RunTicks(lab.World, 1);
            if (lab.Player.Abilities.ActiveExecution?.Ability.Id == "land")
            {
                landingTick = lab.World.WorldTick;
            }
        }

        t.Require(landingTick > 0, "landed");
        await h.RunTicks(lab.World, 1);
        h.SetScript(lab, tick => new ScriptedPad { Jump = tick == 0 });
        await h.RunTicks(lab.World, 1);
        t.Equal("jump", lab.Player.Abilities.ActiveExecution?.Ability.Id.ToString() ?? "none", "jump cancels the landing hold");
        t.Equal(AbilityEndReason.CancelledByNewAction, lab.Player.Abilities.LastEndedExecution?.EndReason ?? AbilityEndReason.None, "landing ended by cancel");
        await h.Unload(lab);
    }

    private static async Task WallBlocksMovement(IntegrationHarness h, TestContext t)
    {
        // East wall inner face is at x = 20; capsule radius 0.35.
        LabInstance lab = h.LoadLab(_ => new ScriptedPad { Stick = new Vector2(1, 0) });
        using var recorder = new TickRecorder(lab.World, lab.Player);
        await h.RunTicks(lab.World, 360);
        float maxX = recorder.Samples.Max(sample => sample.Position.X);
        t.True(maxX <= 20.0f - 0.35f + 0.01f, $"never passes the wall (max x {maxX:0.000})");
        t.True(recorder.Samples[^1].Position.X > 19.5f, "reached the wall");
        t.True(Mathf.Abs(recorder.Samples[^1].ActualDisplacement.X) < 1e-3f, "stopped against it");
        await h.Unload(lab);
    }

    private static async Task PlatformJumpAndWalkOff(IntegrationHarness h, TestContext t)
    {
        // Platform: 4 x 1 x 4 m centred at (8, 0.5, -6). Start west of it, facing +X.
        LabInstance lab = h.LoadLab();
        lab.Player.Movement!.TeleportTo(new Transform3D(new Basis(Vector3.Up, -Mathf.Pi / 2.0f), new Vector3(4.6f, 0, -6)));
        h.SetScript(lab, tick => new ScriptedPad
        {
            Stick = tick < 150 ? new Vector2(1, 0) : Vector2.Zero,
            Jump = tick is >= 2 and < 40,
        });
        using var recorder = new TickRecorder(lab.World, lab.Player);
        await h.RunTicks(lab.World, 160);
        List<TickSample> s = recorder.Samples;
        bool stoodOnPlatform = s.Any(sample => sample.Grounded && Mathf.Abs(sample.Position.Y - 1.0f) < 0.02f);
        t.True(stoodOnPlatform, "landed on top of the platform (y = 1 m)");
        int onPlatform = s.FindIndex(sample => sample.Grounded && Mathf.Abs(sample.Position.Y - 1.0f) < 0.02f);
        int walkedOff = s.FindIndex(onPlatform, sample => !sample.Grounded && sample.Position.Y < 1.0f);
        t.True(walkedOff > onPlatform, "walked off the far edge");
        t.True(s[^1].Grounded && Mathf.Abs(s[^1].Position.Y) < 0.02f, "fell and landed on the floor");
        t.True(lab.World.Trace.Recent(200).Any(entry => entry.Message.Contains("walked off")), "walk-off traced");
        await h.Unload(lab);
    }

    // ---- Targeting ----

    private static async Task LockOnFlow(IntegrationHarness h, TestContext t)
    {
        // Default layout: A (0,0,-3), B (2.5,0,-5) to the right, C (-3,0,-6) to the left.
        LabInstance lab = h.LoadLab(tick => new ScriptedPad
        {
            LockOn = tick == 2,
            SwitchRight = tick == 6,
            SwitchLeft = tick == 10,
        });
        TargetingController targeting = lab.Player.Targeting!;
        await h.RunTicks(lab.World, 4);
        t.Equal(lab.Dummy(0).Id, targeting.HardLock, "lock picks the nearest (A)");
        await h.RunTicks(lab.World, 4);
        t.Equal(lab.Dummy(1).Id, targeting.HardLock, "switch right -> B");
        await h.RunTicks(lab.World, 4);
        t.Equal(lab.Dummy(0).Id, targeting.HardLock, "switch left from B -> A (smallest turn)");
        await h.RunTicks(lab.World, 30);
        t.True(lab.Context.CameraRig!.Model!.IsLockFraming, "camera in lock-on framing");

        lab.Dummy(0).Targetable!.SetDefeated(true);
        await h.RunTicks(lab.World, 1);
        t.Equal(ActorId.None, targeting.HardLock, "lock released when the target is defeated");
        t.True(targeting.LastEventDescription.Contains("released"), $"reason shown: {targeting.LastEventDescription}");
        await h.RunTicks(lab.World, 2);
        t.False(lab.Context.CameraRig.Model.IsLockFraming, "camera back to free follow");
        await h.Unload(lab);
    }

    private static async Task SoftTargetAndOcclusion(IntegrationHarness h, TestContext t)
    {
        LabInstance lab = h.LoadLab();
        lab.Lab.ApplyLayout(1); // distance ladder: A at 1.2 m ahead
        await h.RunTicks(lab.World, 2);
        TargetingController targeting = lab.Player.Targeting!;
        t.Equal(lab.Dummy(0).Id, targeting.SoftTarget, "soft target = A (1.2 m ahead)");

        // Walk away toward +Z: A ends up behind, outside the facing cone.
        h.SetScript(lab, _ => new ScriptedPad { Stick = new Vector2(0, 0.3f) });
        await h.RunTicks(lab.World, 20);
        t.Equal(ActorId.None, targeting.SoftTarget, "no soft target behind the player");

        // Occlusion: dummy A behind the inner wall (z = 8). Wider soft range on a copy of the settings.
        var settings = (TargetingSettings)targeting.Settings!.Duplicate();
        settings.SoftRangeMeters = 5.0f;
        targeting.ReloadSettings(settings);
        lab.Lab.ApplyLayout(4);
        await h.RunTicks(lab.World, 2);
        lab.Player.Movement!.TeleportTo(new Transform3D(new Basis(Vector3.Up, Mathf.Pi), new Vector3(0, 0, 6.0f)));
        h.SetScript(lab, tick => new ScriptedPad { LockOn = tick == 3 });
        await h.RunTicks(lab.World, 2);
        CandidateEvaluation occluded = targeting.LastSoftEvaluations.FirstOrDefault(e => e.Id == lab.Dummy(0).Id);
        t.True(occluded.Reason?.Contains("occluded") == true, $"A is occluded by the wall ({occluded.Reason})");
        t.Equal(ActorId.None, targeting.SoftTarget, "no soft target through the wall");
        await h.RunTicks(lab.World, 3);
        t.Equal(lab.Dummy(0).Id, targeting.HardLock, "hard lock ignores occlusion (reference behavior, configurable)");
        await h.Unload(lab);
    }

    // ---- Camera ----

    private static async Task CameraWallInArena(IntegrationHarness h, TestContext t)
    {
        // South wall inner face at z = 20. Player at z = 18 facing -Z: the default eye (+4.2 m) is behind the wall.
        LabInstance lab = h.LoadLab();
        lab.Player.Movement!.TeleportTo(new Transform3D(Basis.Identity, new Vector3(0, 0, 18)));
        lab.Context.CameraRig!.SnapBehindSubject();
        await h.RunTicks(lab.World, 30);
        Vector3 eye = lab.Context.CameraRig.Model!.Eye;
        t.True(eye.Z <= 20.0f - 0.04f, $"eye pulled in front of the wall (z = {eye.Z:0.000})");
        t.True(lab.Context.CameraRig.Model.LastTickWallHit, "wall hit flagged");
        await h.Unload(lab);
    }

    private static async Task CameraRelativeMovement(IntegrationHarness h, TestContext t)
    {
        LabInstance lab = h.LoadLab(_ => new ScriptedPad { Stick = new Vector2(0, 1) }, worldSpaceStick: false);
        await h.RunTicks(lab.World, 10);
        Vector3 forwardMove = lab.Player.Movement!.LastActualDisplacement;
        t.True(forwardMove.Z < -0.07f && Mathf.Abs(forwardMove.X) < 0.01f, $"stick up moves away from the camera (-Z): {forwardMove}");

        // Turn the camera 90 degrees right with the right stick (3 deg/tick for 30 ticks), standing still.
        h.SetScript(lab, tick => new ScriptedPad { LookStick = tick < 30 ? new Vector2(1, 0) : Vector2.Zero }, worldSpaceStick: false);
        await h.RunTicks(lab.World, 60);
        h.SetScript(lab, _ => new ScriptedPad { Stick = new Vector2(0, 1) }, worldSpaceStick: false);
        await h.RunTicks(lab.World, 4);
        Vector3 turnedMove = lab.Player.Movement.LastActualDisplacement;
        t.True(turnedMove.X > 0.07f, $"after turning the view right, stick up moves +X: {turnedMove}");
        await h.Unload(lab);
    }

    /// <summary>Per-tick camera and body readings for the camera stability tests.</summary>
    private readonly record struct CameraSample(int Tick, float Yaw, float ViewYaw, float Facing, float Distance, float EyeLookPlanar, float EyeHeight, Vector3 Position, bool WallHit);

    /// <summary>
    /// Runs the lab with a camera-relative (device-space) stick, no lock-on, right stick neutral,
    /// from (-15, 0, 14) facing -Z down an unobstructed lane (the eye starts 4.2 m behind,
    /// clear of the south wall at z = 20), and records the camera every tick.
    /// </summary>
    private static async Task<(List<CameraSample> Samples, bool LockStayedOff)> RunForwardLane(IntegrationHarness h, System.Func<int, Vector2> stick, int ticks)
    {
        LabInstance lab = h.LoadLab(tick => new ScriptedPad { Stick = stick(tick) }, worldSpaceStick: false);
        lab.Player.Movement!.TeleportTo(new Transform3D(Basis.Identity, new Vector3(-15, 0, 14)));
        lab.Context.CameraRig!.SnapBehindSubject();
        var samples = new List<CameraSample>();
        void Record(int tick)
        {
            Kh2CameraModel model = lab.Context.CameraRig.Model!;
            Vector3 feet = lab.Player.GlobalPosition;
            samples.Add(new CameraSample(
                tick,
                model.Yaw,
                AngleMath.YawFromDirection(model.PlanarViewForward),
                lab.Player.FacingYaw,
                model.Distance,
                AngleMath.ToPlanar(model.LookPoint - model.Eye).Length(),
                model.Eye.Y - feet.Y,
                feet,
                model.LastTickWallHit));
        }

        lab.World.TickCompleted += Record;
        await h.RunTicks(lab.World, ticks);
        lab.World.TickCompleted -= Record;
        bool lockStayedOff = !lab.Player.Targeting!.HardLock.IsValid;
        await h.Unload(lab);
        return (samples, lockStayedOff);
    }

    private static float MaxAbsDegrees(IEnumerable<float> radians, float reference) =>
        radians.Max(value => Mathf.Abs(Mathf.RadToDeg(AngleMath.Wrap(value - reference))));

    private static void CheckStraightAndStable(TestContext t, (List<CameraSample> Samples, bool LockStayedOff) run, string label)
    {
        List<CameraSample> s = run.Samples;
        t.True(run.LockStayedOff, $"{label}: no hard lock during the run");
        float yawDeviation = MaxAbsDegrees(s.Select(x => x.Yaw), 0.0f);
        float viewDeviation = MaxAbsDegrees(s.Select(x => x.ViewYaw), 0.0f);
        float facingDeviation = MaxAbsDegrees(s.Select(x => x.Facing), 0.0f);
        float lateral = s.Max(x => Mathf.Abs(x.Position.X + 15.0f));
        float distanceChange = s.Max(x => Mathf.Abs(x.Distance - 4.2f));
        List<CameraSample> settled = s.Where(x => x.Tick >= 120).ToList();
        float trailSpread = settled.Max(x => x.EyeLookPlanar) - settled.Min(x => x.EyeLookPlanar);
        float heightSpread = s.Max(x => x.EyeHeight) - s.Min(x => x.EyeHeight);

        t.True(yawDeviation < 0.01f, $"{label}: camera yaw stays put (max {yawDeviation:0.000} deg)");
        t.True(viewDeviation < 0.01f, $"{label}: view direction stays put (max {viewDeviation:0.000} deg)");
        t.True(facingDeviation < 0.01f, $"{label}: facing stays straight (max {facingDeviation:0.000} deg)");
        t.True(lateral < 0.005f, $"{label}: path stays straight (sideways {lateral * 100:0.00} cm)");
        t.True(distanceChange < 1e-5f, $"{label}: logical camera distance unchanged (max change {distanceChange:0.00000} m)");
        t.True(trailSpread < 0.005f, $"{label}: no distance oscillation once settled (spread {trailSpread * 100:0.00} cm)");
        t.True(heightSpread < 0.005f, $"{label}: eye height constant (spread {heightSpread * 100:0.00} cm)");
        t.True(s[^1].Position.Z < -15.0f, $"{label}: actually ran the lane (z = {s[^1].Position.Z:0.0})");
        t.True(s.All(x => !x.WallHit), $"{label}: unobstructed (no camera wall hits)");
        t.Note($"{label}: yaw {yawDeviation:0.000} deg, sideways {lateral * 100:0.00} cm, steady eye trail {settled[^1].EyeLookPlanar:0.000} m (spring lag at run speed)");
    }

    private static async Task SustainedForwardRunCameraStable(IntegrationHarness h, TestContext t)
    {
        CheckStraightAndStable(t, await RunForwardLane(h, _ => new Vector2(0, 1), 380), "clean stick");
    }

    private static async Task ForwardRunWithDriftCameraStable(IntegrationHarness h, TestContext t)
    {
        // A worn pad held straight forward: constant sideways drift plus jitter, |x| <= 0.15,
        // passed through the same conditioning PlayerInputSource applies to a real pad.
        var rng = new RandomNumberGenerator { Seed = 20261209 };
        var run = await RunForwardLane(h, _ =>
        {
            var raw = new Vector2(0.08f + rng.RandfRange(-0.07f, 0.07f), rng.RandfRange(0.97f, 1.0f));
            return StickConditioner.Condition(raw, PlayerInputSource.DefaultMoveStickAxisDeadZone);
        }, 380);
        CheckStraightAndStable(t, run, "drifting stick");
    }

    private static async Task DeliberateAngleStillSwings(IntegrationHarness h, TestContext t)
    {
        // Pushing up-and-right on purpose: KH2 curves the run and swings the camera behind.
        Vector2 conditioned = StickConditioner.Condition(new Vector2(0.5f, 0.85f), PlayerInputSource.DefaultMoveStickAxisDeadZone);
        List<CameraSample> samples = (await RunForwardLane(h, _ => conditioned, 150)).Samples;
        float turned = Mathf.RadToDeg(Mathf.Abs(AngleMath.Wrap(samples[^1].Yaw - samples[0].Yaw)));
        t.True(turned > 20.0f, $"camera swung toward the facing ({turned:0.0} deg in 150 ticks)");
        float lastStep = Mathf.RadToDeg(Mathf.Abs(AngleMath.Wrap(samples[^1].Yaw - samples[^2].Yaw)));
        // Swing step = 2 (|x|+1)(|y|+1) tilt x 0.25 deg, so never above 2 deg/tick.
        t.True(lastStep <= 2.0f + 1e-3f, $"swing rate within KH2's formula cap ({lastStep:0.00} deg/tick)");
    }

    // ---- World tools ----

    private static async Task PauseAndStep(IntegrationHarness h, TestContext t)
    {
        LabInstance lab = h.LoadLab(_ => new ScriptedPad { Stick = new Vector2(1, 0) });
        await h.RunTicks(lab.World, 5);
        lab.World.SetPaused(true);
        int pausedAt = lab.World.WorldTick;
        Vector3 position = lab.Player.GlobalPosition;
        await h.RunFrames(10);
        t.Equal(pausedAt, lab.World.WorldTick, "no ticks while paused");
        t.Near(0.0, (lab.Player.GlobalPosition - position).Length(), 1e-6, "no movement while paused");
        lab.World.RequestSingleStep();
        await h.RunFrames(3);
        t.Equal(pausedAt + 1, lab.World.WorldTick, "single step advances exactly one tick");
        lab.World.SetPaused(false);
        await h.Unload(lab);
    }

    private static async Task SlowMotionKeepsTicks(IntegrationHarness h, TestContext t)
    {
        LabInstance lab = h.LoadLab(_ => new ScriptedPad { Stick = new Vector2(1, 0) });
        lab.World.SetSlowMotion(0.25f);
        using var recorder = new TickRecorder(lab.World, lab.Player);
        await h.RunTicks(lab.World, 20);
        t.Equal(15, Engine.PhysicsTicksPerSecond, "physics frames slowed to 15 per second");
        float maxError = recorder.Samples.Max(sample => Mathf.Abs(sample.ActualDisplacement.X - 8 * Unit));
        t.True(maxError < 1e-3f, $"each tick still moves 8 u (max error {maxError / Unit:0.000} u)");
        lab.World.SetSlowMotion(1.0f);
        await h.Unload(lab);
        t.Equal(60, Engine.PhysicsTicksPerSecond, "physics rate restored");
    }

    private static async Task DiagnosticExport(IntegrationHarness h, TestContext t)
    {
        LabInstance lab = h.LoadLab(tick => new ScriptedPad { Jump = tick == 3, Attack = tick == 5 });
        await h.RunTicks(lab.World, 20);
        string path = Debug.DiagnosticExporter.Export(lab.World, "test");
        t.Require(!string.IsNullOrEmpty(path) && System.IO.File.Exists(path), "file written");
        var json = new Json();
        t.Require(json.Parse(System.IO.File.ReadAllText(path)) == Error.Ok, "valid JSON");
        var root = (Godot.Collections.Dictionary)json.Data;
        t.Equal(4, ((Godot.Collections.Array)root["actors"]).Count, "player + 3 dummies");
        string text = System.IO.File.ReadAllText(path);
        // Attack pressed during the jump: the combo picks a ground row and the ASC explains the refusal.
        t.True(text.Contains("ground_slash") && (text.Contains("CANCEL_CLOSED") || text.Contains("MISSING_TAG")), "attack refusal explained in the export");
        t.True(text.Contains("jump=pressed"), "input edges recorded");
        t.True(text.Contains("RunSpeedUnitsPerTick"), "tuning values in use recorded");
        System.IO.File.Delete(path);
        await h.Unload(lab);
    }

    private static async Task InputMonitorSnapshot(IntegrationHarness h, TestContext t)
    {
        LabInstance lab = h.LoadLab(tick => new ScriptedPad { Jump = tick is >= 3 and < 6, LockOn = tick == 8, TargetModifier = tick >= 9 });
        var second = new PlayerContext { PlayerIndex = 1, Pawn = lab.Player };
        await h.RunTicks(lab.World, 12);
        PlayerInputMonitorSnapshot snapshot = lab.Context.GetInputMonitorSnapshot();
        t.Equal(0, snapshot.PlayerIndex, "player slot");
        t.Equal(lab.World.WorldTick - 1, snapshot.LastFrameTick, "last frame is the last tick that ran");
        t.True(snapshot.Device == null, "scripted source: no device section");
        t.True(snapshot.LastFrame.TargetModifierHeld, "RT modifier shown as held");
        string history = string.Join(" ", snapshot.RecentEdges.Select(edge => $"{edge.WorldTick}:{edge.Button}:{(edge.Pressed ? "down" : "up")}"));
        t.True(history.Contains("3:Jump:down") && history.Contains("6:Jump:up") && history.Contains("8:Lock:down") && history.Contains("9:Lock:up"),
            $"edge history with ticks ({history})");
        t.Equal(1, second.GetInputMonitorSnapshot().PlayerIndex, "a second context reports its own slot");
        t.Equal(0, second.GetInputMonitorSnapshot().RecentEdges.Count, "and its own (empty) history");
        second.Free();
        await h.Unload(lab);
    }

    private static async Task InputMonitorIsReadOnly(IntegrationHarness h, TestContext t)
    {
        string baseline = await RenderRateScenario.RunAndDigest(h, t);
        string withMonitor = await RenderRateScenario.RunAndDigest(h, t, lab =>
        {
            lab.Lab.InputMonitor!.Visible = true;
            return new MonitorSampler(lab);
        });
        t.Equal(baseline, withMonitor, "identical simulation trace with the monitor open and sampled every tick");
    }

    /// <summary>Samples the Input Monitor snapshot after every tick until disposed.</summary>
    private sealed class MonitorSampler : System.IDisposable
    {
        private readonly LabInstance _lab;

        public MonitorSampler(LabInstance lab)
        {
            _lab = lab;
            _lab.World.TickCompleted += Sample;
        }

        public void Dispose() => _lab.World.TickCompleted -= Sample;

        private void Sample(int tick) => _lab.Context.GetInputMonitorSnapshot();
    }

    private static async Task ArenaReset(IntegrationHarness h, TestContext t)
    {
        LabInstance lab = h.LoadLab(tick => new ScriptedPad { Stick = new Vector2(0.6f, 0.6f), Jump = tick < 10, LockOn = tick == 1 });
        Transform3D spawn = lab.Player.SpawnTransform;
        float cameraYawAtStart = lab.Context.CameraRig!.Model!.Yaw;
        await h.RunTicks(lab.World, 12);
        t.Require(lab.Player.Targeting!.HardLock.IsValid && !lab.Player.IsGrounded, "state changed before reset");
        lab.Dummy(2).Targetable!.SetDefeated(true);

        h.SetScript(lab, _ => default);
        lab.World.RequestReset();
        lab.World.SetPaused(true);
        await h.RunFrames(2);
        t.Equal(0, lab.World.WorldTick, "world clock restarted");
        t.Near(0.0, (lab.Player.GlobalPosition - spawn.Origin).Length(), 1e-4, "player back at spawn");
        t.Near(spawn.Basis.GetEuler().Y, lab.Player.FacingYaw, 1e-4, "spawn facing");
        t.True(lab.Player.IsGrounded, "grounded");
        t.True(lab.Player.Abilities!.ActiveExecution == null, "no action");
        t.Equal(AbilityEndReason.Reset, lab.Player.Abilities.LastEndedExecution?.EndReason ?? AbilityEndReason.Reset, "interrupted by reset if one was active");
        t.False(lab.Player.Targeting.HardLock.IsValid, "lock cleared");
        t.True(lab.Dummy(2).Targetable!.IsTargetable, "defeated dummy restored");
        t.Near(cameraYawAtStart, lab.Context.CameraRig.Model.Yaw, 1e-4, "camera behind the player again");
        t.Equal(100, lab.Player.Abilities.Attributes.Hp, "HP restored");

        lab.World.SetPaused(false);
        using var recorder = new TickRecorder(lab.World, lab.Player);
        await h.RunTicks(lab.World, 30);
        t.True(recorder.Samples.All(s => s.Grounded && s.Action == string.Empty), "idle after reset: no landing, no action");
        await h.Unload(lab);
    }

    private static async Task TwoActorIsolation(IntegrationHarness h, TestContext t)
    {
        LabInstance lab = h.LoadLab(tick => new ScriptedPad { Jump = tick < 30, LockOn = tick == 1 });

        // Second player actor and context, wired like the first but without a camera.
        var playerScene = GD.Load<PackedScene>("res://Scenes/Characters/Player.tscn");
        var second = playerScene.Instantiate<CombatActor>();
        second.DisplayName = "Player 2";
        lab.Lab.AddChild(second);
        second.GlobalPosition = new Vector3(-5, 0, 5);
        lab.World.RegisterActor(second);
        var secondContext = new PlayerContext { PlayerIndex = 1, Pawn = second };
        lab.Lab.AddChild(secondContext);
        lab.World.RegisterPlayer(secondContext);
        secondContext.SetCommandSource(new ScriptedCommandSource(_ => new ScriptedPad { Stick = new Vector2(1, 0) }));

        MovementParameters shared = lab.Player.Movement!.Parameters!;
        float sharedRun = shared.RunSpeedUnitsPerTick;
        await h.RunTicks(lab.World, 20);

        t.True(ReferenceEquals(shared, second.Movement!.Parameters), "both actors use the same authored resource");
        t.Equal(sharedRun, shared.RunSpeedUnitsPerTick, "shared resource not written");
        t.False(lab.Player.IsGrounded, "P1 is jumping");
        t.True(second.IsGrounded, "P2 is running on the ground");
        t.Near(-5 + 20 * 8 * Unit, second.GlobalPosition.X, 0.01, "P2 moved 20 ticks of run");
        t.Near(0.0, AngleMath.ToPlanar(lab.Player.GlobalPosition).Length(), 0.01, "P1 did not move horizontally");
        t.True(lab.Player.Targeting!.HardLock.IsValid, "P1 locked on");
        t.False(second.Targeting!.HardLock.IsValid, "P2 has its own (empty) lock");
        t.True(lab.Player.Abilities!.ActiveExecution != second.Abilities!.ActiveExecution || lab.Player.Abilities.ActiveExecution == null, "separate executions");
        t.False(ReferenceEquals(lab.Player.Abilities.Tags, second.Abilities.Tags), "separate tag containers");
        t.True(lab.Player.Id != second.Id, $"distinct actor ids ({lab.Player.Id}, {second.Id})");
        await h.Unload(lab);
    }

    private static async Task RepeatableScenario(IntegrationHarness h, TestContext t)
    {
        string first = await RenderRateScenario.RunAndDigest(h, t);
        string second = await RenderRateScenario.RunAndDigest(h, t);
        t.Equal(first, second, "same digest on a second run in the same build");
        t.Note($"scenario digest {first} (compare across --fixed-fps with Tools/run_render_rate_check.sh)");
    }
}
