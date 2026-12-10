using System.Collections.Generic;
using Godot;
using StratosKingdom.Abilities;
using StratosKingdom.Characters;
using StratosKingdom.Core;

namespace StratosKingdom.Combat;

/// <summary>A candidate contact found in phase 5. It applies nothing by itself.</summary>
public sealed record HitContact(
    CombatActor Attacker,
    AbilityExecution Execution,
    HitSnapshot Hit,
    LiveAttackId Attack,
    CombatActor Defender,
    string HurtVolume,
    Vector3 Point,
    Vector3 SurfacePoint,
    Vector3 SurfaceNormal,
    int WorldTick)
{
    public bool GuardVolume { get; init; }
}

public enum HitOutcome
{
    /// <summary>Registered and effective: damage, reaction, contact confirmed.</summary>
    Effective,

    /// <summary>Registered in the ledger but ineffective (group rule): no damage, no reaction.</summary>
    Ineffective,

    /// <summary>World geometry between the attacker and the contact point: nothing registered.</summary>
    BlockedByWorld,

    /// <summary>The defender was already defeated before this tick's resolution.</summary>
    TargetGone,
    Guarded,
    Invulnerable,
}

/// <summary>What one contact did (GAS-Lite §4 HitResult). Kept for the overlay and tests.</summary>
public sealed record HitResult(
    int WorldTick,
    LiveAttackId Attack,
    StringName AbilityId,
    ActorId Defender,
    string HurtVolume,
    HitOutcome Outcome,
    int Damage,
    HitReactionKind Reaction,
    int DefenderHpAfter,
    string Detail)
{
    // Presentation data from the winning overlap. Point used by the LOS query stays separate.
    public Vector3 ContactPosition { get; init; }
    public Vector3 ContactNormal { get; init; }
    public Vector3 ImpactDirection { get; init; }
    public bool IsFinisher { get; init; }

    /// <summary>The attacker was airborne (presentation: stronger aerial finisher cues).</summary>
    public bool IsAerial { get; init; }

    public override string ToString() =>
        $"t={WorldTick} {Attack} {AbilityId} -> {Defender}[{HurtVolume}] {Outcome}{(Outcome == HitOutcome.Effective ? $" {Damage} dmg, {Reaction}, hp {DefenderHpAfter}" : string.Empty)} {Detail}".TrimEnd();
}

/// <summary>
/// Phase 5 (gather contacts) and phase 6 (resolve) of the combat tick (Runtime v0.2 §2/§5).
/// The only code that turns an attack's live hit volume into damage and reaction requests.
///
/// Gather: for each attacker not in hitstop with a melee execution, each live hit volume is
/// placed from the body's actual position after movement, swept from the previous tick, and
/// tested against other teams' hurt volumes in list order (first overlap registers, the
/// defender is done for that hit this tick). Already-marked attacks are skipped.
///
/// Resolve, in stable order (attacker, execution, hit, defender): line of sight, ledger
/// registration (once per live attack unless a re-hit interval allows more), damage, contact
/// confirmation for the combo, strongest reaction per defender, optional hitstop. Reactions and
/// hitstop apply from the next tick; death is committed in phase 7.
/// </summary>
public sealed class CombatResolver
{
    private const int MaxRecentResults = 24;

    private readonly List<HitContact> _contacts = new();
    private readonly Queue<HitResult> _recent = new();
    private readonly List<HurtShape> _shapes = new();
    private readonly List<Vector3> _samples = new();
    private readonly PhysicsRayQueryParameters3D _ray = new() { CollisionMask = CollisionLayers.World };
    private readonly TraceLog _trace;
    private int _nextFreshGroup = 0x100;

    public CombatResolver(TraceLog trace, CombatRules rules)
    {
        _trace = trace;
        Rules = rules;
    }

    public CombatRules Rules { get; set; }

    public IReadOnlyCollection<HitResult> RecentResults => _recent;

    /// <summary>Contacts found by the last gather (for tests and the lab).</summary>
    public IReadOnlyList<HitContact> LastContacts => _contacts;

    public int TotalEffectiveHits { get; private set; }

    public event System.Action<HitResult>? HitResolved;

