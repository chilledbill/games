using Godot;
using StratosKingdom.Characters;
using StratosKingdom.Core;

namespace StratosKingdom.Abilities.Behaviors;

public sealed class DefensiveMotionBehavior : IAbilityBehavior
{
    private Vector2 _direction;
    private int _releaseTick = -1;

    public void OnStart(AbilityExecution execution, in AbilityTickContext context)
    {
        _direction = context.Input.MoveWorld.Normalized();
        if (_direction == Vector2.Zero && execution.Ability.Id != "aerial_dodge")
            _direction = AngleMath.DirectionFromYaw(context.Motion?.FacingYaw ?? 0);
    }

    public void OnTick(AbilityExecution execution, in AbilityTickContext context)
    {
        AbilitySnapshot ability = execution.Ability;
        int travelTicks = Mathf.Max(1, ability.DurationTicks - ability.RecoveryTicks);
        int tick = execution.LocalTick;
        if (ability.Id == "dodge_roll" && !context.Input.Action.Held) execution.RollButtonReleased = true;
        if (ability.Id == "quick_run" && !context.Input.Action.Held && _releaseTick < 0)
            _releaseTick = tick;

        bool moving = tick < travelTicks && _releaseTick < 0 && ability.DistanceMeters != 0;
        Vector2 step = moving ? _direction * (ability.DistanceMeters / travelTicks) : Vector2.Zero;
        float? yaw = moving && _direction != Vector2.Zero ? AngleMath.YawFromDirection(_direction) : null;
        context.Motion?.SubmitMotion(MotionRequest.DrivenPlanar(execution.Id, step, yaw) with
        {
            StartArcHeight = tick == 0 && ability.RiseMeters > 0 ? ability.RiseMeters : -1
        });

        if (_releaseTick >= 0 && tick - _releaseTick + 1 >= ability.RecoveryTicks)
            execution.RequestCompletion("dash release recovery complete");
    }

    public void OnEnd(AbilityExecution execution, AbilityEndReason reason) { }
}
