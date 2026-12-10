namespace StratosKingdom.Abilities.Behaviors;

/// <summary>
/// Maps the authored <see cref="AbilityBehaviorKind"/> to code. A plain switch keeps the list of
/// behaviors visible in one place (no reflection-based dispatch).
/// </summary>
public static class AbilityBehaviorFactory
{
    public static IAbilityBehavior Create(AbilityBehaviorKind kind) => kind switch
    {
        AbilityBehaviorKind.JumpTakeoff => new JumpTakeoffBehavior(),
        AbilityBehaviorKind.Landing => new LandingBehavior(),
        AbilityBehaviorKind.MeleeAttack => new MeleeAttackBehavior(),
        AbilityBehaviorKind.HitFlinch => new HitFlinchBehavior(),
        AbilityBehaviorKind.HitLaunch => new HitLaunchBehavior(),
        AbilityBehaviorKind.DefensiveMotion => new DefensiveMotionBehavior(),
        _ => new NoBehavior(),
    };
}
