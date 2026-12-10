using System.Collections.Generic;
using Godot;
using StratosKingdom.Abilities;
using StratosKingdom.Characters;
using StratosKingdom.Combat;
using StratosKingdom.Core;

namespace StratosKingdom.Enemies;

public enum EnemyState
{
    Idle, Approaching, HoldingRange, Circling, Repositioning, Facing, Windup, Strike,
    Recovery, Cooldown, Interrupted, Defeated,
}

/// <summary>AI intent at phase 1 and voluntary requests at phase 2. The ASC owns every attack phase.</summary>
public partial class EnemyBrain : Node
{
    public static readonly StringName Swing = "enemy_sparring_swing";
    private const int LiveTicks = 6;
    private const float TurnPerTick = Mathf.Pi / 12.0f;
    private const float FaceTolerance = 0.20f;
    private CombatActor? _actor;
    private EnemyBehaviorTuning? _tuning;
    private bool _wantsAttack;
    private bool _swingWasActive;
    private int? _ticksSinceSwing;
    private float _aim;

    [Export] public EnemyBehaviorProfile? Profile { get; set; }

    public EnemyState State
    {
        get
        {
            if (_actor?.IsDefeated == true)
            {
                return EnemyState.Defeated;
            }

            var execution = _actor?.Abilities?.ActiveExecution;
            if (execution?.Ability.Id == Swing && execution.Melee is { Attack.Hits.Count: > 0 } melee)
            {
                HitSnapshot hit = melee.Attack.Hits[0];
                return execution.LocalTick < hit.StartTick ? EnemyState.Windup
                    : execution.LocalTick < hit.EndTickExclusive ? EnemyState.Strike : EnemyState.Recovery;
            }

            return execution?.Ability.Category == AbilityCategory.HitReaction ? EnemyState.Interrupted : _decision;
        }
    }

    private EnemyState _decision;

    internal void Initialize(CombatActor actor)
    {
        _actor = actor;
        if (Profile != null)
        {
            ApplyTuning(Profile.Defaults);
        }
    }

    public void ApplyTuning(EnemyBehaviorTuning settings)
    {
        var next = settings.Normalize();
        EnemyBehaviorTuning? previous = _tuning;
        _tuning = next;
        if (Profile?.Behavior == EnemyBehavior.Attacker
            && _actor?.Abilities is { } abilities
            && (previous == null || previous.AttackRange != next.AttackRange || previous.WindupTicks != next.WindupTicks
                || previous.RecoveryTicks != next.RecoveryTicks || previous.Damage != next.Damage))
        {
            abilities.Grant(CreateSwing(next));
        }
    }

    internal void Reset()
    {
        _wantsAttack = false;
        _swingWasActive = false;
        _ticksSinceSwing = null;
        _decision = EnemyState.Idle;
    }

    internal void Gather(IReadOnlyList<CombatActor> actors)
    {
        _wantsAttack = false;
        if (_actor is not { IsDefeated: false, IsFrozenThisTick: false } actor || _tuning is not { } settings || Profile == null)
        {
            return;
        }

        var active = actor.Abilities?.ActiveExecution;
        if (active?.Ability.Id == Swing)
        {
            _swingWasActive = true;
            return;
        }

        if (_swingWasActive)
        {
            _swingWasActive = false;
            _ticksSinceSwing = 0;
        }
        else if (_ticksSinceSwing is int elapsed && elapsed < EnemyBehaviorTuning.MaxCooldownTicks)
        {
            _ticksSinceSwing = elapsed + 1;
        }

        _decision = EnemyState.Idle;
        if (active != null || !actor.IsGrounded || actor.PendingReaction != null)
        {
            return;
        }

        if (!settings.Aggressive || FindPlayer(actors, actor.GlobalPosition) is not { } target)
        {
            SubmitLocomotion(actor, Vector2.Zero, null);
            return;
        }

        Vector2 toward = AngleMath.ToPlanar(target.GlobalPosition - actor.GlobalPosition);
        float distance = toward.Length();
        if (distance < 0.001f)
        {
            return;
        }

        Vector2 direction = toward / distance;
        _aim = AngleMath.YawFromDirection(direction);
        float facing = AngleMath.TurnToward(actor.FacingYaw, _aim, TurnPerTick);
        float step = settings.Speed * Kh2Units.SecondsPerTick;
        Vector2 movement = Profile.Behavior == EnemyBehavior.Circling
            ? Circle(direction, distance, settings.PreferredDistance, step, (actor.Id.Value & 1) != 0)
            : Approach(direction, distance, step, actor, target, settings, Profile.Behavior);
        SubmitLocomotion(actor, movement, facing);
    }

