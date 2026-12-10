using System.Collections.Generic;
using Godot;
using StratosKingdom.Abilities;
using StratosKingdom.Abilities.Behaviors;
using StratosKingdom.Combat;
using StratosKingdom.Core;
using StratosKingdom.Enemies;
using StratosKingdom.InputSystem;
using StratosKingdom.Presentation;
using StratosKingdom.Targeting;

namespace StratosKingdom.Characters;

/// <summary>
/// Root of every combat character scene (player and enemies). It owns explicit references to
/// its components and forwards the world's tick phases to them in a fixed order. It
/// coordinates; it does not contain gameplay rules:
/// action authority is the <see cref="AbilitySystemComponent"/>, body motion is the
/// <see cref="MovementController"/>, target choice is the <see cref="TargetingController"/>,
/// attack choice is the <see cref="ComboComponent"/>, hit outcomes are the
/// <see cref="CombatResolver"/>.
///
/// Actor clock (Runtime v0.2 §3): while in hitstop the actor's timeline, motion, combo windows
/// and buffer expiry are frozen; the world clock and other actors continue. A hitstop request
/// applies from the next world tick; overlapping requests keep the longer remaining time.
/// </summary>
[GlobalClass]
public partial class CombatActor : CharacterBody3D
{
    private TraceLog? _trace;
    private int _pendingHitstop;
    private HitReactionRequest? _pendingReaction;

    [Export]
    public string DisplayName { get; set; } = "Actor";

    [Export]
    public ActorTeam Team { get; set; } = ActorTeam.Enemy;

    [Export]
    public MovementController? Movement { get; set; }

    [Export]
    public AbilitySystemComponent? Abilities { get; set; }

    [Export]
    public TargetingController? Targeting { get; set; }

    [Export]
    public TargetableComponent? Targetable { get; set; }

    [Export]
    public ActorPresenter? Presenter { get; set; }

    [Export]
    public EnemyBrain? Brain { get; set; }

    /// <summary>Damage-receiving volumes (null: cannot be hit).</summary>
    [Export]
    public HurtboxComponent? Hurtbox { get; set; }

    /// <summary>Attack selection (null: the attack button requests nothing).</summary>
    [Export]
    public ComboComponent? Combo { get; set; }

    /// <summary>
    /// Height of the "chest" used by the camera look point and line-of-sight rays. REF-EXE for
    /// Sora: the camera looks at a point 170 units above the feet.
    /// </summary>
    [Export]
    public float ChestHeight { get; set; } = 1.7f;

    public ActorId Id { get; private set; } = ActorId.None;

    public bool IsRegistered => Id.IsValid;

    /// <summary>This tick's command, set in phase 1 by the controlling context.</summary>
    public InputFrame CurrentInput { get; private set; } = InputFrame.Neutral;

    public Transform3D SpawnTransform { get; set; }

    public float FacingYaw => Movement?.FacingYaw ?? Rotation.Y;

    public Vector3 ChestPosition => GlobalPosition + Vector3.Up * ChestHeight;

    public bool IsGrounded => Movement?.IsGrounded ?? true;

    /// <summary>Per-defender hit record (KH2 HitRecord). The player uses the 30-tick group timer.</summary>
    public HitLedger Ledger { get; private set; } = new(false);

    /// <summary>Bounded attack-press buffer (actor time).</summary>
    public ActionInputBuffer AttackBuffer { get; } = new();

    /// <summary>Action-button (Square) press waiting for Upper Slash's window (D-029).</summary>
    public ActionInputBuffer ActionBuffer { get; } = new();

    /// <summary>Remaining hitstop ticks (0 = running).</summary>
    public int HitstopRemaining { get; private set; }

    /// <summary>Frozen for the whole current world tick (decided in phase 0).</summary>
    public bool IsFrozenThisTick { get; private set; }

    /// <summary>Total ticks spent frozen since the last reset (tests, lab).</summary>
    public int FrozenTicksTotal { get; private set; }

