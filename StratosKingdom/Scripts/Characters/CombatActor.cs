using Godot;
using StratosKingdom.Abilities;
using StratosKingdom.Abilities.Behaviors;
using StratosKingdom.Core;
using StratosKingdom.InputSystem;
using StratosKingdom.Presentation;
using StratosKingdom.Targeting;

namespace StratosKingdom.Characters;

/// <summary>
/// Root of every combat character scene (player and enemies). It owns explicit references to
/// its components and forwards the world's tick phases to them in a fixed order. It
/// coordinates; it does not contain gameplay rules:
/// action authority is the <see cref="AbilitySystemComponent"/>, body motion is the
/// <see cref="MovementController"/>, target choice is the <see cref="TargetingController"/>.
///
/// Players and enemies differ only by which components exist and who supplies
/// <see cref="CurrentInput"/> (a <c>PlayerContext</c> for players; nothing yet for the
/// stationary dummies; enemy AI later).
/// </summary>
[GlobalClass]
public partial class CombatActor : CharacterBody3D
{
    private TraceLog? _trace;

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

    /// <summary>Called once by <see cref="CombatWorld.RegisterActor"/> after the scene is wired.</summary>
    public void InitializeForWorld(ActorId id, TraceLog trace)
    {
        Id = id;
        _trace = trace;
        SpawnTransform = GlobalTransform;
        ValidateReferences();

        Movement?.Initialize(this, id, trace);
        Abilities?.Initialize(id, Movement, trace);
        Targeting?.Initialize(this, trace);
        if (Targetable != null)
        {
            Targetable.OwnerActorId = id;
        }

        Movement?.TeleportTo(SpawnTransform);
        Abilities?.SyncPhysicalTags(IsGrounded);
        Presenter?.Initialize(this);
    }

    // ---- Tick phases, called by CombatWorld in this order ----

    /// <summary>Phase 0.</summary>
    public void BeginTick(int worldTick)
    {
        CurrentInput = InputFrame.Neutral;
        Movement?.BeginTick(worldTick);
    }

    /// <summary>Phase 1: the controlling context hands over this tick's command.</summary>
    public void SetCommand(in InputFrame input)
    {
        CurrentInput = input;
    }

    /// <summary>Phase 1, after every command is gathered.</summary>
    public void UpdateTargeting(int worldTick, System.Collections.Generic.IReadOnlyList<CombatActor> actors)
    {
        Targeting?.Tick(worldTick, CurrentInput, actors);
    }

    /// <summary>
    /// Phase 2: physical tags first, then forced transitions (landing), then voluntary requests.
    /// Every request goes through the ASC.
    /// </summary>
    public void ArbitrateActions(int worldTick)
    {
        if (Abilities == null)
        {
            return;
        }

        Abilities.SyncPhysicalTags(IsGrounded);

        if (Movement != null && Movement.ConsumeLandedEvent() && Abilities.IsGranted(PlayerActionRouter.LandAbility))
        {
            var forced = new AbilityContext(worldTick, AbilityRequestKind.Forced, CurrentInput, "touchdown");
            Abilities.RequestAbility(PlayerActionRouter.LandAbility, forced);
        }

        PlayerActionRouter.RouteVoluntaryRequests(this, Abilities, worldTick);
    }

    /// <summary>Phase 3.</summary>
    public void EvaluateTimeline(int worldTick)
    {
        Abilities?.EvaluateTimeline(new AbilityTickContext(worldTick, Id, CurrentInput, Movement));
    }

    /// <summary>Phase 4.</summary>
    public void MoveBody(int worldTick)
    {
        Movement?.Tick(CurrentInput, worldTick);
    }

    /// <summary>Phase 7: completion and cleanup, then presentation sampling.</summary>
    public void EndTick(int worldTick)
    {
        Abilities?.EndTick(worldTick);
        Presenter?.OnSimulationTick(this, worldTick);
    }

    /// <summary>Restores the spawn state without restarting the engine (Runtime v0.2 §6).</summary>
    public void ResetToSpawn(int worldTick)
    {
        Abilities?.ResetRuntimeState(worldTick);
        Targeting?.ResetRuntimeState();
        Targetable?.SetDefeated(false);
        Targetable?.SetIndicator(TargetIndicatorState.None);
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

        return state;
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
