using StratosKingdom.Characters;

namespace StratosKingdom.Abilities.Behaviors;

/// <summary>
/// KH2 button jump. The action covers only the takeoff frames on the ground (REF: Sora's
/// takeoff is frame 4 of the jump motion, checked by the reference on a real install). During
/// takeoff the stick still drives ground velocity and facing. On the takeoff event the movement
/// controller starts the holdable airborne arc and the action completes; the rest of the jump
/// is free airborne movement with no action in the slot.
/// </summary>
public sealed class JumpTakeoffBehavior : IAbilityBehavior
{
    public void OnStart(AbilityExecution execution, in AbilityTickContext context)
    {
        context.Motion?.OnJumpActionStarted(context.Input.Jump.Held);
    }

    public void OnTick(AbilityExecution execution, in AbilityTickContext context)
    {
        // A timeline without a takeoff event jumps on its first tick.
        int takeoffTick = execution.Ability.FirstEventTick(ActionEventKind.JumpTakeoff) ?? 0;
        if (execution.LocalTick >= takeoffTick)
        {
            context.Motion?.BeginButtonJump(context.Input.Jump.Held);
            execution.RequestCompletion("takeoff");
            return;
        }

        context.Motion?.SubmitMotion(MotionRequest.Locomotion(execution.Id, allowTurning: true));
    }

    public void OnEnd(AbilityExecution execution, AbilityEndReason reason)
    {
        // Nothing owned: motion requests are per tick and expire on their own.
    }
}
