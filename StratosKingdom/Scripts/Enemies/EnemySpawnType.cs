using Godot;
using StratosKingdom.Characters;

namespace StratosKingdom.Enemies;

/// <summary>One authored entry in an encounter's enemy roster.</summary>
[GlobalClass]
public partial class EnemySpawnType : Resource
{
    [Export] public string Key { get; set; } = "dummy";
    [Export] public string Label { get; set; } = "Training Dummy";
    [Export] public PackedScene? Scene { get; set; }
    [Export] public EnemyBehaviorProfile? BehaviorProfile { get; set; }

    public CombatActor? InstantiateActor()
    {
        Node? instance = Scene?.Instantiate();
        if (instance is not CombatActor actor)
        {
            instance?.Free();
            return null;
        }

        if (BehaviorProfile != null && actor.Brain != null)
        {
            actor.Brain.Profile = BehaviorProfile;
            actor.DisplayName = Label;
        }

        return actor;
    }
}