    /// <summary>Phase 5.</summary>
    public void GatherContacts(int worldTick, IReadOnlyList<CombatActor> actors)
    {
        _contacts.Clear();
        foreach (CombatActor attacker in actors)
        {
            AbilityExecution? execution = attacker.Abilities?.ActiveExecution;
            MeleeAttackState? melee = execution?.Melee;
            if (execution == null || melee == null || attacker.IsFrozenThisTick || attacker.IsDefeated)
            {
                continue;
            }

            GatherForAttacker(worldTick, attacker, execution, melee, actors);
        }

        // Stable order regardless of discovery order.
        _contacts.Sort(static (a, b) =>
        {
            int order = a.Attacker.Id.Value.CompareTo(b.Attacker.Id.Value);
            if (order == 0)
            {
                order = a.Attack.Execution.Value.CompareTo(b.Attack.Execution.Value);
            }

            if (order == 0)
            {
                order = a.Attack.HitIndex.CompareTo(b.Attack.HitIndex);
            }

            return order != 0 ? order : a.Defender.Id.Value.CompareTo(b.Defender.Id.Value);
        });
    }

    /// <summary>Phase 6.</summary>
    public void Resolve(int worldTick)
    {
        if (_contacts.Count == 0)
        {
            return;
        }

        // Eligibility uses the state from before this tick's resolution (trades stay valid).
        var defeatedBefore = new HashSet<ActorId>();
        foreach (HitContact contact in _contacts)
        {
            if (contact.Defender.IsDefeated)
            {
                defeatedBefore.Add(contact.Defender.Id);
            }
        }

        foreach (HitContact contact in _contacts)
        {
            Record(ResolveOne(worldTick, contact, defeatedBefore));
        }
    }

    /// <summary>An execution ended: clear its marks in every ledger (reference: "when an attack ends, its bit is cleared").</summary>
    public void OnExecutionEnded(ActorId attacker, ExecutionId execution, IReadOnlyList<CombatActor> actors)
    {
        foreach (CombatActor actor in actors)
        {
            actor.Ledger.ForgetExecution(attacker, execution);
        }
    }

    /// <summary>Drop live node references. Recent results retain historical IDs for diagnostics.</summary>
    internal void ForgetActor(CombatActor actor) =>
        _contacts.RemoveAll(contact => contact.Attacker == actor || contact.Defender == actor);

    /// <summary>Phase 7: ledger timers (world time).</summary>
    public void TickLedgers(IReadOnlyList<CombatActor> actors)
    {
        foreach (CombatActor actor in actors)
        {
            actor.Ledger.Tick();
        }
    }

    public void ResetRuntimeState()
    {
        _contacts.Clear();
        _recent.Clear();
        TotalEffectiveHits = 0;
        _nextFreshGroup = 0x100;
    }

    /// <summary>World-space centre of a hit volume for the attacker's current body transform.</summary>
    public static Vector3 WorldCenter(CombatActor attacker, HitSnapshot hit, int localTick)
    {
        Vector3 local = hit.LocalCenter(localTick);
        var basis = new Basis(Vector3.Up, attacker.FacingYaw);
        return attacker.GlobalPosition + basis * local;
    }

    private void GatherForAttacker(int worldTick, CombatActor attacker, AbilityExecution execution, MeleeAttackState melee, IReadOnlyList<CombatActor> actors)
    {
        int localTick = execution.LocalTick;
        for (int index = 0; index < melee.Attack.Hits.Count; index++)
        {
            HitSnapshot hit = melee.Attack.Hits[index];
            if (!hit.IsLive(localTick))
            {
                melee.PreviousCenters[index] = null;
                continue;
            }

            Vector3 center = WorldCenter(attacker, hit, localTick);
            _samples.Clear();
            HitShapeMath.SweepSamples(melee.PreviousCenters[index], center, hit.Radius, _samples);
            melee.PreviousCenters[index] = center;
            melee.LastSamples[index].Clear();
            melee.LastSamples[index].AddRange(_samples);
            melee.LastSampleWorldTick = worldTick;

            var attack = new LiveAttackId(attacker.Id, execution.Id, index);
            foreach (CombatActor defender in actors)
            {
                if (!CanBeHitBy(attacker, defender) || defender.Ledger.IsMarked(attack))
                {
                    continue;
                }

                if (FirstOverlap(attacker, hit, defender, out HurtShape shape, out Vector3 point, out bool guardVolume))
                {
                    Vector3 surface = HitShapeMath.ContactOnHurtShape(point, shape, attacker.ChestPosition, out Vector3 normal);
                    _contacts.Add(new HitContact(attacker, execution, hit, attack, defender, shape.Name, point, surface, normal, worldTick) { GuardVolume = guardVolume });
                }
            }
        }
    }

