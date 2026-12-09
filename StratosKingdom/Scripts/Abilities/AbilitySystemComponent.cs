using System;
using System.Collections.Generic;
using System.Linq;
using Godot;
using StratosKingdom.Abilities.Behaviors;
using StratosKingdom.Characters;
using StratosKingdom.Core;
using StratosKingdom.InputSystem;

namespace StratosKingdom.Abilities;

/// <summary>Who asked for an ability, on which tick, and with which input.</summary>
public readonly record struct AbilityContext(int WorldTick, AbilityRequestKind Kind, InputFrame Input, string Source);

/// <summary>A rejected request, kept for the Combat Lab's "why didn't that work?" display.</summary>
public readonly record struct RejectedRequest(int WorldTick, StringName AbilityId, ActivationResult Result, string Source);

/// <summary>
/// AbilitySystemComponent (ASC), one per actor: the sole authority over ability grants,
/// eligibility, activation, cancellation and action transitions (GAS-Lite v0.2 §1).
///
/// There is exactly one exclusive action slot (<see cref="ActiveExecution"/>). An empty slot
/// means the actor is in free locomotion (ground or air), which belongs to the
/// MovementController. Nothing else may start, cancel or end an execution.
///
/// Per-tick use by the actor (Runtime v0.2 §2):
/// phase 2 <see cref="SyncPhysicalTags"/> then forced and voluntary <see cref="RequestAbility"/>;
/// phase 3 <see cref="EvaluateTimeline"/>; phase 7 <see cref="EndTick"/>.
/// </summary>
public partial class AbilitySystemComponent : Node
{
    private const int MaxRememberedRejections = 8;

    private readonly Dictionary<StringName, AbilityDefinition> _grants = new();
    private readonly Queue<RejectedRequest> _recentRejections = new();
    private IActorMotion? _motion;
    private TraceLog? _trace;
    private int _nextExecutionNumber = 1;

    /// <summary>Abilities granted at initialization (shared, read-only resources).</summary>
    [Export]
    public Godot.Collections.Array<AbilityDefinition> InitialGrants { get; set; } = new();

    [Export]
    public AttributeProfile? StartingAttributes { get; set; }

    public ActorId OwnerId { get; private set; }

    public TagContainer Tags { get; } = new();

    public AttributeSet Attributes { get; } = new();

    public AbilityExecution? ActiveExecution { get; private set; }

    /// <summary>The most recently ended execution (for the overlay).</summary>
    public AbilityExecution? LastEndedExecution { get; private set; }

    public IReadOnlyCollection<RejectedRequest> RecentRejections => _recentRejections;

    public IEnumerable<StringName> GrantedAbilityIds => _grants.Keys;

    /// <summary>Raised after an execution starts (presentation cues only).</summary>
    public event Action<AbilityExecution>? ExecutionStarted;

    /// <summary>Raised after an execution has ended and been cleaned up (presentation cues only).</summary>
    public event Action<AbilityExecution>? ExecutionEnded;

    /// <summary>Wires explicit dependencies. Call once from the owning actor.</summary>
    public void Initialize(ActorId owner, IActorMotion? motion, TraceLog? trace)
    {
        OwnerId = owner;
        _motion = motion;
        _trace = trace;
        _grants.Clear();
        foreach (AbilityDefinition definition in InitialGrants)
        {
            if (definition != null)
            {
                Grant(definition);
            }
        }

        Attributes.ApplyProfile(StartingAttributes);
    }

    public void Grant(AbilityDefinition definition)
    {
        if (definition.Id.IsEmpty)
        {
            GD.PushError($"[ASC {OwnerId}] Ability resource {definition.ResourcePath} has no Id.");
            return;
        }

        _grants[definition.Id] = definition;
    }

    public bool IsGranted(StringName abilityId) => _grants.ContainsKey(abilityId);

    /// <summary>
    /// Replaces a granted definition (Combat Lab reload). Only future activations see it; the
    /// running execution keeps its snapshot.
    /// </summary>
    public void ReplaceGrantedDefinition(AbilityDefinition definition)
    {
        if (_grants.ContainsKey(definition.Id))
        {
            _grants[definition.Id] = definition;
        }
    }

    public AbilityDefinition? GetGrantedDefinition(StringName abilityId) =>
        _grants.TryGetValue(abilityId, out AbilityDefinition? definition) ? definition : null;