    public bool IsDefeated { get; private set; }

    /// <summary>Last damage taken, for the lab ("t=.. N dmg from ..").</summary>
    public string LastHitTaken { get; set; } = string.Empty;

    /// <summary>Buffer lifetime in actor ticks (set by the world from CombatRules).</summary>
    public int AttackBufferTicks { get; set; } = 20;

    /// <summary>Live aerial combat values from the world's rules (pursuit caps, Milestone 4).</summary>
    public Combat.AerialTuning Aerial { get; set; } = new();

    /// <summary>Live action-button values from the world's rules (Upper Slash window, buffer).</summary>
    public Combat.ContextualActionTuning ContextualAction { get; set; } = new();

    /// <summary>Called once by <see cref="CombatWorld.RegisterActor"/> after the scene is wired.</summary>
    public void InitializeForWorld(ActorId id, TraceLog trace)
    {
        Id = id;
        _trace = trace;
        SpawnTransform = GlobalTransform;
        Ledger = new HitLedger(usesGroupTimer: Team == ActorTeam.Player);
        ValidateReferences();

        Movement?.Initialize(this, id, trace);
        Abilities?.Initialize(id, Movement, trace);
        if (Abilities != null) Abilities.Actor = this;
        Brain?.Initialize(this);
        Targeting?.Initialize(this, trace);
        Combo?.Initialize(id, trace);
        if (Targetable != null)
        {
            Targetable.OwnerActorId = id;
        }

        Movement?.TeleportTo(SpawnTransform);
        Abilities?.SyncPhysicalTags(IsGrounded);
        Presenter?.Initialize(this);
    }

    // ---- Combat requests (resolver, phase 6) ----

    /// <summary>Hitstop from the next world tick; overlapping requests keep the maximum.</summary>
    public void RequestHitstop(int ticks)
    {
        _pendingHitstop = Mathf.Max(_pendingHitstop, ticks);
    }

    /// <summary>Forced reaction for the next arbitration; the strongest request of a tick wins (stable: first on a tie).</summary>
    public void QueueReaction(HitReactionRequest request)
    {
        if (_pendingReaction == null || request.Strength > _pendingReaction.Strength)
        {
            _pendingReaction = request;
        }
    }

    public HitReactionRequest? PendingReaction => _pendingReaction;

    /// <summary>Writes one trace line for this actor (router and lab notes).</summary>
    public void TraceEvent(int worldTick, TraceCategory category, string message)
    {
        _trace?.Add(worldTick, Id, category, message);
    }

    // ---- Tick phases, called by CombatWorld in this order ----

    /// <summary>Phase 0: clears the command slot and decides whether this actor is frozen this tick.</summary>
    public void BeginTick(int worldTick)
    {
        CurrentInput = InputFrame.Neutral;
        IsFrozenThisTick = HitstopRemaining > 0;
        Movement?.BeginTick(worldTick);
    }

    /// <summary>Phase 1: the controlling context hands over this tick's command.</summary>
    public void SetCommand(in InputFrame input)
    {
        CurrentInput = input;
    }

    /// <summary>Phase 1, after every command is gathered.</summary>
    public void UpdateTargeting(int worldTick, IReadOnlyList<CombatActor> actors)
    {
        Targeting?.Tick(worldTick, CurrentInput, actors);
    }