    private static bool CanBeHitBy(CombatActor attacker, CombatActor defender) =>
        defender != attacker
        && defender.Team != attacker.Team
        && !defender.IsDefeated
        && defender.Hurtbox is { Enabled: true };

    /// <summary>Samples in order (new centre first), hurt volumes in list order: the first overlap registers.</summary>
    private bool FirstOverlap(CombatActor attacker, HitSnapshot hit, CombatActor defender, out HurtShape overlap, out Vector3 point, out bool guardVolume)
    {
        guardVolume = false;
        HurtShape? shield = null;
        _shapes.Clear();
        defender.Hurtbox!.CollectShapes(_shapes);
        var active = defender.Abilities?.ActiveExecution;
        if (!hit.PiercesGuard && active != null && active.Ability.IsWindowOpen(ActionWindowKind.Guard, active.LocalTick))
        {
            Vector2 facing = AngleMath.DirectionFromYaw(defender.FacingYaw);
            Vector2 incoming = AngleMath.ToPlanar(attacker.GlobalPosition - defender.GlobalPosition).Normalized();
            if (facing.Dot(incoming) >= Mathf.Cos(Mathf.DegToRad(active.Ability.GuardHalfAngleDegrees)))
            {
                // PROVISIONAL shield at chest height, in front of the ordinary body hurt volumes.
                var center = defender.ChestPosition + AngleMath.FromPlanar(facing * 0.35f);
                shield = new HurtShape("Guard", HurtShapeKind.Sphere, center, 0.8f, 0);
                _shapes.Insert(0, shield.Value);
            }
        }
        foreach (Vector3 sample in _samples)
        {
            foreach (HurtShape shape in _shapes)
            {
                if (HitShapeMath.Overlaps(sample, hit.Radius, shape))
                {
                    guardVolume = shield == shape;
                    overlap = shape;
                    point = sample;
                    return true;
                }
            }
        }

        overlap = default;
        point = Vector3.Zero;
        return false;
    }

