using System.Collections.Generic;
using Godot;
using StratosKingdom.Abilities;
using StratosKingdom.Characters;
using StratosKingdom.Core;
using StratosKingdom.Targeting;

namespace StratosKingdom.Combat;

public enum ActionButtonState
{
    /// <summary>A press now starts Upper Slash.</summary>
    Ready,

    /// <summary>The running swing's window is still ahead: a buffered press waits for it.</summary>
    Waiting,

    /// <summary>Not possible in this swing (or not equipped, airborne, at the combo's end...).</summary>
    Unavailable,
}

/// <summary>What the action button would do now, and why (Input Monitor, action buffer, tests).</summary>
public sealed record ActionButtonStatus(ActionButtonState State, string Reason, ActionWindow Window, int SwingTick)
{
    public static ActionButtonStatus Ready(string reason, ActionWindow window, int tick) => new(ActionButtonState.Ready, reason, window, tick);

    public static ActionButtonStatus Waiting(string reason, ActionWindow window, int tick) => new(ActionButtonState.Waiting, reason, window, tick);

    public static ActionButtonStatus Unavailable(string reason, ActionWindow window, int tick = -1) => new(ActionButtonState.Unavailable, reason, window, tick);
}

/// <summary>The last attack-button decision, kept for the Combat Lab ("why that attack?").</summary>
public sealed record ComboSelectionReport(
    int WorldTick,
    int Count,
    int Finishers,
    int MaxCount,
    int CurrentMotion,
    bool FromAttack,
    bool PreviousConnected,
    ComboChoice? Choice,
    IReadOnlyList<ComboRowVerdict> Verdicts,
    string Result);

/// <summary>
/// Chooses which attack the attack button asks for, using the actor's combo table and the KH2
/// selector (<see cref="ComboResolver"/>). It is not an action authority: it builds the
/// situation, picks a row and asks the ASC; only an accepted request commits the counters.
/// Per-actor runtime state lives here (<see cref="State"/>); the table and loadout are shared data.
/// </summary>
[GlobalClass]
public partial class ComboComponent : Node
{
    private readonly List<ComboRowData> _rows = new();
    private readonly HashSet<StringName> _equipped = new();
    private TraceLog? _trace;
    private ActorId _owner;

    [Export]
    public ComboTable? Table { get; set; }

    /// <summary>Air rows (flag Air). Joined after the ground rows; the air flag keeps the domains apart.</summary>
    [Export]
    public ComboTable? AirTable { get; set; }

    /// <summary>
    /// Equipped combo abilities (shared data). The component works on a private copy made at
    /// initialization (<see cref="Loadout"/>), so Lab toggles affect only this actor.
    /// </summary>
    [Export]
    public AbilityLoadout? StartingLoadout { get; set; }

    /// <summary>
    /// PORT-ONLY option (reference s206, the reference user's wish, not KH2): while locked on, kind-2
    /// rows that need no ability are measured against the locked target alone. Off = KH2's rule
    /// (every target counts). DecisionLog D-020.
    /// </summary>
    [Export]
    public bool PortLockFiltersBaseKind2Rows { get; set; }

    /// <summary>This actor's loadout (a copy of <see cref="StartingLoadout"/>).</summary>
    public AbilityLoadout Loadout { get; private set; } = new();

    /// <summary>Ground combo length: 3 + Combo Plus − Negative Combo.</summary>
    public int MaxGroundCount => Loadout.GroundMaxCount;

    /// <summary>Air combo length: 3 + Air Combo Plus − Negative Combo.</summary>
    public int MaxAirCount => Loadout.AirMaxCount;

    /// <summary>Finishers per combo: 1 + Finishing Plus.</summary>
    public int MaxFinishers => Loadout.MaxFinishers;

    public int MaxCountFor(bool air) => air ? MaxAirCount : MaxGroundCount;

    /// <summary>
    /// Attacks started since the actor last stood on the ground. Never more than
    /// <see cref="AirStepLimit"/>: whatever the route (combo, isolation test, ground-to-air jump), no
    /// sequence of presses keeps the actor up indefinitely (Master v2.1 M4 exit gate). Landing resets it.
    /// </summary>
    public int AirStepsThisAirtime { get; private set; }

    /// <summary>The air combo plus its finishers, plus one for the ground-to-air jump attack.</summary>
    public int AirStepLimit => MaxAirCount + MaxFinishers + 1;

