using Godot;
using StratosKingdom.Characters;
using StratosKingdom.Combat;
using StratosKingdom.Core;

namespace StratosKingdom.Abilities.Behaviors;

/// <summary>
/// A melee attack (Master v2.1 §7): on its first tick the attacker turns to the aim chosen at
/// activation (the combo target, else the stick, else the current facing) and keeps that facing
/// for the whole swing. Each tick it submits the authored root displacement along that facing;
/// MovementController applies it with collision, so a wall truncates it (no tunneling, no
/// homing: Sora's ground rows have a zero lunge-speed window, REF-EXE as reported).
///
/// Air attacks (Milestone 4) add two things, both fixed at the start:
/// <list type="bullet">
/// <item>the pursuit hop (<see cref="AirPursuit"/>): a new attack arc on tick 0 and a planar chase
/// velocity that decays by air drag (×0.95 per 30 Hz update, reference: air attacks get the
/// no-input drag);</item>
/// <item>the no-gravity window: gravity off, the arc paused, so the attacker hangs while the
/// blade is live and sinks afterwards.</item>
/// </list>
/// Hit volumes are not tested here: the CombatResolver reads this execution's hit windows in
/// phase 5, after movement, so contacts use where the body actually ended up.
/// </summary>
public sealed class MeleeAttackBehavior : IAbilityBehavior
{
    /// <summary>Air drag per 30 Hz velocity update with no stick input (REF-EXE as reported).</summary>
    public const float AirDragPerUpdate = 0.95f;

    public void OnStart(AbilityExecution execution, in AbilityTickContext context)
    {
        if (execution.Melee == null)
        {
            return;
        }

        float currentYaw = context.Motion?.FacingYaw ?? 0.0f;
        execution.Melee.CommittedYaw = execution.AimYaw ?? currentYaw;
        execution.Melee.PursuitVelocity = execution.Melee.Pursuit?.PlanarVelocityPerTick ?? Vector2.Zero;
    }

    public void OnTick(AbilityExecution execution, in AbilityTickContext context)
    {
        MeleeAttackState? melee = execution.Melee;
        if (melee == null || context.Motion == null)
        {
            return;
        }

        int tick = execution.LocalTick;
        float forward = melee.Attack.RootDeltaAt(tick);
        Vector2 direction = AngleMath.DirectionFromYaw(melee.CommittedYaw);
        float? setFacing = tick == 0 ? melee.CommittedYaw : null;
        Vector2 planar = direction * forward + melee.PursuitVelocity;
        if (tick % 2 == 1)
        {
            melee.PursuitVelocity *= AirDragPerUpdate;
        }

        float hop = tick == 0 && melee.Pursuit is { RiseMeters: > 0.0f } pursuit ? pursuit.RiseMeters : -1.0f;
        bool suspend = !context.Motion.IsGrounded && melee.Attack.IsGravitySuspended(tick, melee.HoverWindowScale);
        context.Motion.SubmitMotion(MotionRequest.DrivenPlanar(execution.Id, planar, setFacing) with
        {
            StartArcHeight = hop,
            SuspendGravity = suspend,
        });
    }

    public void OnEnd(AbilityExecution execution, AbilityEndReason reason)
    {
        // Hit volumes stop with the execution; the resolver clears this attack's ledger marks
        // when the ASC reports the end.
    }
}

/// <summary>
/// Defender flinch with KH2 hit-back (reference reaction groups 1/3).
/// <list type="bullet">
/// <item>On the ground: pushed along the attacker's facing (decaying 0.9 per tick), then held
/// still until the timeline ends. The hold length is the ability's duration (PROVISIONAL).</item>
/// <item>In the air (Milestone 4, reference "air flinch"): a 50-unit hop, drifting along the push at
/// knockback × hit_back_to_jump, decaying like the ground push (decay PROVISIONAL); then it falls.
/// Touching down ends it.</item>
/// </list>
/// </summary>
public sealed class HitFlinchBehavior : IAbilityBehavior
{
    private HitBackPush? _push;
    private Vector2 _direction;
    private bool _air;
    private float _hop;
    private float _driftUnits;

