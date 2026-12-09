using Godot;
using StratosKingdom.Core;

namespace StratosKingdom.Characters;

/// <summary>Per-tick input to the locomotion model.</summary>
public readonly record struct LocomotionInput(Vector2 MoveWorld, bool JumpHeld, MotionRequest Request);

/// <summary>What happened when the body's collision result was fed back.</summary>
public enum ContactChange
{
    None,
    Landed,
    WalkedOffLedge,
    HitCeiling,
}

/// <summary>
/// KH2 base-form locomotion math for one actor, independent of Godot physics so it can be
/// tested exactly (adapted from the reference <c>character-core</c> controller, MIT).
///
/// This is a helper owned by <see cref="MovementController"/>; it is not an authority of its
/// own. It computes the intended displacement for a tick; the controller applies it with
/// <c>MoveAndSlide</c> and feeds the collision result back through <see cref="ApplyContact"/>.
///
/// Rules reproduced (REF-EXE unless noted):
/// <list type="bullet">
/// <item>Ground velocity is the stick direction times walk or run speed: instant start and stop.</item>
/// <item>Facing turns toward the stick separately, capped per tick, every tick.</item>
/// <item>Velocities are recomputed every second tick (30 Hz) and held across both ticks.</item>
/// <item>Air steering: v = 0.9 v + 0.1 target with the stick, v = 0.95 v without it.</item>
/// <item>Jump arc per <see cref="JumpArc"/>, with variable height on early release.</item>
/// </list>
/// </summary>
public sealed class LocomotionModel
{
    private bool _jumpHeld;
    private bool _jumpReleased;
    private bool _drivenRising;

    public LocomotionModel(LocomotionConstants constants)
    {
        Constants = constants;
    }

    public LocomotionConstants Constants { get; private set; }

    /// <summary>Facing yaw in Godot convention (see <see cref="AngleMath"/>).</summary>
    public float FacingYaw { get; set; }

    /// <summary>Planar velocity in meters per tick (X = world x, Y = world z).</summary>
    public Vector2 HorizontalVelocity { get; private set; }

    /// <summary>Vertical velocity in meters per tick.</summary>
    public float VerticalVelocity { get; private set; }

    public JumpArc? Arc { get; private set; }

    public bool IsAirborne { get; private set; }

    /// <summary>Movement ticks advanced. Drives the 30 Hz velocity cadence.</summary>
    public int MovementTick { get; private set; }

    /// <summary>Speed class chosen at the last velocity update (for the overlay).</summary>
    public string LastSpeedClass { get; private set; } = "idle";

    /// <summary>What gravity did on the last step (display only).</summary>
    public GravityPolicy LastGravity { get; private set; } = GravityPolicy.Grounded;

    public bool IsJumpButtonTracked => _jumpHeld;

    /// <summary>True on ticks where velocities are recomputed (the 30 Hz cadence).</summary>
    public bool IsVelocityUpdateTick => MovementTick % Constants.VelocityUpdateIntervalTicks == 0;

    public void ReplaceConstants(LocomotionConstants constants)
    {
        Constants = constants;
    }

    public void Reset(float facingYaw)
    {
        FacingYaw = facingYaw;
        HorizontalVelocity = Vector2.Zero;
        VerticalVelocity = 0.0f;
        Arc = null;
        IsAirborne = false;
        MovementTick = 0;
        _jumpHeld = false;
        _jumpReleased = false;
        _drivenRising = false;
        LastSpeedClass = "idle";
        LastGravity = GravityPolicy.Grounded;
    }

    /// <summary>
    /// Called when a jump action starts (button press). Records whether the button is still
    /// held, for the variable-height rule.
    /// </summary>
    public void OnJumpActionStarted(bool jumpHeldNow)
    {
        if (Constants.CountJumpReleaseDuringTakeoff)
        {
            // PORT-ONLY behavior of the reference host: tracking starts at the press.
            _jumpHeld = jumpHeldNow;
            _jumpReleased = !jumpHeldNow;
        }
    }

    /// <summary>Starts the airborne arc of a button jump at its takeoff frame.</summary>
    public void BeginButtonJump(bool jumpHeldNow)
    {
        Arc = JumpArc.Start(Constants.JumpHeight, Constants.Gravity, holdable: true);
        IsAirborne = true;
        if (!Constants.CountJumpReleaseDuringTakeoff)
        {
            // REF-EXE reading: the hold flag only starts with the airborne jump, so a release
            // made during the takeoff frames does not count. Only a release edge after this
            // point shortens the jump; a button already up at takeoff gives the full height.
            _jumpHeld = jumpHeldNow;
            _jumpReleased = false;
        }
    }

