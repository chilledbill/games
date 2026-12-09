using System.Collections.Generic;
using Godot;
using StratosKingdom.Abilities;
using StratosKingdom.Characters;
using StratosKingdom.Core;
using StratosKingdom.Targeting;

namespace StratosKingdom.Combat;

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

    /// <summary>Finishers per combo: 1 + Finishing Plus.</summary>
    public int MaxFinishers => Loadout.MaxFinishers;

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
        bool fromAttack = previous != null;
        bool air = !self.IsGrounded;
        RebuildEquippedSet();

        (int count, int finishers) = ComboCounter.Next(
            State, fromAttack, previous?.Connected ?? false, previous?.IsFinisher ?? false, ComboMaster, air, MaxFinishers);
        ComboSituation situation = BuildSituation(self, actors, air, count, finishers, previous?.MotionId ?? 0);

        // After a finisher, only a further finisher may follow, and only when Finishing Plus
        // let the finisher counter advance (it connected and another is allowed). Otherwise the
        // combo is over until the finisher's animation ends (reference "Combo selection").
        bool comboComplete = previous is { IsFinisher: true } && finishers <= State.Finishers;
        ComboChoice? choice = comboComplete ? null : ComboResolver.Select(_rows, situation);

        ActivationResult result;
        if (comboComplete)
        {
            result = ActivationResult.Rejected(ActivationFailure.ComboComplete,
                $"finisher {State.Finishers} of {MaxFinishers} {(previous!.Connected ? "was the last" : "did not connect")}: the combo ends with it");
        }
        else if (choice == null)
        {
            result = ActivationResult.Rejected(ActivationFailure.NoComboRow, "no combo row passed and the table has no fallback row");
        }
        else
        {
            AbilityContext context = baseContext with
            {
                Combo = choice,
                AimYaw = AimFor(self, choice, actors, baseContext.Input.MoveWorld),
                Source = $"{baseContext.Source}: {choice}",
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
            State.Count = count;
            State.Finishers = finishers;
            State.CurrentMotion = choice.Row.Motion;
            State.StepsThisCombo = fromAttack ? State.StepsThisCombo + 1 : 1;
            if (!fromAttack)
            {
                State.HitsThisCombo = 0;
            }

            _trace?.Add(baseContext.WorldTick, _owner, TraceCategory.Request,
                $"combo step {State.StepsThisCombo}: count {count}/{MaxGroundCount} finishers {finishers} -> {choice}");
            if (abilities.ActiveExecution is { } started)
            {
                started.Selection = new AbilitySelectionInfo(
                    "combo", ComboExplainer.Reason(choice, count, MaxGroundCount), State.StepsThisCombo, MaxGroundCount,
                    choice.IsFinisher, choice.IsFinisher ? finishers : 0, MaxFinishers);
            }
        }

        if (result.Allowed || logRejection || freshPress)
        {
            LastReport = new ComboSelectionReport(
                baseContext.WorldTick, count, finishers, MaxGroundCount, situation.CurrentMotion, fromAttack,
                previous?.Connected ?? false, choice, ComboResolver.Explain(_rows, situation),
                result.Allowed ? "started" : result.ToString());
        }

        return result;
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

        ComboSituation situation = BuildSituation(self, actors, !self.IsGrounded, 1, 1, 0);
        row ??= new ComboRowData(-1, 3, -1, 0, 0, 0, abilityId, 0, 0, 0, 0, -2, 2, new StringName());
        var choice = new ComboChoice(row, situation.Primary, ComboChoiceRoute.Isolation);
        AbilityContext context = baseContext with
        {
            Combo = choice,
            AimYaw = AimFor(self, choice, actors, baseContext.Input.MoveWorld),
            Source = $"{baseContext.Source}: isolation test {abilityId}",
        };
        ActivationResult check = logRejection ? ActivationResult.Success() : abilities.CanActivate(abilityId, context.Kind, choice.IsFinisher);
        ActivationResult result = check.Allowed ? abilities.RequestAbility(abilityId, context) : check;
        if (result.Allowed && abilities.ActiveExecution is { } started)
        {
            State.StepsThisCombo++;
            started.Selection = new AbilitySelectionInfo(
                "isolation", ComboExplainer.Reason(choice, 1, 1), State.StepsThisCombo, 0, choice.IsFinisher, 0, 0, Isolated: true);
        }

        return result;
    }

    /// <summary>Phase 7: once no attack is playing, the combo is over (KH2: back in idle ends it).</summary>
    public void EndTick(AbilitySystemComponent abilities)
    {
        if (State.Count == 0 || abilities.ActiveExecution?.Melee != null)
        {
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
            air, count, finishers, MaxGroundCount, currentMotion, primary, all,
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
