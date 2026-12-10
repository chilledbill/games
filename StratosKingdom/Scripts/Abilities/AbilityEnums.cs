namespace StratosKingdom.Abilities;

/// <summary>
/// Independent permission/effect windows on an action timeline (Master v2.1 §4.2 plus the
/// three cancel kinds needed by the KH2 landing). Windows are half-open [Start, EndExclusive).
/// Values are serialized in .tres files: append new kinds at the end, never reorder.
/// </summary>
public enum ActionWindowKind
{
    Hit = 0,
    Chain = 1,
    MagicChain = 2,
    FinisherChain = 3,
    TurnToTarget = 4,
    Guard = 5,
    Invulnerable = 6,
    NoGravity = 7,
    AllowMovement = 8,
    ReactionCommand = 9,

    /// <summary>Any voluntary action may cancel this one (KH2 landing's "allow reaction command" range).</summary>
    CancelByAnyAction = 10,

    /// <summary>Only a jump may cancel this one (KH2: jumping ends the landing hold at any frame).</summary>
    CancelByJump = 11,

    /// <summary>Stick input ends this action and hands control to locomotion (landing hold).</summary>
    ExitOnStickInput = 12,
    Counter = 13,
    Recovery = 14,
    RollToDash = 15,
}

/// <summary>One-shot timeline events. Serialized as integers: append only.</summary>
public enum ActionEventKind
{
    /// <summary>The jump's airborne arc starts on this tick (KH2 motion trigger "jump frame").</summary>
    JumpTakeoff = 0,
}

/// <summary>Coarse family of an ability, used by cancel windows. Serialized: append only.</summary>
public enum AbilityCategory
{
    Jump = 0,
    Landing = 1,
    Attack = 2,
    Defense = 3,
    Magic = 4,
    ReactionCommand = 5,

    /// <summary>Forced reactions to being hit (flinch, launch).</summary>
    HitReaction = 6,
}

/// <summary>Which code implements an ability's behavior. Serialized: append only.</summary>
public enum AbilityBehaviorKind
{
    None = 0,
    JumpTakeoff = 1,
    Landing = 2,

    /// <summary>Melee attack: root motion and hit events from <c>AbilityDefinition.Melee</c>.</summary>
    MeleeAttack = 3,

    /// <summary>Defender flinch: hit-back push, then held until the timeline ends.</summary>
    HitFlinch = 4,

    /// <summary>Defender launch: KH2 blow flight until touchdown, then <c>RecoveryTicks</c> down.</summary>
    HitLaunch = 5,
    DefensiveMotion = 6,
}

/// <summary>Voluntary requests come from input or AI; forced ones from game rules (landing, reactions, reset).</summary>
public enum AbilityRequestKind
{
    Voluntary,
    Forced,
}

public enum ExecutionStatus
{
    Active,
    Completed,
    Interrupted,
}

public enum AbilityEndReason
{
    None,

    /// <summary>The timeline ran to its last tick.</summary>
    TimelineFinished,

    /// <summary>The behavior finished the action early (takeoff, stick exit, ...).</summary>
    BehaviorCompleted,

    /// <summary>A legal cancel window let a new action replace it.</summary>
    CancelledByNewAction,

    /// <summary>A forced transition (landing, hit reaction) replaced it.</summary>
    ForcedTransition,

    Reset,
    Death,
}

/// <summary>Explicit reason codes for rejected requests (GAS-Lite §2).</summary>
public enum ActivationFailure
{
    None,
    NotGranted,
    Dead,
    MissingTag,
    BlockedTag,
    CancelClosed,
    NotImplemented,
    NoTarget,
    InsufficientMp,

    /// <summary>The combo table produced no row (a table without its fallback row).</summary>
    NoComboRow,

    /// <summary>The combo ended with its last finisher; nothing new until that finisher ends (in the air: until landing).</summary>
    ComboComplete,

    /// <summary>The airtime's attack budget is spent (no unlimited flight); nothing new until landing.</summary>
    AirStepLimit,

    /// <summary>A contextual route (e.g. Upper Slash on the action button) does not apply right now.</summary>
    NotApplicable,
}