    /// <summary>
    /// Computes this tick's intended displacement in meters. Call once per (unfrozen) tick.
    /// </summary>
    public Vector3 Step(in LocomotionInput input)
    {
        // 1. Variable jump height. The release is tracked every tick; the cut is only applied to
        //    a free jump (no action owning the motion). Order follows the reference step().
        if (_jumpHeld && !input.JumpHeld)
        {
            _jumpHeld = false;
            _jumpReleased = true;
        }

        if (IsAirborne && input.Request.Owner == Abilities.ExecutionId.None)
        {
            ApplyEarlyJumpRelease();
        }

        if (input.Request.SetFacingYaw is { } setYaw)
        {
            FacingYaw = AngleMath.Wrap(setYaw);
        }

        if (input.Request.Horizontal == HorizontalMotionPolicy.Driven)
        {
            return StepDriven(input.Request);
        }

        _drivenRising = false;

        // 2. Facing turns every tick (60 Hz), separately from velocity.
        bool stickMoving = input.MoveWorld.Length() > Constants.MoveTiltDeadZone;
        if (stickMoving && input.Request.AllowTurning)
        {
            float stickYaw = AngleMath.YawFromDirection(input.MoveWorld);
            FacingYaw = AngleMath.TurnToward(FacingYaw, stickYaw, Constants.TurnRate);
        }

        // 3. Velocities are recomputed at 30 Hz and held for both ticks.
        if (IsVelocityUpdateTick)
        {
            RecomputeVelocities(input);
        }

        MovementTick++;
        LastGravity = DescribeGravity();
        return new Vector3(HorizontalVelocity.X, VerticalVelocity, HorizontalVelocity.Y);
    }

    /// <summary>
    /// Lab flyer: holds the given vertical step (toward its hover height) with no gravity and no
    /// horizontal drift. Owned by MovementController (the actor has no action running).
    /// </summary>
    public Vector3 StepHover(float verticalMeters)
    {
        Arc = null;
        _drivenRising = false;
        HorizontalVelocity = Vector2.Zero;
        VerticalVelocity = verticalMeters;
        LastSpeedClass = "hover";
        LastGravity = GravityPolicy.Hover;
        MovementTick++;
        return new Vector3(0.0f, verticalMeters, 0.0f);
    }

    /// <summary>
    /// A tick in hitstop: nothing moves and no clock advances (the 30 Hz cadence resumes
    /// exactly where it stopped). Velocities are kept for after the freeze.
    /// </summary>
    public Vector3 StepFrozen() => Vector3.Zero;

    /// <summary>
    /// Feeds back the body's state after collision. <paramref name="grounded"/> is the engine's
    /// floor contact; an arc that is still rising keeps the actor airborne (reference rule).
    /// </summary>
    public ContactChange ApplyContact(bool grounded, bool hitCeiling)
    {
        var change = ContactChange.None;
        if (hitCeiling && Arc is { IsRising: true, Time: > 0.0f })
        {
            // PROVISIONAL simplification of KH2's ceiling rule (rise under 49% of the intended
            // height, then a fall from rest and a 16-frame command lock): fall from rest now.
            Arc = JumpArc.Fall();
            VerticalVelocity = 0.0f;
            change = ContactChange.HitCeiling;
        }

        bool rising = Arc?.IsRising ?? _drivenRising;
        bool wasAirborne = IsAirborne;
        IsAirborne = !grounded || rising;

        if (wasAirborne && !IsAirborne)
        {
            Arc = null;
            VerticalVelocity = 0.0f;
            return ContactChange.Landed;
        }

        if (!wasAirborne && IsAirborne && !rising)
        {
            // Walked off a ledge: the same fall from rest starts at the next velocity tick.
            return ContactChange.WalkedOffLedge;
        }

        return change;
    }

    private void ApplyEarlyJumpRelease()
    {
        if (Arc is not { Holdable: true })
        {
            return;
        }

        bool cutWindowOpen = Arc.Time > Constants.JumpReleaseMinRiseTicks
            && Arc.Time < Arc.Uptime - Constants.JumpReleaseApexMarginTicks;
        if (_jumpReleased && cutWindowOpen)
        {
            // The rest of the rise becomes a small hop from the current height.
            _jumpReleased = false;
            Arc = JumpArc.Start(Constants.JumpReleaseHopHeight, Constants.Gravity, holdable: false);
        }
        else if (Arc.Time >= Arc.Uptime - Constants.JumpReleaseApexMarginTicks)
        {
            // Held to within the apex margin: full height, no more cut possible.
            Arc.StopBeingHoldable();
        }
    }

