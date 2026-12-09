using Godot;
using StratosKingdom.Core;

namespace StratosKingdom.Abilities;

/// <summary>Authored one-shot timeline event on an action-local tick. Editable data only.</summary>
[GlobalClass]
public partial class ActionEventDefinition : Resource
{
    [Export]
    public ActionEventKind Kind { get; set; }

    [Export]
    public int Tick { get; set; }

    [Export]
    public EvidenceLabel Evidence { get; set; } = EvidenceLabel.Provisional;

    [Export(PropertyHint.MultilineText)]
    public string EvidenceNotes { get; set; } = string.Empty;
}
