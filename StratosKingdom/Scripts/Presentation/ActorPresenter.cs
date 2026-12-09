using Godot;
using StratosKingdom.Characters;

namespace StratosKingdom.Presentation;

/// <summary>
/// Visual-only consumer of an actor's simulation state: ground shadow, idle sword hover and a
/// slight sword lean while moving. Sampled once per simulation tick (phase 7); Godot physics
/// interpolation smooths it between ticks. Nothing here can affect gameplay.
///
/// Milestone 2 replaces the hover with procedural sword motion sampled from the attack
/// timeline (SwordPresenter), using the same tick-sampling approach.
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

    public void OnSimulationTick(CombatActor actor, int worldTick)
    {
        UpdateGroundShadow(actor);
        UpdateWeaponHover(actor, worldTick);
    }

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
        WeaponPivot.Rotation = _weaponRestRotation + new Vector3(lean, 0.0f, 0.0f);
    }
}
