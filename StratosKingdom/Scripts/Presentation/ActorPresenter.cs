using Godot;
using StratosKingdom.Abilities;
using StratosKingdom.Characters;
using StratosKingdom.Combat;

namespace StratosKingdom.Presentation;

/// <summary>
/// Visual-only consumer of an actor's simulation state: ground shadow, idle sword hover, a
/// slight sword lean while moving, and procedural sword motion during attacks. Sampled once per
/// simulation tick (phase 7); Godot physics interpolation smooths it between ticks. Nothing here
/// can affect gameplay.
///
/// Attack sword motion (Master v2.1 §7, presentation track): the blade points from a fixed hand
/// point toward the attack's logical hit path, winding up toward the path's start before the
/// live window and easing back to rest after it. It reads the same timeline the resolver uses,
/// so what you see lines up with the hits, but the visual never decides a hit.
/// </summary>
public partial class ActorPresenter : Node
{
    private Vector3 _weaponRestPosition;
    private Vector3 _weaponRestRotation;
    private CombatActor? _actor;

    [Export]
    public Node3D? VisualRoot { get; set; }

    [Export]
    public Node3D? WeaponPivot { get; set; }

    [Export]
    public MeshInstance3D? GroundShadow { get; set; }

    /// <summary>Sword hover amplitude, meters (cosmetic).</summary>
    [Export]
    public float WeaponHoverAmplitude { get; set; } = 0.04f;

    /// <summary>Sword hover period, ticks (cosmetic).</summary>
    [Export]
    public float WeaponHoverPeriodTicks { get; set; } = 96.0f;

    /// <summary>Lean of the sword per m/s of horizontal speed, degrees (cosmetic).</summary>
    [Export]
    public float WeaponLeanDegreesPerMeterPerSecond { get; set; } = 4.0f;

    public void Initialize(CombatActor actor)
    {
        _actor = actor;
        if (WeaponPivot != null)
        {
            _weaponRestPosition = WeaponPivot.Position;
            _weaponRestRotation = WeaponPivot.Rotation;
        }
    }

    /// <summary>Where the sword is held during attacks (actor-local, meters; cosmetic).</summary>
    [Export]
    public Vector3 AttackHandPoint { get; set; } = new(0.25f, 1.15f, -0.2f);

    public void OnSimulationTick(CombatActor actor, int worldTick)
    {
        UpdateGroundShadow(actor);
        AbilityExecution? execution = actor.Abilities?.ActiveExecution;
        if (execution?.Melee is { Attack.Hits.Count: > 0 } melee)
        {
            UpdateWeaponAttack(execution, melee);
            return;
        }

        UpdateWeaponHover(actor, worldTick);
    }

    private void UpdateWeaponAttack(AbilityExecution execution, MeleeAttackState melee)
    {
        if (WeaponPivot == null)
        {
            return;
        }

        HitSnapshot first = melee.Attack.Hits[0];
        HitSnapshot last = melee.Attack.Hits[^1];
        int tick = execution.LocalTick;
        Vector3 restTip = _weaponRestPosition + new Basis(Vector3.Forward, -0.26f) * Vector3.Up;
        Vector3 tip;
        if (tick < first.StartTick)
        {
            float t = first.StartTick <= 0 ? 1.0f : tick / (float)first.StartTick;
            tip = restTip.Lerp(first.LocalCenter(first.StartTick), Ease(t));
        }
        else if (tick < last.EndTickExclusive)
        {
            HitSnapshot live = first;
            foreach (HitSnapshot hit in melee.Attack.Hits)
            {
                if (tick >= hit.StartTick)
                {
                    live = hit;
                }
            }

            tip = live.LocalCenter(tick);
        }
        else
        {
            int recovery = Mathf.Max(1, execution.Ability.DurationTicks - last.EndTickExclusive);
            float t = (tick - last.EndTickExclusive) / (float)recovery;
            tip = last.LocalCenter(last.EndTickExclusive - 1).Lerp(restTip, Ease(Mathf.Clamp(t, 0.0f, 1.0f)));
        }

        Vector3 direction = (tip - AttackHandPoint).Normalized();
        if (direction.LengthSquared() < 1e-6f)
        {
            direction = Vector3.Up;
        }

        Vector3 reference = Mathf.Abs(direction.Dot(Vector3.Forward)) > 0.95f ? Vector3.Right : Vector3.Forward;
        Vector3 x = direction.Cross(reference).Normalized();
        Vector3 z = x.Cross(direction);
        WeaponPivot.Basis = new Basis(x, direction, z);
        WeaponPivot.Position = AttackHandPoint;
    }

    private static float Ease(float t) => t * t * (3.0f - 2.0f * t);

    private void UpdateGroundShadow(CombatActor actor)
    {
        if (GroundShadow == null)
        {
            return;
        }

        // The shadow stays on the floor below the feet: this is how jump height reads on screen.
        float height = actor.Movement?.LastHeightAboveGround ?? 0.0f;
        GroundShadow.Position = new Vector3(0.0f, -height + 0.02f, 0.0f);
        float scale = Mathf.Lerp(1.0f, 0.55f, Mathf.Clamp(height / 3.0f, 0.0f, 1.0f));
        GroundShadow.Scale = new Vector3(scale, 1.0f, scale);
        GroundShadow.Visible = height < 20.0f;
    }

    private void UpdateWeaponHover(CombatActor actor, int worldTick)
    {
        if (WeaponPivot == null)
        {
            return;
        }

        float phase = Mathf.Tau * worldTick / Mathf.Max(1.0f, WeaponHoverPeriodTicks);
        WeaponPivot.Position = _weaponRestPosition + new Vector3(0.0f, Mathf.Sin(phase) * WeaponHoverAmplitude, 0.0f);

        float speed = actor.Movement != null
            ? actor.Movement.Model.HorizontalVelocity.Length() * Core.Kh2Units.TicksPerSecond
            : 0.0f;
        float lean = Mathf.DegToRad(WeaponLeanDegreesPerMeterPerSecond * speed);
        WeaponPivot.Basis = Basis.FromEuler(_weaponRestRotation + new Vector3(lean, 0.0f, 0.0f));
    }
}