    /// <summary>
    /// Phase 2: physical tags first, then forced transitions (pending hit reaction, landing),
    /// then voluntary requests. Every request goes through the ASC. A frozen actor only
    /// captures its attack press (evaluated after the freeze).
    /// </summary>
    public void ArbitrateActions(int worldTick, IReadOnlyList<CombatActor> actors)
    {
        if (Abilities == null || IsDefeated)
        {
            return;
        }

        Abilities.SyncPhysicalTags(IsGrounded);

        if (IsFrozenThisTick)
        {
            if (CurrentInput.Attack.Pressed && Combo != null)
            {
                AttackBuffer.Capture("Attack", worldTick, AttackBufferTicks);
            }

            if (CurrentInput.Action.Pressed && Combo != null)
            {
                ActionBuffer.Capture("Action", worldTick, ContextualAction.ActionBufferTicks);
            }

            return;
        }

        if (_pendingReaction != null)
        {
            StartPendingReaction(worldTick);
        }

        else if (Abilities.ActiveExecution?.GuardIntercepted == true)
        {
            var recoil = new AbilityContext(worldTick, AbilityRequestKind.Forced, CurrentInput, "guard intercepted hit");
            var guard = Abilities.ActiveExecution;
            if (!Abilities.RequestAbility("guard_recoil", recoil).Allowed)
                guard.GuardIntercepted = false;
        }

        if (Movement != null && Movement.ConsumeLandedEvent()
            && Abilities.IsGranted(PlayerActionRouter.LandAbility)
            && Abilities.ActiveExecution?.Ability.Category != AbilityCategory.HitReaction)
        {
            var forced = new AbilityContext(worldTick, AbilityRequestKind.Forced, CurrentInput, "touchdown");
            Abilities.RequestAbility(PlayerActionRouter.LandAbility, forced);
        }

        if (Brain != null)
        {
            Brain.RequestAction(this, worldTick);
        }
        else
        {
            PlayerActionRouter.RouteVoluntaryRequests(this, Abilities, actors, worldTick);
        }
    }

    /// <summary>Phase 3.</summary>
    public void EvaluateTimeline(int worldTick)
    {
        if (IsFrozenThisTick)
        {
            return;
        }

        Abilities?.EvaluateTimeline(new AbilityTickContext(worldTick, Id, CurrentInput, Movement));
    }

    /// <summary>Phase 4.</summary>
    public void MoveBody(int worldTick)
    {
        if (IsFrozenThisTick)
        {
            Movement?.TickFrozen();
            return;
        }

        Movement?.Tick(CurrentInput, worldTick);
    }

    /// <summary>Phase 7: completion and cleanup (not while frozen), defeat, actor clocks, presentation sampling.</summary>
    public void EndTick(int worldTick)
    {
        if (!IsFrozenThisTick)
        {
            Abilities?.EndTick(worldTick);
            AttackBuffer.AdvanceActorTick(worldTick);
            ActionBuffer.AdvanceActorTick(worldTick);
        }
        else
        {
            FrozenTicksTotal++;
            HitstopRemaining--;
        }

        if (_pendingHitstop > 0)
        {
            HitstopRemaining = Mathf.Max(HitstopRemaining, _pendingHitstop);
            _trace?.Add(worldTick, Id, TraceCategory.Combat, $"hitstop {HitstopRemaining} ticks from tick {worldTick + 1}");
            _pendingHitstop = 0;
        }

        if (Abilities != null)
        {
            Combo?.EndTick(Abilities, IsGrounded);
            if (!IsDefeated && Abilities.Attributes.IsDepleted)
            {
                Defeat(worldTick, "HP reached 0");
            }
        }

        Presenter?.OnSimulationTick(this, worldTick);
    }

    /// <summary>
    /// Death / lab defeat: ends the action (Death), clears pending input and reactions, stops
    /// being targetable and hittable, hides the visuals. Reset restores everything.
    /// </summary>
    public void Defeat(int worldTick, string reason)
    {
        if (IsDefeated)
        {
            return;
        }

        IsDefeated = true;
        Abilities?.CancelActive(AbilityEndReason.Death, reason, worldTick);
        AttackBuffer.Drop(worldTick, "defeated");
        ActionBuffer.Drop(worldTick, "defeated");
        _pendingReaction = null;
        _pendingHitstop = 0;
        HitstopRemaining = 0;
        Targetable?.SetDefeated(true);
        if (Presenter?.VisualRoot != null)
        {
            Presenter.VisualRoot.Visible = false;
        }

        _trace?.Add(worldTick, Id, TraceCategory.Combat, $"{DisplayName} defeated: {reason}");
    }

