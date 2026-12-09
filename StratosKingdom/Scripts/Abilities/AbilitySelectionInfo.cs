namespace StratosKingdom.Abilities;

/// <summary>
/// Diagnostic record of why and where an ability started (the readout and history show it).
/// Generic on purpose: combo steps today; air rows, magic, defensive moves and Reaction
/// Commands fill the same fields later (<see cref="Source"/> says which system chose it).
/// </summary>
public sealed record AbilitySelectionInfo(
    string Source,
    string Reason,
    int Step = 0,
    int MaxSteps = 0,
    bool IsFinisher = false,
    int FinisherNumber = 0,
    int MaxFinishers = 0,
    bool Isolated = false,
    bool Air = false);
