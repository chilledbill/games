using StratosKingdom.Characters;
using StratosKingdom.Core;
using StratosKingdom.InputSystem;

namespace StratosKingdom.Abilities.Behaviors;

/// <summary>Everything a behavior may read or call during one timeline evaluation.</summary>
public readonly record struct AbilityTickContext(
    int WorldTick,
    ActorId Owner,
    InputFrame Input,
    IActorMotion? Motion);

/// <summary>
/// Code that gives an ability its meaning. One instance per execution, so behaviors may keep
/// per-activation fields. Behaviors cannot start or cancel actions: only the ASC transitions.
/// They may submit motion requests and call <see cref="AbilityExecution.RequestCompletion"/>.
/// </summary>
public interface IAbilityBehavior
{
    /// <summary>Called once when the execution starts, before its tick-0 evaluation.</summary>
    void OnStart(AbilityExecution execution, in AbilityTickContext context);

    /// <summary>Called once per evaluated local tick (phase 3), including tick 0.</summary>
    void OnTick(AbilityExecution execution, in AbilityTickContext context);

    /// <summary>Called exactly once when the execution ends for any reason. Release owned state here.</summary>
    void OnEnd(AbilityExecution execution, AbilityEndReason reason);
}

/// <summary>Timeline-only ability (windows and tags, no extra code).</summary>
public sealed class NoBehavior : IAbilityBehavior
{
    public void OnStart(AbilityExecution execution, in AbilityTickContext context)
    {
    }

    public void OnTick(AbilityExecution execution, in AbilityTickContext context)
    {
    }

    public void OnEnd(AbilityExecution execution, AbilityEndReason reason)
    {
    }
}