    /// <summary>Restores the spawn state without restarting the engine (Runtime v0.2 §6).</summary>
    public void ResetToSpawn(int worldTick)
    {
        Abilities?.ResetRuntimeState(worldTick);
        Targeting?.ResetRuntimeState();
        Combo?.ResetRuntimeState();
        Brain?.Reset();
        Targetable?.SetDefeated(false);
        Targetable?.SetIndicator(TargetIndicatorState.None);
        IsDefeated = false;
        HitstopRemaining = 0;
        IsFrozenThisTick = false;
        FrozenTicksTotal = 0;
        _pendingHitstop = 0;
        _pendingReaction = null;
        Ledger.Clear();
        AttackBuffer.Clear();
        ActionBuffer.Clear();
        LastHitTaken = string.Empty;
        if (Presenter?.VisualRoot != null)
        {
            // The lab's "defeat" hides the visuals; reset shows them again.
            Presenter.VisualRoot.Visible = true;
        }

        Movement?.TeleportTo(SpawnTransform);
        if (Movement == null)
        {
            GlobalTransform = SpawnTransform;
            ResetPhysicsInterpolation();
        }

        Abilities?.SyncPhysicalTags(IsGrounded);
        CurrentInput = InputFrame.Neutral;
        Presenter?.OnSimulationTick(this, worldTick);
        _trace?.Add(worldTick, Id, TraceCategory.World, $"reset to spawn {SpawnTransform.Origin}");
    }

    public Godot.Collections.Dictionary GetDebugState()
    {
        var state = new Godot.Collections.Dictionary
        {
            ["id"] = Id.ToString(),
            ["name"] = DisplayName,
            ["team"] = Team.ToString(),
            ["position"] = GlobalPosition,
            ["defeated"] = IsDefeated,
            ["hitstop"] = HitstopRemaining,
        };
        if (Abilities != null)
        {
            state["abilities"] = Abilities.GetDebugState();
        }

        if (Movement != null)
        {
            state["movement"] = Movement.GetDebugState();
        }

        if (Targeting != null)
        {
            state["soft_target"] = Targeting.SoftTarget.ToString();
            state["hard_lock"] = Targeting.HardLock.ToString();
        }

        if (Targetable != null)
        {
            state["targetable"] = Targetable.IsTargetable;
        }

        if (Combo != null)
        {
            state["combo_count"] = Combo.State.Count;
            state["combo_report"] = Combo.LastReport?.ToString() ?? string.Empty;
        }

        return state;
    }

    private void StartPendingReaction(int worldTick)
    {
        HitReactionRequest request = _pendingReaction!;
        _pendingReaction = null;
        StringName abilityId = request.Kind == HitReactionKind.Launch
            ? PlayerActionRouter.HitLaunchAbility
            : PlayerActionRouter.HitFlinchAbility;
        if (!Abilities!.IsGranted(abilityId))
        {
            return;
        }

        var forced = new AbilityContext(worldTick, AbilityRequestKind.Forced, CurrentInput, $"hit by {request.Attacker}")
        {
            Reaction = request,
        };
        if (Abilities.RequestAbility(abilityId, forced).Allowed)
        {
            AttackBuffer.Drop(worldTick, "interrupted by a hit reaction");
        ActionBuffer.Drop(worldTick, "interrupted by a hit reaction");
        }
    }

    private void ValidateReferences()
    {
        if (Abilities == null)
        {
            GD.PushWarning($"[{DisplayName}] has no AbilitySystemComponent; it cannot act.");
        }

        if (Team == ActorTeam.Player && Movement == null)
        {
            GD.PushError($"[{DisplayName}] is a player actor without a MovementController.");
        }
    }
}
