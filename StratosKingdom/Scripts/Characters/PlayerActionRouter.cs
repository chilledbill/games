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

        // The action button goes first: a deliberate Upper Slash press (fresh or buffered) is not
        // overridden by an Attack press buffered in the same combo (D-029).
        if (TryActionButton(actor, abilities, actors, context))
        {
            return;
        }

        if (TryAttack(actor, abilities, actors, context))
        {
            return;
        }

        if (input.Jump.Pressed && TryRequest(abilities, JumpAbility, context with { Source = "jump button" }))
        {
            return;
        }

        if (input.Action.Pressed && actor.Combo == null
            && TryRequest(abilities, ActionButtonAbility, context with { Source = "action button (later milestone)" }))
        {
            return;
        }

        if (input.Reaction.Pressed)
        {
            TryRequest(abilities, ReactionCommandAbility, context with { Source = "reaction button (later milestone)" });
        }
    }

    /// <summary>
    /// Action button (Milestone 4: Upper Slash in a ground combo; guard, roll and Quick Run come in
    /// Milestone 5). A press is kept in the actor's action buffer while the running swing's Upper
    /// Slash window is still ahead, and starts on the first tick the window is open, so one press is
    /// enough. A press with nothing to wait for is dropped at once with its reason. Returns true when
    /// Upper Slash started this tick.
    /// </summary>
    private static bool TryActionButton(CombatActor actor, AbilitySystemComponent abilities, IReadOnlyList<CombatActor> actors, in AbilityContext context)
    {
        if (actor.Combo == null)
        {
            return false;
        }

        bool pressed = actor.CurrentInput.Action.Pressed;
        if (pressed)
        {
            actor.ActionBuffer.Capture("Action", context.WorldTick, actor.ContextualAction.ActionBufferTicks);
        }

        if (!actor.ActionBuffer.HasCommand)
        {
            return false;
        }

        Combat.ActionButtonStatus status = actor.Combo.EvaluateActionButton(actor, abilities);
        if (status.State == Combat.ActionButtonState.Waiting)
        {
            if (pressed)
            {
                actor.TraceEvent(context.WorldTick, TraceCategory.Request, $"action button buffered: {status.Reason}");
            }

            return false;
        }

        if (status.State == Combat.ActionButtonState.Unavailable)
        {
            actor.TraceEvent(context.WorldTick, TraceCategory.Request, $"action button: {status.Reason}");
            actor.ActionBuffer.Drop(context.WorldTick, status.Reason);
            return false;
        }

        string source = pressed ? "action button" : $"buffered action button (pressed t={actor.ActionBuffer.Command!.CapturedWorldTick})";
        ActivationResult result = actor.Combo.TryStartActionButton(actor, abilities, actors, context with { Source = source });
        if (!result.Allowed)
        {
            // The ASC disagreed (a tag, death...): keep the reason visible, drop the press.
            actor.ActionBuffer.Drop(context.WorldTick, result.ToString());
            return false;
        }

        actor.ActionBuffer.Consume(context.WorldTick);

        // An Attack press made before Upper Slash belonged to the swing it replaced: it must not
        // chain on from Upper Slash by accident. Presses after this tick buffer normally.
        actor.AttackBuffer.Drop(context.WorldTick, "superseded by Upper Slash");
        return true;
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
