namespace StratosKingdom.Abilities;

/// <summary>
/// Identity of one ability activation, unique within its owning actor. Combined with the
/// actor's <see cref="Core.ActorId"/> it is unique in the world.
/// </summary>
public readonly record struct ExecutionId(int Value)
{
    public static readonly ExecutionId None = new(0);

    public bool IsValid => Value > 0;

    public override string ToString() => IsValid ? $"E{Value:000}" : "none";
}

/// <summary>Result of a validation or activation request. Every rejection has a reason.</summary>
public readonly record struct ActivationResult(bool Allowed, ActivationFailure Failure, string Detail)
{
    public static ActivationResult Success() => new(true, ActivationFailure.None, string.Empty);

    public static ActivationResult Rejected(ActivationFailure failure, string detail) => new(false, failure, detail);

    public override string ToString() => Allowed ? "ALLOWED" : $"{ToReasonCode(Failure)} ({Detail})";

    /// <summary>Upper-case reason codes as used in the GAS-Lite trace examples.</summary>
    public static string ToReasonCode(ActivationFailure failure) => failure switch
    {
        ActivationFailure.NotGranted => "NOT_GRANTED",
        ActivationFailure.Dead => "DEAD",
        ActivationFailure.MissingTag => "MISSING_TAG",
        ActivationFailure.BlockedTag => "BLOCKED_TAG",
        ActivationFailure.CancelClosed => "CANCEL_CLOSED",
        ActivationFailure.NotImplemented => "NOT_IMPLEMENTED",
        ActivationFailure.NoTarget => "NO_TARGET",
        ActivationFailure.InsufficientMp => "INSUFFICIENT_MP",
        ActivationFailure.NoComboRow => "NO_COMBO_ROW",
        ActivationFailure.ComboComplete => "COMBO_COMPLETE",
        ActivationFailure.AirStepLimit => "AIR_STEP_LIMIT",
        ActivationFailure.NotApplicable => "NOT_APPLICABLE",
        _ => "NONE",
    };
}
