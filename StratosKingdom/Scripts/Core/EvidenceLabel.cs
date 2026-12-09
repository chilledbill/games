namespace StratosKingdom.Core;

/// <summary>
/// Source-confidence label required on every reference-derived value (Master v2.1 §2).
/// Shown in data resources, code comments and the Combat Lab.
/// </summary>
public enum EvidenceLabel
{
    /// <summary>Original game table value reported by the reference; not extracted by us.</summary>
    RefData = 0,

    /// <summary>Behavior the reference author reports checking in the original executable.</summary>
    RefExe = 1,

    /// <summary>Community or reference-author gameplay observation.</summary>
    RefObs = 2,

    /// <summary>Our explicitly adjustable approximation.</summary>
    Provisional = 3,

    /// <summary>Unresolved behavior or parameter; fidelity cannot be claimed.</summary>
    Open = 4,

    /// <summary>Change made specifically for the KH1 port or the standalone host.</summary>
    PortOnly = 5,
}