    /// <summary>Combo Master: whiffed ground swings advance the count.</summary>
    public bool ComboMaster
    {
        get => Loadout.ComboMaster;
        set => Loadout.ComboMaster = value;
    }

    /// <summary>
    /// Combat Lab isolation test: while set, the attack button asks the ASC for this ability every
    /// time (no counters, no row walk, no combo-complete gate). The request still goes through the
    /// ASC with its tags, windows and buffer, and through the same melee behavior and resolver.
    /// Null = normal contextual combat.
    /// </summary>
    public StringName? IsolatedAbility { get; private set; }

    public ComboState State { get; } = new();

    public ComboSelectionReport? LastReport { get; private set; }

    /// <summary>Summary of the last finished combo (steps and effective hits), for the lab.</summary>
    public string LastComboSummary { get; private set; } = string.Empty;

    public IReadOnlyList<ComboRowData> Rows => _rows;

    public void Initialize(ActorId owner, TraceLog? trace)
    {
        _owner = owner;
        _trace = trace;
        Loadout = StartingLoadout?.Copy() ?? new AbilityLoadout();
        RebuildRows();
    }

    /// <summary>Lab: replace this actor's loadout (a copy is kept). Applies to the next press.</summary>
    public void SetLoadout(AbilityLoadout loadout)
    {
        Loadout = loadout.Copy();
        _trace?.Add(0, _owner, TraceCategory.Lab, $"loadout: {Loadout.Describe()}");
    }

    /// <summary>Live tuning: future selections use the new table.</summary>
    public void ReplaceTable(ComboTable table)
    {
        Table = table;
        RebuildRows();
    }

    /// <summary>Lab: start (ability id) or end (null) the isolation test. Applies to the next press.</summary>
    public void SetIsolation(StringName? abilityId)
    {
        IsolatedAbility = abilityId is { IsEmpty: false } ? abilityId : null;
        State.Clear();
        _trace?.Add(0, _owner, TraceCategory.Lab, IsolatedAbility != null
            ? $"isolation test: attack button repeats {IsolatedAbility}"
            : "isolation test off: normal contextual combat");
    }

    public void ResetRuntimeState()
    {
        State.Clear();
        AirStepsThisAirtime = 0;
        LastReport = null;
        LastComboSummary = string.Empty;
    }

