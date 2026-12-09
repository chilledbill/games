using System.Collections.Generic;
using Godot;

namespace StratosKingdom.Combat;

/// <summary>
/// The actor's damage-receiving volumes, in a fixed order (KH2 tests a defender's hit shapes
/// in list order; the first overlap registers). Children of type <see cref="HurtVolume"/>.
/// Also reports the hurt span the combo resolver measures a target by.
/// </summary>
[GlobalClass]
public partial class HurtboxComponent : Node3D
{
    private readonly List<HurtVolume> _volumes = new();

    /// <summary>Lab and reset can switch a hurtbox off (e.g. a defeated dummy).</summary>
    [Export]
    public bool Enabled { get; set; } = true;

    public IReadOnlyList<HurtVolume> Volumes => _volumes;

    public override void _Ready()
    {
        _volumes.Clear();
        foreach (Node child in GetChildren())
        {
            if (child is HurtVolume volume)
            {
                _volumes.Add(volume);
            }
        }
    }

    /// <summary>World-space shapes for this tick, in list order.</summary>
    public void CollectShapes(List<HurtShape> into)
    {
        foreach (HurtVolume volume in _volumes)
        {
            into.Add(volume.ToShape());
        }
    }

    /// <summary>Lowest and highest world Y covered by the volumes (feet-relative span for combo geometry).</summary>
    public (float Bottom, float Top) VerticalSpan()
    {
        if (_volumes.Count == 0)
        {
            float y = GlobalPosition.Y;
            return (y, y + 1.0f);
        }

        float bottom = float.MaxValue;
        float top = float.MinValue;
        foreach (HurtVolume volume in _volumes)
        {
            float center = volume.GlobalPosition.Y;
            bottom = Mathf.Min(bottom, center - volume.EffectiveHalfHeight);
            top = Mathf.Max(top, center + volume.EffectiveHalfHeight);
        }

        return (bottom, top);
    }
}
