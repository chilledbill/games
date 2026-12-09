using Godot;

namespace StratosKingdom.Combat;

public enum HurtShapeKind
{
    /// <summary>Vertical cylinder: radius across, <see cref="HurtVolume.HalfHeight"/> above and below its centre (KH2 "column").</summary>
    Column = 0,

    Sphere = 1,
}

/// <summary>
/// One explicit damage-receiving volume (Master v2.1 §10). Placed as a child of a
/// <see cref="HurtboxComponent"/>; its global position is the volume centre. Pure data for
/// <see cref="HitShapeMath"/>: it never pushes bodies and is not a physics object.
/// </summary>
[GlobalClass]
public partial class HurtVolume : Node3D
{
    [Export]
    public HurtShapeKind Shape { get; set; } = HurtShapeKind.Column;

    [Export(PropertyHint.Range, "0.02,3,0.01")]
    public float Radius { get; set; } = 0.4f;

    /// <summary>Column half height in meters (ignored for spheres).</summary>
    [Export(PropertyHint.Range, "0.02,3,0.01")]
    public float HalfHeight { get; set; } = 0.6f;

    public float EffectiveHalfHeight => Shape == HurtShapeKind.Sphere ? Radius : HalfHeight;

    public HurtShape ToShape() => new(Name, Shape, GlobalPosition, Radius, EffectiveHalfHeight);
}

/// <summary>A hurt volume in world space for one tick (value type, safe to keep after the node is gone).</summary>
public readonly record struct HurtShape(string Name, HurtShapeKind Kind, Vector3 Center, float Radius, float HalfHeight);