    /// <summary>
    /// Attack button: update the counters for this press, select a row and request its ability.
    /// <paramref name="logRejection"/> false checks first and only requests when allowed, so a
    /// press waiting in the buffer is not written to the trace as a refusal every tick.
    /// <paramref name="freshPress"/> keeps the selection report for the lab even when refused.
    /// </summary>
    public ActivationResult TryStartAttack(
        CombatActor self,
        AbilitySystemComponent abilities,
        IReadOnlyList<CombatActor> actors,
        in AbilityContext baseContext,
        bool logRejection,
        bool freshPress = false)
    {
        if (IsolatedAbility != null)
        {
            return TryStartIsolated(self, abilities, actors, baseContext, logRejection);
        }

        AbilityExecution? active = abilities.ActiveExecution;
        MeleeAttackState? previous = active?.Melee;
        bool air = !self.IsGrounded;

        // An air swing that ended in the air keeps its combo through the fall (State.AirCarry).
        bool carry = previous == null && active == null && air && State.AirCarry;
        bool fromAttack = previous != null || carry;
        bool previousFinisher = previous?.IsFinisher ?? (carry && State.AirCarryFinisher);
        int currentMotion = previous?.MotionId ?? (carry ? State.CurrentMotion : 0);
        int maxCount = MaxCountFor(air);
        RebuildEquippedSet();

        (int count, int finishers) = ComboCounter.Next(
            State, fromAttack, previous?.Connected ?? false, previousFinisher, ComboMaster, air, MaxFinishers);
        ComboSituation situation = BuildSituation(self, actors, air, count, finishers, currentMotion);

        // After a finisher, only a further finisher may follow, and only when Finishing Plus
        // let the finisher counter advance (it connected, or in the air it simply ran, and another
        // is allowed). Otherwise the combo is over: on the ground until the finisher's animation
        // ends, in the air until landing (reference "Combo selection").
        bool comboComplete = previousFinisher && finishers <= State.Finishers;
        bool airLimit = air && AirStepsThisAirtime >= AirStepLimit;
        ComboChoice? choice = comboComplete || airLimit ? null : ComboResolver.Select(_rows, situation);

        ActivationResult result;
        AirPursuit? pursuit = null;
        if (comboComplete)
        {
            string where = air ? "nothing new until landing" : "the combo ends with it";
            result = ActivationResult.Rejected(ActivationFailure.ComboComplete,
                $"finisher {State.Finishers} of {MaxFinishers} {((previous?.Connected ?? false) || air ? "was the last" : "did not connect")}: {where}");
        }
        else if (airLimit)
        {
            result = ActivationResult.Rejected(ActivationFailure.AirStepLimit,
                $"{AirStepsThisAirtime} attacks this airtime (limit {AirStepLimit}): nothing new until landing");
        }
        else if (choice == null)
        {
            result = ActivationResult.Rejected(ActivationFailure.NoComboRow, "no combo row passed and the table has no fallback row");
        }
        else
        {
            pursuit = PursuitFor(self, choice, actors);
            if (pursuit is { FromGround: true })
            {
                // Launching into the air restarts the count (reference "Attack movement").
                count = 1;
                finishers = 1;
            }

            AbilityContext context = baseContext with
            {
                Combo = choice,
                AimYaw = AimFor(self, choice, actors, baseContext.Input.MoveWorld),
                Source = $"{baseContext.Source}: {choice}",
                Pursuit = pursuit,
                HoverWindowScale = self.Aerial.HoverWindowScale,
            };
            // A silent retry (buffered press) checks first, so waiting for a window does not
            // write a rejection to the trace every tick.
            ActivationResult check = logRejection
                ? ActivationResult.Success()
                : abilities.CanActivate(choice.Row.AbilityId, context.Kind, choice.IsFinisher);
            result = check.Allowed ? abilities.RequestAbility(choice.Row.AbilityId, context) : check;
        }

        if (result.Allowed && choice != null)
        {
            CommitStep(self, abilities, choice, count, finishers, fromAttack, air || pursuit is { FromGround: true }, pursuit, baseContext.WorldTick, "combo");
        }

        if (result.Allowed || logRejection || freshPress)
        {
            LastReport = new ComboSelectionReport(
                baseContext.WorldTick, count, finishers, maxCount, situation.CurrentMotion, fromAttack,
                previous?.Connected ?? false, choice, ComboResolver.Explain(_rows, situation),
                result.Allowed ? "started" : result.ToString());
        }

        return result;
    }

    /// <summary>Counters, airtime budget, trace and the readout's selection info for an accepted step.</summary>
    private void CommitStep(CombatActor self, AbilitySystemComponent abilities, ComboChoice choice, int count, int finishers,
        bool fromAttack, bool air, AirPursuit? pursuit, int worldTick, string source)
    {
        int maxCount = MaxCountFor(air);
        State.Count = count;
        State.Finishers = finishers;
        State.CurrentMotion = choice.Row.Motion;
        State.AirCarry = false;
        State.AirCarryFinisher = false;
        State.Air = air;
        State.StepsThisCombo = fromAttack && pursuit is not { FromGround: true } ? State.StepsThisCombo + 1 : 1;
        if (!fromAttack)
        {
            State.HitsThisCombo = 0;
        }

        if (air)
        {
            AirStepsThisAirtime++;
        }

        string pursuitText = pursuit != null ? $", {pursuit}" : string.Empty;
        _trace?.Add(worldTick, _owner, TraceCategory.Request,
            $"{(air ? "air" : "ground")} combo step {State.StepsThisCombo}: count {count}/{maxCount} finishers {finishers} -> {choice}{pursuitText}");
        if (abilities.ActiveExecution is { } started)
        {
            string reason = ComboExplainer.Reason(choice, count, maxCount);
            if (pursuit != null)
            {
                reason += $"; {pursuit.Reason}";
            }

            started.Selection = new AbilitySelectionInfo(
                source, reason, State.StepsThisCombo, maxCount,
                choice.IsFinisher, choice.IsFinisher ? finishers : 0, MaxFinishers, Air: air);
        }
    }

