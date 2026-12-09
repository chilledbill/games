using System.Collections.Generic;
using Godot;
using StratosKingdom.Core;

namespace StratosKingdom.Combat;

/// <summary>
/// Equipped support abilities that change the combo (Master v2.1 §7 <c>AbilityLoadout</c>, §8):
/// <list type="bullet">
/// <item>Equipped action abilities (e.g. <c>slapshot</c>, <c>slide_dash</c>) unlock combo rows
/// that require them.</item>
/// <item>Combo Plus adds one ground step each; Negative Combo removes one; Finishing Plus adds a
/// finisher each; Combo Master makes whiffed swings advance the count.</item>
/// </list>
/// Shared data (Data/Loadouts). The combo component works on its own copy, so Lab toggles
/// never change the resource on disk or another actor's loadout.
/// </summary>
[GlobalClass]
public partial class AbilityLoadout : Resource
{
    public static readonly StringName Slapshot = "slapshot";
    public static readonly StringName SlideDash = "slide_dash";
    public static readonly StringName UpperSlash = "upper_slash";

    /// <summary>Base ground combo length (two normals and a finisher, REF as reported).</summary>
    public const int BaseGroundCount = 3;

    /// <summary>Base air combo length (two normals and a finisher, REF as reported).</summary>
    public const int BaseAirCount = 3;

    public const int BaseFinishers = 1;

    [Export]
    public Godot.Collections.Array<StringName> EquippedActions { get; set; } = new();

    [Export(PropertyHint.Range, "0,3,1")]
    public int ComboPlus { get; set; }

    [Export(PropertyHint.Range, "0,3,1")]
    public int AirComboPlus { get; set; }

    [Export]
    public bool NegativeCombo { get; set; }

    [Export(PropertyHint.Range, "0,3,1")]
    public int FinishingPlus { get; set; }

    [Export]
    public bool ComboMaster { get; set; }

    [Export]
    public EvidenceLabel Evidence { get; set; } = EvidenceLabel.Provisional;

    [Export(PropertyHint.MultilineText)]
    public string EvidenceNotes { get; set; } = string.Empty;

    /// <summary>Ground combo length: 3 + Combo Plus − Negative Combo, at least 1 (reference "Combo length").</summary>
    public int GroundMaxCount => Mathf.Max(1, BaseGroundCount + ComboPlus - (NegativeCombo ? 1 : 0));

    /// <summary>Air combo length: 3 + Air Combo Plus − Negative Combo, at least 1 (reference "Combo length").</summary>
    public int AirMaxCount => Mathf.Max(1, BaseAirCount + AirComboPlus - (NegativeCombo ? 1 : 0));

    /// <summary>Finishers per combo: 1 + Finishing Plus.</summary>
    public int MaxFinishers => BaseFinishers + Mathf.Max(0, FinishingPlus);

    public bool IsEquipped(StringName ability) => EquippedActions.Contains(ability);

    public void SetEquipped(StringName ability, bool equipped)
    {
        bool has = EquippedActions.Contains(ability);
        if (equipped && !has)
        {
            EquippedActions.Add(ability);
        }
        else if (!equipped && has)
        {
            EquippedActions.Remove(ability);
        }
    }

    public IEnumerable<StringName> Equipped => EquippedActions;

    public AbilityLoadout Copy() => new()
    {
        EquippedActions = new Godot.Collections.Array<StringName>(EquippedActions),
        ComboPlus = ComboPlus,
        AirComboPlus = AirComboPlus,
        NegativeCombo = NegativeCombo,
        FinishingPlus = FinishingPlus,
        ComboMaster = ComboMaster,
        Evidence = Evidence,
        EvidenceNotes = EvidenceNotes,
    };

    /// <summary>One line for the overlay and the trace.</summary>
    public string Describe()
    {
        var parts = new List<string>();
        foreach (StringName ability in EquippedActions)
        {
            parts.Add(ability.ToString());
        }

        if (ComboPlus > 0)
        {
            parts.Add($"Combo Plus x{ComboPlus}");
        }

        if (AirComboPlus > 0)
        {
            parts.Add($"Air Combo Plus x{AirComboPlus}");
        }

        if (NegativeCombo)
        {
            parts.Add("Negative Combo");
        }

        if (FinishingPlus > 0)
        {
            parts.Add($"Finishing Plus x{FinishingPlus}");
        }

        if (ComboMaster)
        {
            parts.Add("Combo Master");
        }

        return parts.Count == 0 ? "base loadout" : string.Join(", ", parts);
    }
}
