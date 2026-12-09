using Godot;
using StratosKingdom.Core;

namespace StratosKingdom.Combat;

/// <summary>
/// One row of a combo table (KH2 PTYA layout, as documented by the reference
/// <c>combo.rs</c>). Distances and heights are kept in KH2 units and the original y-down height
/// convention so rows can be compared with reference data directly; the resolver converts.
///
/// Shared, read-only data. Only the fields the Milestone 2 ground resolver reads are used; the
/// jump/speed fields are preserved for air and lunge rows (Master v2.1 Phase 3/4).
/// </summary>
[GlobalClass]
public partial class ComboRule : Resource
{
    /// <summary>Row id. Fallback rows are 5 (ground) and 9 (air), as in the reference table.</summary>
    [Export]
    public int RowId { get; set; }

    /// <summary>0: only reachable by id (sub/fallback). 1: range-checked against the primary target. 2: against every target. 3: conditions only.</summary>
    [Export(PropertyHint.Range, "0,3,1")]
    public int Kind { get; set; } = 1;

    /// <summary>Row id to use instead when this row's motion is already playing. -1 = none.</summary>
    [Export]
    public int SubRowId { get; set; } = -1;

    /// <summary>Added to the combo count when testing a finisher row.</summary>
    [Export]
    public int ComboOffset { get; set; }

    /// <summary>Bit flags: 1 air, 2 jump-height adjust, 4 finisher, 8 low bound shrinks by target height, 16 high bound grows by target height.</summary>
    [Export(PropertyHint.Flags, "Air,JumpAdjust,Finisher,LowSubtractsHeight,HighAddsHeight")]
    public int Flags { get; set; }

    /// <summary>Reference motion id (e.g. 151). Used for the anti-repeat rule and traces; 0 disables the row.</summary>
    [Export]
    public int Motion { get; set; }

    /// <summary>The ability this row starts (an <c>AbilityDefinition.Id</c> granted to the actor).</summary>
    [Export]
    public StringName AbilityId { get; set; } = new();

    /// <summary>Planar gap window in KH2 units: near ≤ distance − target radius &lt; far.</summary>
    [Export]
    public float Near { get; set; }

    [Export]
    public float Far { get; set; }

    /// <summary>Height window, KH2 units, original y-down convention: valid when high' &lt; −dy ≤ low'.</summary>
    [Export]
    public float Low { get; set; } = -20.0f;

    [Export]
    public float High { get; set; } = -110.0f;

    /// <summary>Window on dot(aim, direction to target): inner_min &lt; dot ≤ inner_max.</summary>
    [Export]
    public float InnerMin { get; set; } = -2.0f;

    [Export]
    public float InnerMax { get; set; } = 2.0f;

    /// <summary>Required ability (empty = none). Matched against the actor's equipped list.</summary>
    [Export]
    public StringName RequiredAbility { get; set; } = new();

    // ---- Preserved source fields, not read by the Milestone 2 ground resolver ----

    [Export]
    public float Jump { get; set; }

    [Export]
    public float JumpMin { get; set; }

    [Export]
    public float JumpMax { get; set; }

    [Export]
    public float SpeedMin { get; set; }

    [Export]
    public float SpeedMax { get; set; }

    [Export]
    public EvidenceLabel Evidence { get; set; } = EvidenceLabel.Provisional;

    [Export(PropertyHint.MultilineText)]
    public string EvidenceNotes { get; set; } = string.Empty;
}