    /// <summary>
    /// Whether the action button can start Upper Slash now, later in the running swing, or not at
    /// all, and why. Pure read: the Input Monitor, the action buffer and the request share it, so
    /// what the monitor says is exactly what a press would do.
    /// <list type="bullet">
    /// <item>Upper Slash must be equipped, the actor grounded and not in the isolation test.</item>
    /// <item>A ground swing (not a finisher) must be running: Upper Slash stands for one step of the
    /// ground combo, so it is there only while the count after it stays below the combo's length
    /// (reference s177 rule for Square moves, a port choice; KH2's exact Square table is OPEN).</item>
    /// <item>The running swing's local tick decides Ready (inside the tuned window) or Wait (before it).</item>
    /// </list>
    /// </summary>
    public ActionButtonStatus EvaluateActionButton(CombatActor self, AbilitySystemComponent abilities)
    {
        ContextualActionTuning tuning = self.ContextualAction;
        var window = new ActionWindow(ActionWindowKind.Chain, tuning.UpperSlashWindowStart, tuning.UpperSlashWindowEnd);
        if (!Loadout.IsEquipped(AbilityLoadout.UpperSlash))
        {
            return ActionButtonStatus.Unavailable("Upper Slash is not equipped (key 0 panel)", window);
        }

        if (IsolatedAbility != null)
        {
            return ActionButtonStatus.Unavailable("isolation test is on", window);
        }

        if (!self.IsGrounded)
        {
            return ActionButtonStatus.Unavailable("airborne: Upper Slash is a ground combo move", window);
        }

        if (UpperSlashRow() == null)
        {
            return ActionButtonStatus.Unavailable("the combo table has no Upper Slash row", window);
        }

        AbilityExecution? active = abilities.ActiveExecution;
        MeleeAttackState? previous = active?.Melee;
        if (active == null || previous == null || previous.Aerial)
        {
            return ActionButtonStatus.Unavailable("no ground swing running: Upper Slash follows a ground combo swing", window);
        }

        if (active.Ability.Id == AbilityLoadout.UpperSlash)
        {
            return ActionButtonStatus.Unavailable("Upper Slash is already playing", window);
        }

        (int count, _) = ComboCounter.Next(State, true, previous.Connected, previous.IsFinisher, ComboMaster, false, MaxFinishers);
        if (previous.IsFinisher || count >= MaxGroundCount)
        {
            return ActionButtonStatus.Unavailable($"the combo is at {count} of {MaxGroundCount}: its last step is the finisher (Attack)", window);
        }

        int tick = active.LocalTick;
        if (tick < window.StartTick)
        {
            return ActionButtonStatus.Waiting($"window opens at t{window.StartTick} of {active.Ability.Id} (now t{tick})", window, tick);
        }

        if (tick >= window.EndTickExclusive)
        {
            return ActionButtonStatus.Unavailable($"too late: window closed at t{window.EndTickExclusive} of {active.Ability.Id} (now t{tick})", window, tick);
        }

        return ActionButtonStatus.Ready($"in the window t{window.StartTick}-{window.EndTickExclusive} of {active.Ability.Id} (now t{tick})", window, tick);
    }

    /// <summary>
    /// Action button (Square) during a ground combo: Upper Slash when equipped (Master v2.1 §9:
    /// "Contextual Square, opponent launch"). Only when <see cref="EvaluateActionButton"/> says Ready;
    /// the ASC checks the same window again (<see cref="AbilityContext.ContextualCancelWindow"/>).
    /// </summary>
    public ActivationResult TryStartActionButton(
        CombatActor self,
        AbilitySystemComponent abilities,
        IReadOnlyList<CombatActor> actors,
        in AbilityContext baseContext)
    {
        ActionButtonStatus status = EvaluateActionButton(self, abilities);
        if (status.State != ActionButtonState.Ready)
        {
            ActivationFailure failure = status.State == ActionButtonState.Waiting ? ActivationFailure.CancelClosed : ActivationFailure.NotApplicable;
            return ActivationResult.Rejected(failure, status.Reason);
        }

        MeleeAttackState previous = abilities.ActiveExecution!.Melee!;
        ComboRowData row = UpperSlashRow()!;
        (int count, int finishers) = ComboCounter.Next(
            State, true, previous.Connected, previous.IsFinisher, ComboMaster, false, MaxFinishers);
        ComboSituation situation = BuildSituation(self, actors, false, count, finishers, previous.MotionId);
        var choice = new ComboChoice(row, situation.Primary, ComboChoiceRoute.Contextual);
        AbilityContext context = baseContext with
        {
            Combo = choice,
            AimYaw = AimFor(self, choice, actors, baseContext.Input.MoveWorld),
            Source = $"{baseContext.Source}: {choice}",
            ContextualCancelWindow = status.Window,
        };
        ActivationResult result = abilities.RequestAbility(row.AbilityId, context);
        if (result.Allowed)
        {
            CommitStep(self, abilities, choice, count, finishers, true, false, null, baseContext.WorldTick, "action button");
        }

        return result;
    }