    public void OnStart(AbilityExecution execution, in AbilityTickContext context)
    {
        HitReactionRequest? request = execution.Reaction;
        _direction = request?.PushDirection ?? Vector2.Zero;
        _air = context.Motion is { IsGrounded: false };
        _push = new HitBackPush(request?.KnockbackUnits ?? 0.0f);
        _hop = request?.AirHopMeters ?? 0.0f;
        _driftUnits = (request?.KnockbackUnits ?? 0.0f) * (request?.HitBackToJump ?? 0.0f);
    }

    public void OnTick(AbilityExecution execution, in AbilityTickContext context)
    {
        if (context.Motion == null)
        {
            return;
        }

        if (_air)
        {
            TickAir(execution, context.Motion);
            return;
        }

        float units = _push?.NextTickUnits() ?? 0.0f;
        if (units > 0.0f)
        {
            context.Motion.SubmitMotion(MotionRequest.DrivenPlanar(execution.Id, _direction * Kh2Units.UnitsToMeters(units)));
            return;
        }

        context.Motion.SubmitMotion(MotionRequest.Hold(execution.Id));
    }

    public void OnEnd(AbilityExecution execution, AbilityEndReason reason)
    {
    }

    private void TickAir(AbilityExecution execution, IActorMotion motion)
    {
        int tick = execution.LocalTick;
        if (tick >= 2 && motion.IsGrounded)
        {
            execution.RequestCompletion("air flinch: touched down");
            return;
        }

        float drift = _driftUnits;
        _driftUnits *= HitBackPush.DecayPerTick;
        motion.SubmitMotion(MotionRequest.DrivenPlanar(execution.Id, _direction * Kh2Units.UnitsToMeters(drift)) with
        {
            StartArcHeight = tick == 0 ? _hop : -1.0f,
        });
    }
}

/// <summary>
/// Defender launch (KH2 blow, reference reaction group 4): flies with <see cref="LaunchFlight"/>
/// along the attacker's facing until it is grounded again, then stays down for the ability's
/// <c>RecoveryTicks</c> (PROVISIONAL; KH2 plays a down-and-up motion). The timeline duration is
/// only a safety limit.
/// </summary>
public sealed class HitLaunchBehavior : IAbilityBehavior
{
    private LaunchFlight? _flight;
    private Vector2 _direction;
    private int _downSinceTick = -1;

    public void OnStart(AbilityExecution execution, in AbilityTickContext context)
    {
        HitReactionRequest? request = execution.Reaction;
        _flight = LaunchFlight.ForKh2(request?.LaunchUpSpeed ?? 0.0f, request?.LaunchHorizontalSpeed ?? 0.0f);
        _direction = request?.PushDirection ?? Vector2.Zero;
        _downSinceTick = -1;
    }

    public void OnTick(AbilityExecution execution, in AbilityTickContext context)
    {
        IActorMotion? motion = context.Motion;
        if (motion == null || _flight == null)
        {
            return;
        }

        int tick = execution.LocalTick;
        if (_downSinceTick < 0 && tick >= 2 && motion.IsGrounded)
        {
            _downSinceTick = tick;
        }

        if (_downSinceTick >= 0)
        {
            if (tick - _downSinceTick >= execution.Ability.RecoveryTicks)
            {
                execution.RequestCompletion("got up after launch");
                return;
            }

            motion.SubmitMotion(MotionRequest.Hold(execution.Id));
            return;
        }

        (float horizontal, float vertical) = _flight.NextTick();
        Vector2 planar = _direction * Kh2Units.UnitsToMeters(horizontal);
        motion.SubmitMotion(MotionRequest.Driven3D(execution.Id, new Vector3(planar.X, Kh2Units.UnitsToMeters(vertical), planar.Y)));
    }

    public void OnEnd(AbilityExecution execution, AbilityEndReason reason)
    {
    }
}