    /// <summary>
    /// Phase 2, before any request: derives physical tags from the MovementController's truth so
    /// eligibility checks never read a stale grounded/airborne tag.
    /// </summary>
    public void SyncPhysicalTags(bool grounded)
    {
        Tags.SetOwnedTag(GameplayTags.Grounded, TagOwner.Movement, grounded);
        Tags.SetOwnedTag(GameplayTags.Airborne, TagOwner.Movement, !grounded);
        Tags.SetOwnedTag(GameplayTags.Dead, TagOwner.Attributes, Attributes.IsDepleted);
    }

    /// <summary>Validates a request without side effects.</summary>
    public ActivationResult CanActivate(StringName abilityId, AbilityRequestKind kind)
    {
        if (!_grants.TryGetValue(abilityId, out AbilityDefinition? definition))
        {
            return ActivationResult.Rejected(ActivationFailure.NotGranted, $"{abilityId} is not granted to {OwnerId}");
        }

        if (Tags.Has(GameplayTags.Dead))
        {
            return ActivationResult.Rejected(ActivationFailure.Dead, "actor is dead");
        }

        foreach (StringName tag in definition.RequiredTags)
        {
            if (!Tags.Has(tag))
            {
                return ActivationResult.Rejected(ActivationFailure.MissingTag, $"requires {tag}");
            }
        }

        foreach (StringName tag in definition.BlockedTags)
        {
            if (Tags.Has(tag))
            {
                return ActivationResult.Rejected(ActivationFailure.BlockedTag, $"blocked by {tag}");
            }
        }

        if (ActiveExecution != null && kind == AbilityRequestKind.Voluntary)
        {
            return CheckCancelPermission(ActiveExecution, definition.Category);
        }

        return ActivationResult.Success();
    }

    /// <summary>
    /// Validates and, if allowed, ends the current execution (legal cancel or forced
    /// transition) and starts the new one. Its tick 0 is evaluated in phase 3 of this tick.
    /// </summary>
    public ActivationResult RequestAbility(StringName abilityId, in AbilityContext context)
    {
        ActivationResult result = CanActivate(abilityId, context.Kind);
        if (!result.Allowed)
        {
            RememberRejection(new RejectedRequest(context.WorldTick, abilityId, result, context.Source));
            Trace(context.WorldTick, TraceCategory.Rejection,
                $"request={abilityId} source={context.Source} result={ActivationResult.ToReasonCode(result.Failure)} {result.Detail}");
            return result;
        }

        if (ActiveExecution != null)
        {
            AbilityEndReason reason = context.Kind == AbilityRequestKind.Forced
                ? AbilityEndReason.ForcedTransition
                : AbilityEndReason.CancelledByNewAction;
            EndExecution(ActiveExecution, reason, $"replaced by {abilityId}", context.WorldTick);
        }

        StartExecution(_grants[abilityId], context);
        return result;
    }

    /// <summary>Phase 3: evaluates the active execution at its current local tick.</summary>
    public void EvaluateTimeline(in AbilityTickContext context)
    {
        AbilityExecution? execution = ActiveExecution;
        if (execution == null || !execution.IsActive || execution.CompletionRequested)
        {
            return;
        }

        execution.Behavior.OnTick(execution, context);
    }

    /// <summary>
    /// Phase 7: completes the execution if its behavior asked to, otherwise advances its local
    /// clock and completes it after its final tick has been evaluated.
    /// </summary>
    public void EndTick(int worldTick)
    {
        AbilityExecution? execution = ActiveExecution;
        if (execution == null)
        {
            return;
        }

        if (execution.CompletionRequested)
        {
            EndExecution(execution, AbilityEndReason.BehaviorCompleted, execution.CompletionDetail, worldTick);
            return;
        }

        execution.LocalTick++;
        if (execution.LocalTick >= execution.Ability.DurationTicks)
        {
            EndExecution(execution, AbilityEndReason.TimelineFinished, "timeline finished", worldTick);
        }
    }

    /// <summary>Ends the active execution for an external reason (reset, death).</summary>
    public void CancelActive(AbilityEndReason reason, string detail, int worldTick)
    {
        if (ActiveExecution != null)
        {
            EndExecution(ActiveExecution, reason, detail, worldTick);
        }
    }

    /// <summary>Reset: ends everything, clears tags and rejections, restores attributes.</summary>
    public void ResetRuntimeState(int worldTick)
    {
        CancelActive(AbilityEndReason.Reset, "arena reset", worldTick);
        Tags.Clear();
        _recentRejections.Clear();
        LastEndedExecution = null;
        Attributes.RestoreAll();
    }

