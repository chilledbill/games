using Godot;

namespace StratosKingdom.Abilities;

/// <summary>
/// Exact-match gameplay tags (Master v2.1 §4.2). Dotted names only organize categories; there
/// is no automatic parent matching. Define only tags that a rule actually reads.
/// </summary>
public static class GameplayTags
{
    // Physical truth, owned by the MovementController grant and synchronized by the ASC at the
    // start of arbitration each tick.
    public static readonly StringName Grounded = "State.Grounded";
    public static readonly StringName Airborne = "State.Airborne";

    public static readonly StringName Dead = "State.Dead";

    // Granted by future executions. Listed now so names stay stable across milestones.
    public static readonly StringName Attacking = "State.Attacking";
    public static readonly StringName Guarding = "State.Guarding";
    public static readonly StringName Dodging = "State.Dodging";
    public static readonly StringName Staggered = "State.Staggered";
    public static readonly StringName Invulnerable = "State.Invulnerable";
    public static readonly StringName MpCharging = "State.MpCharging";
}