    private ComboRowData? UpperSlashRow()
    {
        foreach (ComboRowData candidate in _rows)
        {
            if (candidate.Kind == 0 && candidate.RequiredAbility == AbilityLoadout.UpperSlash)
            {
                return candidate;
            }
        }

        return null;
    }

    /// <summary>
    /// The hop and chase of a pursuit row (reference "Attack movement"): with a target, the rise
    /// that brings the attacker's middle level with the target's middle, clamped to the row's
    /// [JumpMin, JumpMax] (+ jump height with flag 2), and the planar speed gap / uptime clamped to
    /// [SpeedMin, SpeedMax]; with none, the row's default jump and SpeedMin along the facing. Then
    /// the Lab caps. Matching middles rather than measuring from the feet (the reference) keeps a
    /// level airborne target from lifting the attacker on every swing (PROVISIONAL, D-028).
    /// </summary>
    public AirPursuit? PursuitFor(CombatActor self, ComboChoice choice, IReadOnlyList<CombatActor> actors)
    {
        ComboRowData row = choice.Row;
        if (!row.IsPursuit)
        {
            return null;
        }

        bool fromGround = self.IsGrounded;
        AerialTuning caps = self.Aerial;
        float maxRise = fromGround ? caps.GroundToAirMaxRise : caps.AirPursuitMaxRise;
        float maxSpeed = fromGround ? caps.GroundToAirMaxSpeedPerTick : caps.AirPursuitMaxSpeedPerTick;
        float gravity = self.Movement?.Model.Constants.Gravity ?? 0.0f;
        CombatActor? target = choice.Target is { } geometry ? Find(actors, geometry.Id) : null;

        float riseUnits;
        float speedUnits;
        Vector2 direction;
        string reason;
        if (target != null && choice.Target is { } measured)
        {
            float extra = (row.Flags & ComboRowData.FlagJumpAdjust) != 0 ? JumpHeightUnits(self) : 0.0f;
            float ownMiddle = Kh2Units.MetersToUnits(MiddleHeight(self));
            float wanted = measured.Dy - ownMiddle;
            riseUnits = Mathf.Clamp(wanted, row.JumpMin, Mathf.Max(row.JumpMin, row.JumpMax + extra));
            float uptime = Mathf.Max(1.0f, JumpArc.ComputeUptime(Kh2Units.UnitsToMeters(riseUnits), gravity));
            float gap = Mathf.Max(0.0f, measured.Distance - measured.Radius);
            speedUnits = Mathf.Clamp(gap / uptime, row.SpeedMin, Mathf.Max(row.SpeedMin, row.SpeedMax));
            Vector2 toTarget = AngleMath.ToPlanar(target.GlobalPosition - self.GlobalPosition);
            direction = toTarget.LengthSquared() > 1e-8f ? toTarget.Normalized() : AngleMath.DirectionFromYaw(self.FacingYaw);
            reason = $"target {Kh2Units.UnitsToMeters(wanted):0.0} m above level, {Kh2Units.UnitsToMeters(gap):0.0} m away";
        }
        else
        {
            riseUnits = row.Jump;
            speedUnits = row.SpeedMin;
            direction = AngleMath.DirectionFromYaw(self.FacingYaw);
            reason = "no target: the row's default hop";
        }

        float rise = Mathf.Min(Kh2Units.UnitsToMeters(Mathf.Max(0.0f, riseUnits)), maxRise);
        float speed = Mathf.Min(Kh2Units.UnitsToMeters(Mathf.Max(0.0f, speedUnits)), maxSpeed);
        if (rise <= 0.0f && speed <= 0.0f && !fromGround)
        {
            return new AirPursuit(0.0f, Vector2.Zero, false, reason + " (no chase)");
        }

        return new AirPursuit(rise, direction * speed, fromGround, reason);
    }

    /// <summary>Middle of an actor's hurt span above its feet, meters (its combo "point").</summary>
    private static float MiddleHeight(CombatActor actor)
    {
        if (actor.Hurtbox == null)
        {
            return actor.ChestPosition.Y - actor.GlobalPosition.Y;
        }

        (float bottom, float top) = actor.Hurtbox.VerticalSpan();
        return (bottom + top) * 0.5f - actor.GlobalPosition.Y;
    }

