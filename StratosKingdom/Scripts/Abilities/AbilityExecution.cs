using System.Collections.Generic;
using StratosKingdom.Abilities.Behaviors;
using StratosKingdom.Combat;
using StratosKingdom.Core;

namespace StratosKingdom.Abilities;

/// <summary>
/// Runtime state of one activation (GAS-Lite §2): local tick, snapshot of the definition,
/// owned tag grants and end state. Created and ended only by the
/// <see cref="AbilitySystemComponent"/>; it is never a transition authority itself. Behaviors
/// may only ask for completion through <see cref="RequestCompletion"/>.
/// </summary>
public sealed class AbilityExecution
{
    private readonly List<TagGrantHandle> _ownedTags = new();

    internal AbilityExecution(ExecutionId id, ActorId owner, AbilitySnapshot ability, IAbilityBehavior behavior, int startWorldTick)
    {
        Id = id;
        Owner = owner;
        Ability = ability;
        Behavior = behavior;
        StartWorldTick = startWorldTick;
    }

    public ExecutionId Id { get; }

    /// <summary>Combo row that started this execution (attacks chosen by the combo resolver).</summary>
    public ComboChoice? Combo { get; internal set; }

    /// <summary>Hit reaction payload (forced reactions).</summary>
    public HitReactionRequest? Reaction { get; internal set; }

    /// <summary>Melee runtime state (attacks only).</summary>
    public MeleeAttackState? Melee { get; internal set; }

    /// <summary>Facing an attack commits to on its first tick (null keeps the current facing).</summary>
    public float? AimYaw { get; internal set; }

    public ActorId Owner { get; }

    public AbilitySnapshot Ability { get; }

    public IAbilityBehavior Behavior { get; }

    public int StartWorldTick { get; }

    /// <summary>Action-local tick evaluated this world tick. Tick 0 is the activation tick.</summary>
    public bool RollButtonReleased { get; internal set; }

    public bool GuardIntercepted { get; internal set; }

    public int LocalTick { get; internal set; }

    public ExecutionStatus Status { get; internal set; } = ExecutionStatus.Active;

    public AbilityEndReason EndReason { get; internal set; } = AbilityEndReason.None;

    /// <summary>Why it ended, in words (e.g. "replaced by ground_slash_b"). Diagnostics only.</summary>
    public string EndDetail { get; internal set; } = string.Empty;

    /// <summary>World tick the execution ended on (-1 while active).</summary>
    public int EndWorldTick { get; internal set; } = -1;

    /// <summary>
    /// How the ability was chosen (combo step, finisher number, reason), written by whoever asked
    /// for it (the combo component today; magic, air rows and Reaction Commands later). Read only by
    /// diagnostics; gameplay never looks at it.
    /// </summary>
    public AbilitySelectionInfo? Selection { get; set; }

    public bool CompletionRequested { get; private set; }

    public string CompletionDetail { get; private set; } = string.Empty;

    /// <summary>Number of times cleanup ran. Must be exactly 1 once ended (tested).</summary>
    public int CleanupCount { get; internal set; }

    internal List<TagGrantHandle> OwnedTags => _ownedTags;

    public bool IsActive => Status == ExecutionStatus.Active;

    /// <summary>Behavior asks the ASC to complete this execution at the end of the current tick.</summary>
    public void RequestCompletion(string detail)
    {
        if (CompletionRequested)
        {
            return;
        }

        CompletionRequested = true;
        CompletionDetail = detail;
    }

    public override string ToString() => $"{Ability.Id} {Id} t={LocalTick}/{Ability.DurationTicks}";
}
