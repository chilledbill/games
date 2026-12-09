using Godot;
using StratosKingdom.Core;
using StratosKingdom.InputSystem;

namespace StratosKingdom.Characters;

/// <summary>
/// Sole authority over normal character movement and physical body integration
/// (Runtime v0.2 §4). It is the only gameplay code that writes the CharacterBody3D's velocity,
/// position or facing during simulation. Abilities influence motion only through scoped
/// <see cref="MotionRequest"/>s submitted for the current tick; resets use the explicit
/// <see cref="TeleportTo"/> world operation.
///
/// Per tick (phase 4): build the locomotion input, compute the intended displacement with the
/// KH2 <see cref="LocomotionModel"/>, convert it to a velocity, call <c>MoveAndSlide()</c> once,
/// then feed the actual floor/ceiling contact back to the model. Grounded/airborne truth lives
/// here; the ASC reads it at the start of arbitration.
/// </summary>
public partial class MovementController : Node, IActorMotion
{
    private CharacterBody3D? _body;
    private TraceLog? _trace;
    private ActorId _owner;
    private MotionRequest _pendingRequest = MotionRequest.FreeLocomotion;
    private bool _hasPendingRequest;
    private bool _landedSinceLastArbitration;
    private int _worldTick;

    // Reused every tick (no per-tick allocation; the exclude list is set once at initialization).
    private readonly PhysicsRayQueryParameters3D _groundProbe = new() { CollisionMask = CollisionLayers.World };

    [Export]
    public MovementParameters? Parameters { get; set; }

    public LocomotionModel Model { get; private set; } = new(LocomotionConstants.FromParameters(new MovementParameters()));

    /// <summary>The request applied on the last movement tick (for the overlay).</summary>
    public MotionRequest LastAppliedRequest { get; private set; } = MotionRequest.FreeLocomotion;

    public Vector3 LastIntendedDisplacement { get; private set; }

    public Vector3 LastActualDisplacement { get; private set; }

    public ContactChange LastContactChange { get; private set; }

    public bool IsGrounded => !Model.IsAirborne;

    /// <summary>
    /// Combat Lab flyer: world height (meters) this actor holds while no action owns its motion.
    /// Null = normal gravity. Reactions still fall and fly as usual; afterwards the actor climbs or
    /// sinks back at <see cref="HoverReturnPerTick"/>. PROVISIONAL stand-in for KH2 flyers
    /// (Master v2.1 §11: fixed or patrol height).
    /// </summary>
    public float? HoverHeight { get; set; }

    /// <summary>Hover return speed, meters per tick (PROVISIONAL, 3 m/s).</summary>
    public float HoverReturnPerTick { get; set; } = 0.05f;

    /// <summary>What gravity did on the last movement tick.</summary>
    public GravityPolicy Gravity => Model.LastGravity;

    public float FacingYaw => Model.FacingYaw;

    /// <summary>Height of the feet above the floor below them, from the last shadow/ground probe.</summary>
    public float LastHeightAboveGround { get; private set; }

    public void Initialize(CharacterBody3D body, ActorId owner, TraceLog? trace)
    {
        _body = body;
        _owner = owner;
        _trace = trace;
        if (Parameters == null)
        {
            GD.PushError($"[Movement {owner}] No MovementParameters assigned; using code defaults.");
            Parameters = new MovementParameters();
        }

        Model = new LocomotionModel(LocomotionConstants.FromParameters(Parameters));
        _groundProbe.Exclude = new Godot.Collections.Array<Rid> { body.GetRid() };
        ApplyBodySettings();
        Model.Reset(body.Rotation.Y);
    }

    /// <summary>Live tuning: new constants apply from the next tick; the current state is kept.</summary>
    public void ReloadParameters(MovementParameters parameters)
    {
        Parameters = parameters;
        Model.ReplaceConstants(LocomotionConstants.FromParameters(parameters));
        ApplyBodySettings();
    }

    public bool HasMovementIntent(Vector2 moveWorld) => moveWorld.Length() > Model.Constants.MoveTiltDeadZone;

    /// <summary>
    /// Scoped request for this tick. The highest priority wins; on a tie the first submission
    /// wins, so the result never depends on which script ran last.
    /// </summary>
    public void SubmitMotion(in MotionRequest request)
    {
        if (!_hasPendingRequest || request.Priority > _pendingRequest.Priority)
        {
            _pendingRequest = request;
            _hasPendingRequest = true;
        }
    }

    public void OnJumpActionStarted(bool jumpHeldNow) => Model.OnJumpActionStarted(jumpHeldNow);

    public void BeginButtonJump(bool jumpHeldNow)
    {
        Model.BeginButtonJump(jumpHeldNow);
        _trace?.Add(_worldTick, _owner, TraceCategory.Movement, $"takeoff {Model.Arc} (button {(jumpHeldNow ? "held" : "up")})");
    }

    /// <summary>Phase 0: remembers the world tick for trace messages.</summary>
    public void BeginTick(int worldTick)
    {
        _worldTick = worldTick;
    }

    /// <summary>
    /// True once after a touchdown; consumed by the actor at the start of arbitration to start
    /// the landing action.
    /// </summary>
    public bool ConsumeLandedEvent()
    {
        bool landed = _landedSinceLastArbitration;
        _landedSinceLastArbitration = false;
        return landed;
    }