    /// <summary>
    /// Isolation test: the chosen ability through the ASC, with its own combo row (if the table has
    /// one) so finisher flags, aim and the melee state match a normal start. No counters.
    /// </summary>
    private ActivationResult TryStartIsolated(
        CombatActor self,
        AbilitySystemComponent abilities,
        IReadOnlyList<CombatActor> actors,
        in AbilityContext baseContext,
        bool logRejection)
    {
        StringName abilityId = IsolatedAbility!;
        ComboRowData? row = null;
        foreach (ComboRowData candidate in _rows)
        {
            if (candidate.AbilityId == abilityId)
            {
                row = candidate;
                break;
            }
        }

        bool air = !self.IsGrounded;
        if (air && AirStepsThisAirtime >= AirStepLimit)
        {
            return ActivationResult.Rejected(ActivationFailure.AirStepLimit,
                $"{AirStepsThisAirtime} attacks this airtime (limit {AirStepLimit}): nothing new until landing");
        }

        ComboSituation situation = BuildSituation(self, actors, air, 1, 1, 0);
        row ??= new ComboRowData(-1, 3, -1, 0, 0, 0, abilityId, 0, 0, 0, 0, -2, 2, new StringName());
        var choice = new ComboChoice(row, situation.Primary, ComboChoiceRoute.Isolation);
        AirPursuit? pursuit = PursuitFor(self, choice, actors);
        AbilityContext context = baseContext with
        {
            Combo = choice,
            AimYaw = AimFor(self, choice, actors, baseContext.Input.MoveWorld),
            Source = $"{baseContext.Source}: isolation test {abilityId}",
            Pursuit = pursuit,
            HoverWindowScale = self.Aerial.HoverWindowScale,
        };
        ActivationResult check = logRejection ? ActivationResult.Success() : abilities.CanActivate(abilityId, context.Kind, choice.IsFinisher);
        ActivationResult result = check.Allowed ? abilities.RequestAbility(abilityId, context) : check;
        if (result.Allowed && (air || pursuit is { FromGround: true }))
        {
            AirStepsThisAirtime++;
        }

        if (result.Allowed && abilities.ActiveExecution is { } started)
        {
            State.StepsThisCombo++;
            started.Selection = new AbilitySelectionInfo(
                "isolation", ComboExplainer.Reason(choice, 1, 1), State.StepsThisCombo, 0, choice.IsFinisher, 0, 0, Isolated: true);
        }

        return result;
    }

    /// <summary>
    /// Phase 7. Landing resets the airtime budget. Once no attack is playing the combo is over
    /// (KH2: back in idle ends it), except an air swing that ended in the air: its combo carries
    /// through the fall until landing (<see cref="ComboState.AirCarry"/>).
    /// </summary>
    public void EndTick(AbilitySystemComponent abilities, bool grounded)
    {
        if (grounded)
        {
            AirStepsThisAirtime = 0;
        }

        if (State.Count == 0 || abilities.ActiveExecution?.Melee != null)
        {
            return;
        }

        if (!grounded && abilities.ActiveExecution == null && abilities.LastEndedExecution is
            { Melee: { Aerial: true } melee, EndReason: AbilityEndReason.TimelineFinished })
        {
            if (!State.AirCarry)
            {
                State.AirCarry = true;
                State.AirCarryFinisher = melee.IsFinisher;
            }

            return;
        }

        LastComboSummary = $"last combo: {State.StepsThisCombo} attack(s), {State.HitsThisCombo} effective hit(s), reached count {State.Count}";
        State.Clear();
    }

    /// <summary>Resolver callback: an effective hit by this actor's attack.</summary>
    public void OnEffectiveHit()
    {
        State.HitsThisCombo++;
    }