    public string DescribeActive()
    {
        AbilityExecution? execution = ActiveExecution;
        if (execution == null)
        {
            return "free (no action)";
        }

        int tick = execution.LocalTick;
        string windows = string.Join(" ", execution.Ability.Windows.Where(window => window.Contains(tick)).Select(window => window.Kind.ToString()));
        return $"{execution.Ability.Id} {execution.Id} t={tick}/{execution.Ability.DurationTicks} ({Kh2Units.TicksToMilliseconds(tick):0} ms) {windows}";
    }

    public Godot.Collections.Dictionary GetDebugState()
    {
        var rejections = new Godot.Collections.Array();
        foreach (RejectedRequest rejection in _recentRejections)
        {
            rejections.Add($"tick={rejection.WorldTick} {rejection.AbilityId} {rejection.Result}");
        }

        return new Godot.Collections.Dictionary
        {
            ["active"] = DescribeActive(),
            ["tags"] = Tags.Describe(),
            ["hp"] = Attributes.Hp,
            ["mp"] = Attributes.Mp,
            ["granted"] = string.Join(",", _grants.Keys.Select(id => id.ToString())),
            ["recent_rejections"] = rejections,
        };
    }

    private ActivationResult CheckCancelPermission(AbilityExecution active, AbilityCategory destination)
    {
        int tick = active.LocalTick;
        AbilitySnapshot ability = active.Ability;
        if (ability.IsWindowOpen(ActionWindowKind.CancelByAnyAction, tick))
        {
            return ActivationResult.Success();
        }

        if (destination == AbilityCategory.Jump && ability.IsWindowOpen(ActionWindowKind.CancelByJump, tick))
        {
            return ActivationResult.Success();
        }

        int? next = ability.NextWindowStart(ActionWindowKind.CancelByAnyAction, tick);
        string nextText = next.HasValue ? $"next any-action window at t={next}" : "no cancel window ahead";
        return ActivationResult.Rejected(
            ActivationFailure.CancelClosed,
            $"active={ability.Id} {active.Id} local_tick={tick}; {nextText}");
    }

    private void StartExecution(AbilityDefinition definition, in AbilityContext context)
    {
        AbilitySnapshot snapshot = AbilitySnapshot.From(definition);
        var id = new ExecutionId(_nextExecutionNumber++);
        var execution = new AbilityExecution(id, OwnerId, snapshot, AbilityBehaviorFactory.Create(snapshot.Behavior), context.WorldTick);
        ActiveExecution = execution;

        foreach (StringName tag in snapshot.GrantedTags)
        {
            execution.OwnedTags.Add(Tags.Grant(tag, TagOwner.Execution(id)));
        }

        Trace(context.WorldTick, TraceCategory.Activation,
            $"start={snapshot.Id} execution={id} source={context.Source} kind={context.Kind}");
        execution.Behavior.OnStart(execution, new AbilityTickContext(context.WorldTick, OwnerId, context.Input, _motion));
        ExecutionStarted?.Invoke(execution);
    }

    /// <summary>The single cleanup path. Runs exactly once per execution.</summary>
    private void EndExecution(AbilityExecution execution, AbilityEndReason reason, string detail, int worldTick)
    {
        if (!execution.IsActive)
        {
            return;
        }

        execution.Status = reason is AbilityEndReason.TimelineFinished or AbilityEndReason.BehaviorCompleted
            ? ExecutionStatus.Completed
            : ExecutionStatus.Interrupted;
        execution.EndReason = reason;

        foreach (TagGrantHandle handle in execution.OwnedTags)
        {
            Tags.Release(handle);
        }

        execution.OwnedTags.Clear();
        execution.Behavior.OnEnd(execution, reason);
        execution.CleanupCount++;

        if (ActiveExecution == execution)
        {
            ActiveExecution = null;
        }

        LastEndedExecution = execution;
        TraceCategory category = execution.Status == ExecutionStatus.Completed ? TraceCategory.Completion : TraceCategory.Cancel;
        Trace(worldTick, category, $"end={execution.Ability.Id} execution={execution.Id} reason={reason} local_tick={execution.LocalTick} ({detail})");
        ExecutionEnded?.Invoke(execution);
    }

    private void RememberRejection(RejectedRequest rejection)
    {
        _recentRejections.Enqueue(rejection);
        while (_recentRejections.Count > MaxRememberedRejections)
        {
            _recentRejections.Dequeue();
        }
    }

    private void Trace(int worldTick, TraceCategory category, string message)
    {
        _trace?.Add(worldTick, OwnerId, category, message);
    }
}
