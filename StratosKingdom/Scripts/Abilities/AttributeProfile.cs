using Godot;

namespace StratosKingdom.Abilities;

/// <summary>
/// Authored starting attributes. Lab fixture values only (no progression), PROVISIONAL.
/// </summary>
[GlobalClass]
public partial class AttributeProfile : Resource
{
    [Export]
    public int MaxHp { get; set; } = 100;

    [Export]
    public int MaxMp { get; set; } = 100;

    /// <summary>Damage stat for physical attacks (KH2 Strength). Lab fixture value.</summary>
    [Export]
    public int Strength { get; set; } = 10;

    [Export]
    public int Magic { get; set; } = 10;

    [Export]
    public int Defense { get; set; }
}
