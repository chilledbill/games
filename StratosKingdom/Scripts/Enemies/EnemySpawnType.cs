using Godot;

namespace StratosKingdom.Enemies;

/// <summary>One authored entry in an encounter's enemy roster.</summary>
[GlobalClass]
public partial class EnemySpawnType : Resource
{
    [Export] public string Key { get; set; } = "dummy";
    [Export] public string Label { get; set; } = "Training Dummy";
    [Export] public PackedScene? Scene { get; set; }
}
