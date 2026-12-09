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
/// Hit volumes are not tested here: the CombatResolver reads this execution's hit windows in
/// phase 5, after movement, so contacts use where the body actually ended up.
/// </summary>
public sealed class MeleeAttackBehavior : IAbilityBehavior
{
    public void OnStart(AbilityExecution execution, in AbilityTickContext context)
    {
        if (execution.Melee == null)
        {
            return;
        }

        float currentYaw = context.Motion?.FacingYaw ?? 0.0f;
        execution.Melee.CommittedYaw = execution.AimYaw ?? currentYaw;
    }

    public void OnTick(AbilityExecution execution, in AbilityTickContext context)
    {
        MeleeAttackState? melee = execution.Melee;
        if (melee == null || context.Motion == null)
        {
            return;
        }

        float forward = melee.Attack.RootDeltaAt(execution.LocalTick);
        Vector2 direction = AngleMath.DirectionFromYaw(melee.CommittedYaw);
        float? setFacing = execution.LocalTick == 0 ? melee.CommittedYaw : null;
        context.Motion.SubmitMotion(MotionRequest.DrivenPlanar(execution.Id, direction * forward, setFacing));
    }

    public void OnEnd(AbilityExecution execution, AbilityEndReason reason)
    {
        // Hit volumes stop with the execution; the resolver clears this attack's ledger marks
        // when the ASC reports the end.
    }
}

/// <summary>
/// Defender flinch with KH2 hit-back (reference reaction groups 1/3): pushed along the
/// attacker's facing (decaying 0.9 per tick), then held still until the timeline ends. The
/// hold length is the ability's duration (PROVISIONAL: KH2's damage-lock length is not known).
/// </summary>
public sealed class HitFlinchBehavior : IAbilityBehavior
{
    private HitBackPush? _push;
    private Vector2 _direction;

    public void OnStart(AbilityExecution execution, in AbilityTickContext context)
    {
        HitReactionRequest? request = execution.Reaction;
        _push = new HitBackPush(request?.KnockbackUnits ?? 0.0f);
        _direction = request?.PushDirection ?? Vector2.Zero;
    }

    public void OnTick(AbilityExecution execution, in AbilityTickContext context)
    {
        if (context.Motion == null)
        {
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