    private static void SubmitLocomotion(CombatActor actor, Vector2 movement, float? facing) =>
        // Free AI movement has lower priority than any action-owned request.
        actor.Movement?.SubmitMotion(MotionRequest.DrivenPlanar(ExecutionId.None, movement, facing) with { Priority = 1 });

    private Vector2 Circle(Vector2 toward, float distance, float preferred, float step, bool clockwise)
    {
        float error = distance - preferred;
        float correction = Mathf.Clamp(error * 0.08f, -step, step);
        var tangent = new Vector2(-toward.Y, toward.X);
        _decision = Mathf.Abs(error) > 0.28f ? EnemyState.Repositioning : EnemyState.Circling;
        Vector2 movement = toward * correction;
        if (Mathf.Abs(error) <= 0.6f)
        {
            movement += tangent * (clockwise ? step : -step);
        }

        return movement.LimitLength(step);
    }

    private Vector2 Approach(Vector2 toward, float distance, float step, CombatActor actor, CombatActor target,
        EnemyBehaviorTuning settings, EnemyBehavior behavior)
    {
        float stopDistance = behavior == EnemyBehavior.Attacker ? settings.AttackRange : settings.PreferredDistance;
        if (distance > stopDistance + 0.015f)
        {
            _decision = EnemyState.Approaching;
            return toward * Mathf.Min(step, distance - stopDistance);
        }

        _decision = EnemyState.HoldingRange;
        if (behavior == EnemyBehavior.Attacker && Mathf.Abs(actor.GlobalPosition.Y - target.GlobalPosition.Y) < 0.85f)
        {
            if (_ticksSinceSwing is int elapsed && elapsed < settings.CooldownTicks)
            {
                _decision = EnemyState.Cooldown;
            }
            else if (Mathf.Abs(AngleMath.Wrap(_aim - actor.FacingYaw)) > FaceTolerance)
            {
                _decision = EnemyState.Facing;
            }
            else
            {
                _wantsAttack = true;
            }
        }

        return Vector2.Zero;
    }

    internal void RequestAction(CombatActor actor, int tick)
    {
        if (_wantsAttack && actor.Abilities is { ActiveExecution: null } abilities)
        {
            var context = new AbilityContext(tick, AbilityRequestKind.Voluntary, actor.CurrentInput, "enemy AI") { AimYaw = _aim };
            if (abilities.RequestAbility(Swing, context).Allowed)
            {
                _swingWasActive = true;
            }
        }
    }

    private static CombatActor? FindPlayer(IReadOnlyList<CombatActor> actors, Vector3 origin)
    {
        CombatActor? closest = null;
        float best = float.PositiveInfinity;
        foreach (CombatActor actor in actors)
        {
            float distance = actor.GlobalPosition.DistanceSquaredTo(origin);
            if (actor.Team == ActorTeam.Player && !actor.IsDefeated && distance < best)
            {
                closest = actor;
                best = distance;
            }
        }

        return closest;
    }

    internal bool LaunchingFixture { get; set; }

    private AbilityDefinition CreateSwing(EnemyBehaviorTuning settings)
    {
        float reach = Mathf.Max(0.30f, settings.AttackRange - 0.28f);
        int end = settings.WindupTicks + LiveTicks;
        var hit = new HitDefinition
        {
            StartTick = settings.WindupTicks, EndTickExclusive = end, Radius = 0.46f,
            PathPoints = new[] { new Vector3(-0.45f, 1.12f, -reach), new Vector3(0.0f, 1.05f, -reach),
                new Vector3(0.45f, 1.0f, -reach) },
            Power = settings.Damage * 10, KnockbackUnits = 35.0f, Reaction = LaunchingFixture ? HitReactionKind.Launch : HitReactionKind.Flinch,
            LaunchUpSpeed = LaunchingFixture ? 30 : 0, LaunchHorizontalSpeed = LaunchingFixture ? 4 : 0,
        };
        return new AbilityDefinition
        {
            Id = Swing, DisplayName = "Sparring swing", Category = AbilityCategory.Attack,
            Behavior = AbilityBehaviorKind.MeleeAttack, DurationTicks = end + settings.RecoveryTicks,
            RequiredTags = new Godot.Collections.Array<StringName> { GameplayTags.Grounded },
            BlockedTags = new Godot.Collections.Array<StringName> { GameplayTags.Dead, GameplayTags.Staggered },
            GrantedTags = new Godot.Collections.Array<StringName> { GameplayTags.Attacking },
            Melee = new MeleeAttackDefinition { SwordMotion = SwordMotionKind.Horizontal, Hits = new Godot.Collections.Array<HitDefinition> { hit } },
            EvidenceNotes = "PROVISIONAL sparring swing, with a locked facing and no lunge.",
        };
    }
}