    private void RecomputeVelocities(in LocomotionInput input)
    {
        float deltaTicks = Constants.VelocityUpdateIntervalTicks;
        float tilt = Mathf.Min(input.MoveWorld.Length(), 1.0f);
        bool stickMoving = tilt > Constants.MoveTiltDeadZone;
        Vector2 stickDirection = stickMoving ? input.MoveWorld.Normalized() : Vector2.Zero;
        float groundSpeed = !stickMoving ? 0.0f : tilt >= Constants.RunTiltThreshold ? Constants.RunSpeed : Constants.WalkSpeed;
        LastSpeedClass = !stickMoving ? "idle" : tilt >= Constants.RunTiltThreshold ? "run" : "walk";

        switch (input.Request.Horizontal)
        {
            case HorizontalMotionPolicy.Hold:
                HorizontalVelocity = Vector2.Zero;
                break;
            case HorizontalMotionPolicy.Locomotion when IsAirborne:
                HorizontalVelocity = stickMoving
                    ? HorizontalVelocity * Constants.AirSteerKeep + stickDirection * groundSpeed * (1.0f - Constants.AirSteerKeep)
                    : HorizontalVelocity * Constants.AirNoInputDrag;
                break;
            default:
                // Base form: acceleration and brake are zero (REF-DATA), so ground velocity is
                // the stick target with no easing. Do not smooth this for looks.
                HorizontalVelocity = stickDirection * groundSpeed;
                break;
        }

        RecomputeVertical();
    }

    private void RecomputeVertical()
    {
        float deltaTicks = Constants.VelocityUpdateIntervalTicks;
        if (!IsAirborne)
        {
            VerticalVelocity = 0.0f;
            return;
        }

        Arc ??= JumpArc.Fall();
        VerticalVelocity = Arc.Advance(deltaTicks, Constants.Gravity, Constants.FallMax) / deltaTicks;
    }

    /// <summary>
    /// Ability-driven tick (root motion, hit-back, launch, attack hops). The planar displacement
    /// is used as given; it is also stored as the held velocity so the 30 Hz hold after the action
    /// is continuous. Vertical, in order:
    /// <list type="bullet">
    /// <item>a new arc (<see cref="MotionRequest.StartArcHeight"/>): an attack hop, non-holdable;</item>
    /// <item>replaced by the request (launch flight, <see cref="MotionRequest.DriveVertical"/>);</item>
    /// <item>suspended (no-gravity window): speed 0, the arc paused;</item>
    /// <item>otherwise the normal gravity cadence.</item>
    /// </list>
    /// </summary>
    private Vector3 StepDriven(in MotionRequest request)
    {
        Vector3 displacement = request.Displacement;
        HorizontalVelocity = new Vector2(displacement.X, displacement.Z);
        LastSpeedClass = "driven";
        _drivenRising = false;
        bool arcStarted = false;
        if (request.StartArcHeight > 0.0f)
        {
            Arc = JumpArc.Start(request.StartArcHeight, Constants.Gravity, holdable: false);
            IsAirborne = true;
            arcStarted = true;
        }

        if (request.DriveVertical)
        {
            Arc = null;
            VerticalVelocity = displacement.Y;
            _drivenRising = displacement.Y > 0.0f;
            if (_drivenRising)
            {
                IsAirborne = true;
            }

            LastGravity = GravityPolicy.Driven;
        }
        else if (request.SuspendGravity && IsAirborne)
        {
            // KH2's no-gravity range: nothing advances the arc, so it resumes where it stopped.
            VerticalVelocity = 0.0f;
            LastGravity = GravityPolicy.Suspended;
        }
        else
        {
            if (arcStarted || IsVelocityUpdateTick)
            {
                RecomputeVertical();
            }

            LastGravity = DescribeGravity();
        }

        MovementTick++;
        return new Vector3(displacement.X, VerticalVelocity, displacement.Z);
    }

    private GravityPolicy DescribeGravity()
    {
        if (!IsAirborne)
        {
            return GravityPolicy.Grounded;
        }

        return Arc is { IsRising: true } ? GravityPolicy.Rising : GravityPolicy.Falling;
    }
}