using Godot;
using StratosKingdom.Combat;
using StratosKingdom.Core;

namespace StratosKingdom.Abilities;

/// <summary>
/// Shared, read-only authored definition of one ability (GAS-Lite §2). Stored as .tres in
/// Data/Abilities. Never holds per-actor runtime state: the ASC copies what it needs into an
/// <see cref="AbilitySnapshot"/> at activation, so editing or reloading this resource only
/// affects future activations.
/// </summary>
[GlobalClass]
public partial class AbilityDefinition : Resource
{
    [Export]
    public StringName Id { get; set; } = new();

    [Export]
    public string DisplayName { get; set; } = string.Empty;

    [Export]
    public AbilityCategory Category { get; set; }

    [Export]
    public AbilityBehaviorKind Behavior { get; set; }

    /// <summary>Timeline length in 60 Hz ticks. Ticks 0..Duration-1 are evaluated, then it completes.</summary>
    [Export]
    public int DurationTicks { get; set; } = 1;

    [Export]
    public Godot.Collections.Array<ActionWindowDefinition> Windows { get; set; } = new();

    [Export]
    public Godot.Collections.Array<ActionEventDefinition> Events { get; set; } = new();

    /// <summary>All must be present on the actor.</summary>
    [Export]
    public Godot.Collections.Array<StringName> RequiredTags { get; set; } = new();

    /// <summary>None may be present on the actor.</summary>
    [Export]
    public Godot.Collections.Array<StringName> BlockedTags { get; set; } = new();

    /// <summary>Granted for the lifetime of the execution, owned by it.</summary>
    [Export]
    public Godot.Collections.Array<StringName> GrantedTags { get; set; } = new();

    /// <summary>Melee data (root motion, hit events) for <see cref="AbilityBehaviorKind.MeleeAttack"/>.</summary>
    [Export]
    public MeleeAttackDefinition? Melee { get; set; }

    /// <summary>Ticks of recovery after a phase ends (launch: time down after touchdown). PROVISIONAL per ability.</summary>
    [Export]
    public int RecoveryTicks { get; set; }

    [Export] public float DistanceMeters { get; set; }
    [Export] public float RiseMeters { get; set; }
    [Export] public float GuardHalfAngleDegrees { get; set; } = 65;

    [Export]
    public EvidenceLabel Evidence { get; set; } = EvidenceLabel.Provisional;

    [Export(PropertyHint.MultilineText)]
    public string EvidenceNotes { get; set; } = string.Empty;
}
