using Godot;
using StratosKingdom.Core;

namespace StratosKingdom.Abilities;

/// <summary>
/// Authored timeline window: half-open [StartTick, EndTickExclusive) in 60 Hz action-local
/// ticks. EndTickExclusive = -1 means "until the action ends". Editable data only.
/// </summary>
[GlobalClass]
public partial class ActionWindowDefinition : Resource
{
    [Export]
    public ActionWindowKind Kind { get; set; }

    [Export]
    public int StartTick { get; set; }

    [Export]
    public int EndTickExclusive { get; set; } = -1;

    [Export]
    public EvidenceLabel Evidence { get; set; } = EvidenceLabel.Provisional;

    [Export(PropertyHint.MultilineText)]
    public string EvidenceNotes { get; set; } = string.Empty;
}