    private HitResult ResolveOne(int worldTick, HitContact contact, HashSet<ActorId> defeatedBefore)
    {
        CombatActor attacker = contact.Attacker;
        CombatActor defender = contact.Defender;
        HitSnapshot hit = contact.Hit;
        MeleeAttackState melee = contact.Execution.Melee!;
        StringName abilityId = contact.Execution.Ability.Id;

        if (defeatedBefore.Contains(defender.Id))
        {
            return Result(worldTick, contact, abilityId, HitOutcome.TargetGone, 0, HitReactionKind.None, "target already defeated");
        }

        if (hit.RequiresLineOfSight && IsBlockedByWorld(attacker, contact.Point))
        {
            return Result(worldTick, contact, abilityId, HitOutcome.BlockedByWorld, 0, HitReactionKind.None, "world geometry between attacker and contact");
        }

        int group = hit.AttackGroup != 0 ? hit.AttackGroup : AssignFreshGroup(melee, hit.Index);
        LedgerOutcome ledger = defender.Ledger.Register(contact.Attack, group, hit.RehitIntervalTicks);
        melee.Contacts++;
        if (ledger != LedgerOutcome.Effective)
        {
            return Result(worldTick, contact, abilityId, HitOutcome.Ineffective, 0, HitReactionKind.None, $"ledger: {ledger}");
        }

        AbilityExecution? defense = defender.Abilities?.ActiveExecution;
        if (defense != null)
        {
            if (defense.Ability.IsWindowOpen(ActionWindowKind.Invulnerable, defense.LocalTick))
                return Result(worldTick, contact, abilityId, HitOutcome.Invulnerable, 0, HitReactionKind.None, "evasion window");

            if (contact.GuardVolume)
            {
                defense.GuardIntercepted = true;
                return Result(worldTick, contact, abilityId, HitOutcome.Guarded, 0, HitReactionKind.None, "frontal guard")
                    with { ContactPosition = contact.SurfacePoint, ContactNormal = contact.SurfaceNormal, ImpactDirection = contact.SurfaceNormal };
            }
        }

        AttributeSet attackerStats = attacker.Abilities!.Attributes;
        AttributeSet defenderStats = defender.Abilities!.Attributes;
        int damage = DamageCalculator.Compute(
            new DamageCalculator.Attacker(attackerStats.Strength, attackerStats.Magic),
            new DamageCalculator.Defender(defenderStats.Defense),
            hit.Power,
            hit.Stat);
        int hpAfter = defenderStats.Hp - damage;
        if (Rules.TargetsCannotDie && defender.Team != ActorTeam.Player)
        {
            hpAfter = Mathf.Max(1, hpAfter);
        }

        defenderStats.SetHp(hpAfter);
        melee.Connected = true;
        melee.EffectiveHits++;
        TotalEffectiveHits++;
        attacker.Combo?.OnEffectiveHit();

        Vector2 push = AngleMath.DirectionFromYaw(attacker.FacingYaw);
        if (hit.Reaction != HitReactionKind.None)
        {
            AerialTuning aerial = Rules.Aerial;
            defender.QueueReaction(new HitReactionRequest(
                hit.Reaction, attacker.Id, push, hit.KnockbackUnits, hit.LaunchUpSpeed * aerial.LaunchUpScale, hit.LaunchHorizontalSpeed, worldTick)
            {
                AirHopMeters = aerial.AirFlinchHop,
                HitBackToJump = aerial.HitBackToJump,
            });
        }

        int hitstop = Rules.GetHitstopTicks(hit.HitstopTicks, melee.IsFinisher);
        if (hitstop > 0)
        {
            attacker.RequestHitstop(hitstop);
            defender.RequestHitstop(hitstop);
        }

        defender.LastHitTaken = $"t={worldTick} {damage} dmg from {attacker.DisplayName} {abilityId}, {hit.Reaction}";
        return Result(worldTick, contact, abilityId, HitOutcome.Effective, damage, hit.Reaction, $"group {group:x}") with
        {
            ContactPosition = contact.SurfacePoint,
            ContactNormal = contact.SurfaceNormal,
            ImpactDirection = new Vector3(push.X, 0.0f, push.Y),
            IsFinisher = melee.IsFinisher,
            IsAerial = !attacker.IsGrounded,
        };
    }

    private HitResult Result(int worldTick, HitContact contact, StringName abilityId, HitOutcome outcome, int damage, HitReactionKind reaction, string detail)
    {
        int hp = contact.Defender.Abilities?.Attributes.Hp ?? 0;
        return new HitResult(worldTick, contact.Attack, abilityId, contact.Defender.Id, contact.HurtVolume, outcome, damage, reaction, hp, detail);
    }

    private int AssignFreshGroup(MeleeAttackState melee, int hitIndex)
    {
        if (melee.Groups[hitIndex] == 0)
        {
            melee.Groups[hitIndex] = _nextFreshGroup++;
        }

        return melee.Groups[hitIndex];
    }

    private bool IsBlockedByWorld(CombatActor attacker, Vector3 point)
    {
        _ray.From = attacker.ChestPosition;
        _ray.To = point;
        return attacker.GetWorld3D().DirectSpaceState.IntersectRay(_ray).Count > 0;
    }

    private void Record(HitResult result)
    {
        _recent.Enqueue(result);
        while (_recent.Count > MaxRecentResults)
        {
            _recent.Dequeue();
        }

        TraceCategory category = result.Outcome == HitOutcome.Effective ? TraceCategory.Combat : TraceCategory.Rejection;
        _trace.Add(result.WorldTick, result.Attack.Attacker, category, $"hit {result}");
        HitResolved?.Invoke(result);
    }
}
