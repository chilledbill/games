using System.Collections.Generic;
using Godot;
using StratosKingdom.Abilities;
using StratosKingdom.Core;

namespace StratosKingdom.Characters;

/// <summary>
/// Turns button presses into ability requests for the ASC. It decides *which* ability a button
/// asks for; the ASC alone decides whether it may start. The attack button goes through the
/// actor's <see cref="Combat.ComboComponent"/> (contextual KH2 row selection).
///
/// Order follows the reference control step: Attack, then Jump, then the action button. The
/// first request the ASC accepts wins; a rejected one lets the next button be tried.
///
/// Attack buffering (Master v2.1 T12): a press refused because the current action's window is
/// not open yet is kept in the actor's <see cref="InputSystem.ActionInputBuffer"/> and retried
/// silently every tick until it starts, is dropped (no window ahead) or expires.
/// </summary>
public static class PlayerActionRouter
{
    public static readonly StringName JumpAbility = "jump";
    public static readonly StringName LandAbility = "land";
    public static readonly StringName HitFlinchAbility = "hit_flinch";
    public static readonly StringName HitLaunchAbility = "hit_launch";

    // Requested names for buttons whose abilities arrive in later milestones. They are not
    // granted yet, so the ASC rejects them with an explanation instead of failing silently.
    public static readonly StringName GroundAttackAbility = "ground_attack";
    public static readonly StringName ActionButtonAbility = "action_button";
    public static readonly StringName ReactionCommandAbility = "reaction_command";

    public static void RouteVoluntaryRequests(CombatActor actor, AbilitySystemComponent abilities, IReadOnlyList<CombatActor> actors, int worldTick)
    {
        var input = actor.CurrentInput;
        var context = new AbilityContext(worldTick, AbilityRequestKind.Voluntary, input, "button");

        if (TryAttack(actor, abilities, actors, context))
        {
            return;
        }

        if (input.Jump.Pressed && TryRequest(abilities, JumpAbility, context with { Source = "jump button" }))
        {
            return;
        }

        if (input.Action.Pressed && actor.Combo != null)
        {
            // Milestone 4: Upper Slash in a ground combo when equipped. Guard / roll / Quick Run
            // (the rest of KH2's Square priority, T18) arrive in Milestone 5.
            ActivationResult action = actor.Combo.TryStartActionButton(actor, abilities, actors, context with { Source = "action button" });
            if (action.Allowed)
            {
                return;
            }

            actor.TraceEvent(worldTick, TraceCategory.Request, $"action button: {action}");
        }
        else if (input.Action.Pressed
            && TryRequest(abilities, ActionButtonAbility, context with { Source = "action button (later milestone)" }))
        {
            return;
        }

        if (input.Reaction.Pressed)
        {
            TryRequest(abilities, ReactionCommandAbility, context with { Source = "reaction button (later milestone)" });
        }
    }

    /// <summary>Attack press or buffered attack. Returns true when an attack started this tick.</summary>
    private static bool TryAttack(CombatActor actor, AbilitySystemComponent abilities, IReadOnlyList<CombatActor> actors, in AbilityContext context)
    {
        bool pressed = actor.CurrentInput.Attack.Pressed;
        if (actor.Combo == null)
        {
            // No combo table (enemies): keep the Milestone 1 explanation path.
            return pressed && TryRequest(abilities, GroundAttackAbility, context with { Source = "attack button" });
        }

        if (pressed)
        {
            actor.AttackBuffer.Capture("Attack", context.WorldTick, actor.AttackBufferTicks);
        }

        if (!actor.AttackBuffer.HasCommand)
        {
            return false;
        }

        string source = pressed ? "attack button" : $"buffered attack (pressed t={actor.AttackBuffer.Command!.CapturedWorldTick})";
        AbilityContext attackContext = context with { Source = source };
        ActivationResult result = actor.Combo.TryStartAttack(actor, abilities, actors, attackContext, logRejection: false, freshPress: pressed);
        if (result.Allowed)
        {
            actor.AttackBuffer.Consume(context.WorldTick);
            return true;
        }

        // Keep it only while the current action still has a window that could let it in.
        bool worthWaiting = result.Failure == ActivationFailure.CancelClosed && abilities.HasWindowAheadFor(AbilityCategory.Attack);
        if (worthWaiting)
        {
            if (pressed)
            {
                actor.TraceEvent(context.WorldTick, TraceCategory.Request, $"attack buffered: {result.Detail}");
            }

            return false;
        }

        if (pressed)
        {
            // A refused press with nothing to wait for: request once more so the ASC records why.
            actor.Combo.TryStartAttack(actor, abilities, actors, attackContext, logRejection: true, freshPress: true);
        }

        actor.AttackBuffer.Drop(context.WorldTick, ActivationResult.ToReasonCode(result.Failure));
        return false;
    }

    private static bool TryRequest(AbilitySystemComponent abilities, StringName abilityId, in AbilityContext context)
    {
        return abilities.RequestAbility(abilityId, context).Allowed;
    }
}
