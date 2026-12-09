using Godot;
using StratosKingdom.Abilities;

namespace StratosKingdom.Characters;

/// <summary>
/// Turns button presses into ability requests for the ASC. It decides *which* ability a button
/// asks for; the ASC alone decides whether it may start. Contextual KH2 rules (combo rows,
/// Square priority, Reaction Commands) will live here or in the ComboResolver later.
///
/// Order follows the reference control step: Attack, then Jump, then the action button. The
/// first request the ASC accepts wins; a rejected one lets the next button be tried.
/// </summary>
public static class PlayerActionRouter
{
    public static readonly StringName JumpAbility = "jump";
    public static readonly StringName LandAbility = "land";

    // Requested names for buttons whose abilities arrive in later milestones. They are not
    // granted yet, so the ASC rejects them with an explanation instead of failing silently.
    public static readonly StringName GroundAttackAbility = "ground_attack";
    public static readonly StringName ActionButtonAbility = "action_button";
    public static readonly StringName ReactionCommandAbility = "reaction_command";

    public static void RouteVoluntaryRequests(CombatActor actor, AbilitySystemComponent abilities, int worldTick)
    {
        var input = actor.CurrentInput;
        var context = new AbilityContext(worldTick, AbilityRequestKind.Voluntary, input, "button");

        if (input.Attack.Pressed
            && TryRequest(abilities, GroundAttackAbility, context with { Source = "attack button (Milestone 2)" }))
        {
            return;
        }

        if (input.Jump.Pressed && TryRequest(abilities, JumpAbility, context with { Source = "jump button" }))
        {
            return;
        }

        if (input.Action.Pressed
            && TryRequest(abilities, ActionButtonAbility, context with { Source = "action button (later milestone)" }))
        {
            return;
        }

        if (input.Reaction.Pressed)
        {
            TryRequest(abilities, ReactionCommandAbility, context with { Source = "reaction button (later milestone)" });
        }
    }

    private static bool TryRequest(AbilitySystemComponent abilities, StringName abilityId, in AbilityContext context)
    {
        return abilities.RequestAbility(abilityId, context).Allowed;
    }
}
