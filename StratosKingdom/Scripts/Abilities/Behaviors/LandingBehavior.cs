using StratosKingdom.Characters;

namespace StratosKingdom.Abilities.Behaviors;

/// <summary>
/// KH2 landing (REF-EXE with a REF-OBS hold). On touchdown Sora stands still: horizontal
/// velocity is zero, air momentum is discarded and he does not turn. Once the
/// <see cref="ActionWindowKind.ExitOnStickInput"/> window opens (tick 14, from the reference
/// author's 60 fps KH2 footage), stick input ends the landing and locomotion takes over the same
/// tick. With the stick neutral the landing plays to its end. Jump and other buttons are gated by
/// the cancel windows authored in land.tres, not by this code.
/// </summary>
public sealed class LandingBehavior : IAbilityBehavior
{
    public void OnStart(AbilityExecution execution, in AbilityTickContext context)
    {
    }

    public void OnTick(AbilityExecution execution, in AbilityTickContext context)
    {
        bool exitWindowOpen = execution.Ability.IsWindowOpen(ActionWindowKind.ExitOnStickInput, execution.LocalTick);
        bool stickMoving = context.Motion?.HasMovementIntent(context.Input.MoveWorld) ?? false;
        if (exitWindowOpen && stickMoving)
        {
            // No hold request this tick: locomotion moves him immediately.
            execution.RequestCompletion("stick input after landing hold");
            return;
        }

        context.Motion?.SubmitMotion(MotionRequest.Hold(execution.Id));
    }

    public void OnEnd(AbilityExecution execution, AbilityEndReason reason)
    {
    }
}
