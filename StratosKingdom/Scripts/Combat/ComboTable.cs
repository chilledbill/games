using Godot;
using StratosKingdom.Core;

namespace StratosKingdom.Combat;

/// <summary>
/// An ordered combo table (one actor's PTYA set). Row order is significant: the resolver walks
/// rows in this order. Shared, read-only data (Data/ComboRules).
/// </summary>
[GlobalClass]
public partial class ComboTable : Resource
{
    [Export]
    public string DisplayName { get; set; } = string.Empty;

    [Export]
    public Godot.Collections.Array<ComboRule> Rows { get; set; } = new();

    [Export]
    public EvidenceLabel Evidence { get; set; } = EvidenceLabel.Provisional;

    [Export(PropertyHint.MultilineText)]
    public string EvidenceNotes { get; set; } = string.Empty;
}
