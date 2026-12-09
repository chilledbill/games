namespace StratosKingdom.Core;

/// <summary>
/// Collision layer bit masks. Names match project.godot [layer_names] (Runtime v0.2 §4).
/// Bodies, damage volumes, targeting and camera obstruction are kept on separate layers.
/// </summary>
public static class CollisionLayers
{
    /// <summary>Layer 1: static arena geometry. Movement, floors, walls.</summary>
    public const uint World = 1u << 0;

    /// <summary>Layer 2: player character bodies.</summary>
    public const uint Players = 1u << 1;

    /// <summary>Layer 3: enemy character bodies.</summary>
    public const uint Enemies = 1u << 2;

    /// <summary>Layer 4: damage-receiving volumes. Queries only, no pushing (Milestone 2).</summary>
    public const uint Hurtboxes = 1u << 3;

    /// <summary>Layer 5: attack volumes. Queries only (Milestone 2).</summary>
    public const uint Hitboxes = 1u << 4;

    /// <summary>Layer 6: guard volumes (later milestone).</summary>
    public const uint Guard = 1u << 5;

    /// <summary>Layer 7: lock-on and awareness volumes; separate from physical collision.</summary>
    public const uint Targeting = 1u << 6;

    /// <summary>Layer 8: geometry that pulls the camera in. Arena walls are on World and here.</summary>
    public const uint CameraObstruction = 1u << 7;

    /// <summary>What blocks line of sight for target acquisition.</summary>
    public const uint LineOfSightBlockers = World;
}
