using Godot;
using StratosKingdom.Core;

namespace StratosKingdom.Combat;

/// <summary>How the defender responds to an effective hit (reference reaction groups, simplified for Milestone 2).</summary>
public enum HitReactionKind
{
    /// <summary>Damage only, no reaction.</summary>
    None = 0,

    /// <summary>Hit-back push only (KH2 reaction group 1).</summary>
    PushOnly = 1,

    /// <summary>Flinch plus hit-back (KH2 reaction group 3).</summary>
    Flinch = 2,

    /// <summary>Launch / blow (KH2 reaction group 4).</summary>
    Launch = 3,
}

/// <summary>Which damage stat the attack reads (reference ATKP byte 5).</summary>
public enum DamageStat
{
    Strength = 0,
    Magic = 1,
    None = 2,
}

/// <summary>
/// One hit event of an attack (Master v2.1 §7 <c>HitDefinition</c>): when its logical volume is
/// live, where it travels, and what an effective hit does. The volume is a sphere whose centre
/// moves along <see cref="PathPoints"/> (actor-local, meters, −Z forward) across the live window;
/// between ticks it is swept with the KH2 1.5 × radius rule, so fast swings cannot skip a target.
/// The rendered sword is separate presentation.
/// </summary>
[GlobalClass]
public partial class HitDefinition : Resource
{
    /// <summary>Readable id, unique within the attack (e.g. "blade").</summary>
    [Export]
    public StringName HitId { get; set; } = "blade";

    /// <summary>Live window, half-open [StartTick, EndTickExclusive) in action-local ticks.</summary>
    [Export]
    public int StartTick { get; set; }

    [Export]
    public int EndTickExclusive { get; set; } = 1;

    /// <summary>Sphere radius in meters.</summary>
    [Export(PropertyHint.Range, "0.02,2,0.01")]
    public float Radius { get; set; } = 0.35f;

    /// <summary>Centre path in actor-local meters (−Z forward, +Y up), sampled evenly over the live window.</summary>
    [Export]
    public Vector3[] PathPoints { get; set; } = { new(0, 1, -1) };

    /// <summary>Power in percent (reference ATKP power).</summary>
    [Export]
    public int Power { get; set; } = 100;

    [Export]
    public DamageStat Stat { get; set; } = DamageStat.Strength;

    [Export]
    public HitReactionKind Reaction { get; set; } = HitReactionKind.Flinch;

    /// <summary>Hit-back distance in KH2 units (reference ATKP knockback 1 for pushes).</summary>
    [Export]
    public float KnockbackUnits { get; set; } = 125.0f;

    /// <summary>Launch starting speeds in KH2 units per frame (reference ATKP knockback 1 up / 2 horizontal).</summary>
    [Export]
    public float LaunchUpSpeed { get; set; }

    [Export]
    public float LaunchHorizontalSpeed { get; set; }

    /// <summary>0 = once per live attack per target; n = may hit the same target again after n ticks.</summary>
    [Export]
    public int RehitIntervalTicks { get; set; }

    /// <summary>Attack group (reference ATKP combo_group). 0 = a fresh group per live attack.</summary>
    [Export]
    public int AttackGroup { get; set; }

    /// <summary>Hitstop requested for attacker and defender when enabled in CombatRules (PROVISIONAL).</summary>
    [Export]
    public int HitstopTicks { get; set; } = 3;

    /// <summary>A contact needs a clear line from the attacker's chest to the contact point (no hits through walls).</summary>
    [Export]
    public bool RequiresLineOfSight { get; set; } = true;

    [Export] public bool PiercesGuard { get; set; }

    [Export]
    public EvidenceLabel Evidence { get; set; } = EvidenceLabel.Provisional;

    [Export(PropertyHint.MultilineText)]
    public string EvidenceNotes { get; set; } = string.Empty;
}