    /// <summary>Phase 4: one movement tick for this body.</summary>
    public void Tick(in InputFrame input, int worldTick)
    {
        if (_body == null)
        {
            return;
        }

        MotionRequest request = _hasPendingRequest ? _pendingRequest : MotionRequest.FreeLocomotion;
        _hasPendingRequest = false;
        _pendingRequest = MotionRequest.FreeLocomotion;
        LastAppliedRequest = request;

        Vector3 displacement = request.Owner == Abilities.ExecutionId.None && HoverHeight is { } hover
            ? Model.StepHover(Mathf.Clamp(hover - _body.GlobalPosition.Y, -HoverReturnPerTick, HoverReturnPerTick))
            : Model.Step(new LocomotionInput(input.MoveWorld, input.Jump.Held, request));
        LastIntendedDisplacement = displacement;

        // MoveAndSlide multiplies velocity by the physics delta. Dividing by the actual delta
        // makes the body move exactly one tick's displacement even when the Combat Lab changes
        // the physics rate for slow motion. At normal speed this is displacement * 60.
        float physicsDelta = (float)_body.GetPhysicsProcessDeltaTime();
        if (physicsDelta <= 0.0f)
        {
            physicsDelta = Kh2Units.SecondsPerTick;
        }

        Vector3 before = _body.GlobalPosition;
        _body.Velocity = displacement / physicsDelta;
        _body.MoveAndSlide();
        _body.Rotation = new Vector3(0.0f, Model.FacingYaw, 0.0f);
        LastActualDisplacement = _body.GlobalPosition - before;

        ContactChange change = Model.ApplyContact(_body.IsOnFloor(), _body.IsOnCeiling());
        LastContactChange = change;
        if (change == ContactChange.Landed)
        {
            _landedSinceLastArbitration = true;
            _trace?.Add(worldTick, _owner, TraceCategory.Movement, $"landed at y={_body.GlobalPosition.Y:0.000}");
        }
        else if (change == ContactChange.WalkedOffLedge)
        {
            _trace?.Add(worldTick, _owner, TraceCategory.Movement, "walked off a ledge: falling from rest");
        }
        else if (change == ContactChange.HitCeiling)
        {
            _trace?.Add(worldTick, _owner, TraceCategory.Movement, "head hit a ceiling: falling from rest (PROVISIONAL rule)");
        }

        LastHeightAboveGround = ProbeHeightAboveGround();
    }

    /// <summary>
    /// Phase 4 for an actor in hitstop: no displacement, no clock advance, no contact change.
    /// Any request submitted this tick is discarded.
    /// </summary>
    public void TickFrozen()
    {
        _hasPendingRequest = false;
        _pendingRequest = MotionRequest.FreeLocomotion;
        Model.StepFrozen();
        LastIntendedDisplacement = Vector3.Zero;
        LastActualDisplacement = Vector3.Zero;
        LastContactChange = ContactChange.None;
    }

    /// <summary>Explicit world operation for spawn and reset. Not used by abilities.</summary>
    public void TeleportTo(Transform3D transform)
    {
        if (_body == null)
        {
            return;
        }

        _body.GlobalTransform = transform;
        _body.Velocity = Vector3.Zero;
        Model.Reset(transform.Basis.GetEuler().Y);
        _body.Rotation = new Vector3(0.0f, Model.FacingYaw, 0.0f);
        _hasPendingRequest = false;
        _pendingRequest = MotionRequest.FreeLocomotion;
        _landedSinceLastArbitration = false;
        LastIntendedDisplacement = Vector3.Zero;
        LastActualDisplacement = Vector3.Zero;
        LastContactChange = ContactChange.None;

        // Establish floor contact now so a reset does not register as a landing.
        _body.ApplyFloorSnap();
        _body.ResetPhysicsInterpolation();
    }

    public Godot.Collections.Dictionary GetDebugState()
    {
        return new Godot.Collections.Dictionary
        {
            ["grounded"] = IsGrounded,
            ["facing_degrees"] = Mathf.RadToDeg(Model.FacingYaw),
            ["horizontal_speed_mps"] = Model.HorizontalVelocity.Length() * Kh2Units.TicksPerSecond,
            ["vertical_speed_mps"] = Model.VerticalVelocity * Kh2Units.TicksPerSecond,
            ["arc"] = Model.Arc?.ToString() ?? "none",
            ["movement_tick"] = Model.MovementTick,
            ["request"] = LastAppliedRequest.Horizontal.ToString(),
            ["gravity"] = Model.LastGravity.ToString(),
            ["intended_displacement"] = LastIntendedDisplacement,
            ["actual_displacement"] = LastActualDisplacement,
        };
    }

    private void ApplyBodySettings()
    {
        if (_body == null)
        {
            return;
        }

        _body.UpDirection = Vector3.Up;
        _body.FloorSnapLength = Model.Constants.FloorSnapLength;
        _body.FloorMaxAngle = Model.Constants.FloorMaxAngleRadians;
        _body.FloorStopOnSlope = true;
        _body.MotionMode = CharacterBody3D.MotionModeEnum.Grounded;
    }

    private float ProbeHeightAboveGround()
    {
        if (_body == null)
        {
            return 0.0f;
        }

        if (IsGrounded)
        {
            return 0.0f;
        }

        Vector3 from = _body.GlobalPosition + Vector3.Up * 0.1f;
        _groundProbe.From = from;
        _groundProbe.To = from + Vector3.Down * 50.0f;
        Godot.Collections.Dictionary hit = _body.GetWorld3D().DirectSpaceState.IntersectRay(_groundProbe);
        if (hit.Count == 0)
        {
            return 50.0f;
        }

        return _body.GlobalPosition.Y - ((Vector3)hit["position"]).Y;
    }
}
