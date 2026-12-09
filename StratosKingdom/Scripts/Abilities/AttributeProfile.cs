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
}