    /// <summary>Builds the resolver's view of the targets (KH2 units, y-up). Public for tests and the lab.</summary>
    public ComboSituation BuildSituation(CombatActor self, IReadOnlyList<CombatActor> actors, bool air, int count, int finishers, int currentMotion)
    {
        TargetingController? targeting = self.Targeting;
        ActorId primaryId = targeting?.PrimaryTarget ?? ActorId.None;
        CombatActor? primaryActor = primaryId.IsValid ? Find(actors, primaryId) : null;
        Vector3 feet = self.GlobalPosition;

        // Aim basis: the direction to the primary target when there is one, else the facing
        // (reference: KH2 measures facing from the primary's direction, 0x140401BB0).
        Vector2 aim = AngleMath.DirectionFromYaw(self.FacingYaw);
        if (primaryActor != null)
        {
            Vector2 toPrimary = AngleMath.ToPlanar(primaryActor.GlobalPosition - feet);
            if (toPrimary.LengthSquared() > 1e-8f)
            {
                aim = toPrimary.Normalized();
            }
        }

        var all = new List<ComboTargetGeometry>();
        ComboTargetGeometry? primary = null;
        foreach (CombatActor actor in actors)
        {
            if (actor == self || actor.Team == self.Team || actor.Targetable is not { IsTargetable: true })
            {
                continue;
            }

            ComboTargetGeometry geometry = Measure(self, actor, aim);
            all.Add(geometry);
            if (actor.Id == primaryId)
            {
                primary = geometry;
            }
        }

        return new ComboSituation(
            air, count, finishers, MaxCountFor(air), currentMotion, primary, all,
            targeting?.HardLock ?? ActorId.None, _equipped, JumpHeightUnits(self))
        {
            LockFiltersBaseKind2Rows = PortLockFiltersBaseKind2Rows,
        };
    }

    /// <summary>One target measured as the combo table measures it (reference <c>TargetInfo::body</c>).</summary>
    public static ComboTargetGeometry Measure(CombatActor self, CombatActor target, Vector2 aim)
    {
        Vector3 feet = self.GlobalPosition;
        Vector2 toTarget = AngleMath.ToPlanar(target.GlobalPosition - feet);
        float distance = toTarget.Length();
        float facingDot = distance > 1e-5f ? Mathf.Clamp(aim.Dot(toTarget / distance), -1.0f, 1.0f) : 1.0f;
        float radius = target.Targetable?.Radius ?? 0.0f;

        float bottom;
        float top;
        if (target.Hurtbox != null)
        {
            (bottom, top) = target.Hurtbox.VerticalSpan();
        }
        else
        {
            bottom = target.GlobalPosition.Y;
            top = target.ChestPosition.Y;
        }

        float middle = (bottom + top) * 0.5f;
        return new ComboTargetGeometry(
            target.Id,
            Kh2Units.MetersToUnits(distance),
            Kh2Units.MetersToUnits(middle - feet.Y),
            Kh2Units.MetersToUnits(radius),
            Kh2Units.MetersToUnits((top - bottom) * 0.5f),
            facingDot);
    }

    /// <summary>
    /// The facing the swing commits to: toward the target its row passed on, else the stick,
    /// else unchanged. PROVISIONAL: KH2 snaps to the target at the swing's start (reference
    /// stage 197/199 notes); the exact turn rule is not extracted.
    /// </summary>
    private static float? AimFor(CombatActor self, ComboChoice choice, IReadOnlyList<CombatActor> actors, Vector2 moveWorld)
    {
        if (choice.Target is { } target && Find(actors, target.Id) is { } targetActor)
        {
            Vector2 toTarget = AngleMath.ToPlanar(targetActor.GlobalPosition - self.GlobalPosition);
            if (toTarget.LengthSquared() > 1e-8f)
            {
                return AngleMath.YawFromDirection(toTarget);
            }
        }

        if (self.Movement != null && self.Movement.HasMovementIntent(moveWorld))
        {
            return AngleMath.YawFromDirection(moveWorld);
        }

        return null;
    }

    private static float JumpHeightUnits(CombatActor self) =>
        self.Movement?.Parameters?.JumpHeightUnits ?? 185.0f;

    private static CombatActor? Find(IReadOnlyList<CombatActor> actors, ActorId id)
    {
        foreach (CombatActor actor in actors)
        {
            if (actor.Id == id)
            {
                return actor;
            }
        }

        return null;
    }

    private void RebuildRows()
    {
        _rows.Clear();
        if (Table == null)
        {
            return;
        }

        foreach (ComboRule rule in Table.Rows)
        {
            if (rule != null)
            {
                _rows.Add(ComboRowData.From(rule));
            }
        }

        foreach (ComboRule rule in AirTable?.Rows ?? new Godot.Collections.Array<ComboRule>())
        {
            if (rule != null)
            {
                _rows.Add(ComboRowData.From(rule));
            }
        }
    }

    private void RebuildEquippedSet()
    {
        _equipped.Clear();
        foreach (StringName ability in Loadout.Equipped)
        {
            _equipped.Add(ability);
        }
    }
}
