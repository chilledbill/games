using Godot;
using StratosKingdom.Core;

namespace StratosKingdom.Targeting;

public enum TargetIndicatorState
{
    None,

    /// <summary>Automatic soft target (KH2's small blue reticle).</summary>
    Soft,

    /// <summary>Manual lock-on (KH2's large orange reticle).</summary>
    Hard,
}

/// <summary>
/// Makes an actor targetable and holds its explicit anchor points (Master v2.1 §5.1): feet are
/// the actor origin, <see cref="TargetPoint"/> is what selection and attacks aim at,
/// <see cref="CameraPoint"/> is what the lock-on camera frames. Also owns the target indicator
/// visuals, which are presentation only.
/// </summary>
public partial class TargetableComponent : Node3D
{
    private bool _defeated;

    [Export]
    public Marker3D? TargetPointMarker { get; set; }

    [Export]
    public Marker3D? CameraPointMarker { get; set; }

    /// <summary>Planar radius used for gaps and range checks (PROVISIONAL per fixture).</summary>
    [Export(PropertyHint.Range, "0.05,3,0.01")]
    public float Radius { get; set; } = 0.4f;

    [Export]
    public bool StartsTargetable { get; set; } = true;

    [Export]
    public Node3D? SoftIndicator { get; set; }

    [Export]
    public Node3D? HardIndicator { get; set; }

    public ActorId OwnerActorId { get; set; }

    public bool IsTargetable => StartsTargetable && !_defeated;

    public bool IsDefeated => _defeated;

    public Vector3 TargetPoint => TargetPointMarker?.GlobalPosition ?? GlobalPosition + Vector3.Up;

    public Vector3 CameraPoint => CameraPointMarker?.GlobalPosition ?? TargetPoint;

    public override void _Ready()
    {
        SetIndicator(TargetIndicatorState.None);
    }

    /// <summary>Combat Lab stand-in for death: no longer targetable until reset.</summary>
    public void SetDefeated(bool defeated)
    {
        _defeated = defeated;
        if (defeated)
        {
            SetIndicator(TargetIndicatorState.None);
        }
    }

    public void SetIndicator(TargetIndicatorState state)
    {
        if (SoftIndicator != null)
        {
            SoftIndicator.Visible = state == TargetIndicatorState.Soft;
        }

        if (HardIndicator != null)
        {
            HardIndicator.Visible = state == TargetIndicatorState.Hard;
        }
    }
}
