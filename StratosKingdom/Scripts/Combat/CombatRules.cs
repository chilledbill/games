using Godot;
using StratosKingdom.Core;

namespace StratosKingdom.Combat;

/// <summary>
/// World-wide combat switches and provisional values (Data/Combat/CombatRules.tres). Shared
/// and read-only at runtime; the Combat Lab toggles a few of them by replacing the resolver's
/// copy, never by editing the resource in place.
/// </summary>
[GlobalClass]
public partial class CombatRules : Resource
{
    /// <summary>Hitstop is off by default until footage settles it (Master v2.1 §8.1).</summary>
    [Export]
    public bool HitstopEnabled { get; set; }

    /// <summary>Lifetime of a buffered attack press, in actor ticks. PROVISIONAL (DecisionLog D-017).</summary>
    [Export(PropertyHint.Range, "1,60,1")]
    public int AttackBufferTicks { get; set; } = 20;

    /// <summary>Lab convenience: targets never drop below 1 HP (no defeat from damage).</summary>
    [Export]
    public bool TargetsCannotDie { get; set; }

    [Export]
    public EvidenceLabel Evidence { get; set; } = EvidenceLabel.Provisional;

    [Export(PropertyHint.MultilineText)]
    public string EvidenceNotes { get; set; } = string.Empty;

    public CombatRules CopyWith(bool? hitstop = null, bool? cannotDie = null, int? bufferTicks = null)
    {
        return new CombatRules
        {
            HitstopEnabled = hitstop ?? HitstopEnabled,
            AttackBufferTicks = bufferTicks ?? AttackBufferTicks,
            TargetsCannotDie = cannotDie ?? TargetsCannotDie,
            Evidence = Evidence,
            EvidenceNotes = EvidenceNotes,
        };
    }
}
