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

    /// <summary>Scales authored hitstop at resolution time. PROVISIONAL lab tuning.</summary>
    [Export(PropertyHint.Range, "0,2,0.25")]
    public float HitstopScale { get; set; } = 1.0f;

    public const int MaxLabHitstopTicks = 300;
    public readonly record struct HitstopDurations(int? NormalTicks, int? FinisherTicks);
    public HitstopDurations HitstopOverrides { get; private set; }

    public int GetHitstopTicks(int authoredTicks, bool finisher = false)
    {
        if (!HitstopEnabled)
        {
            return 0;
        }

        int? ticks = finisher ? HitstopOverrides.FinisherTicks : HitstopOverrides.NormalTicks;
        return ticks.HasValue ? Mathf.Clamp(ticks.Value, 0, MaxLabHitstopTicks)
            : Mathf.RoundToInt(authoredTicks * Mathf.Clamp(HitstopScale, 0.0f, 2.0f));
    }

    /// <summary>Lifetime of a buffered attack press, in actor ticks. PROVISIONAL (DecisionLog D-017).</summary>
    [Export(PropertyHint.Range, "1,60,1")]
    public int AttackBufferTicks { get; set; } = 20;

    /// <summary>Authored aerial combat defaults (Data/Combat/AerialCombat.tres, Milestone 4).</summary>
    [Export]
    public AerialCombatSettings? AerialDefaults { get; set; }

    private AerialTuning? _aerial;

    /// <summary>Live aerial values: the defaults until the Lab replaces them (<see cref="CopyWith"/>).</summary>
    public AerialTuning Aerial => _aerial ??= AerialDefaults?.ToTuning() ?? new AerialTuning();

    /// <summary>
    /// Upper Slash activation window, in local ticks of the ground swing it follows: [start, end).
    /// PROVISIONAL (D-029). KH2 takes Square moves "in a combo window"; its exact range is not known,
    /// so this is wider than the 6-tick chain window for responsive controls.
    /// </summary>
    [Export(PropertyHint.Range, "0,120,1")]
    public int UpperSlashWindowStart { get; set; } = ContextualActionTuning.DefaultWindowStart;

    [Export(PropertyHint.Range, "1,120,1")]
    public int UpperSlashWindowEnd { get; set; } = ContextualActionTuning.DefaultWindowEnd;

    /// <summary>Lifetime of a buffered action-button press, actor ticks. PROVISIONAL (D-029).</summary>
    [Export(PropertyHint.Range, "1,120,1")]
    public int ActionBufferTicks { get; set; } = ContextualActionTuning.DefaultBufferTicks;

    private ContextualActionTuning? _action;

    /// <summary>Live action-button values: the exported defaults until the Lab replaces them.</summary>
    public ContextualActionTuning Action => _action ??= new ContextualActionTuning
    {
        UpperSlashWindowStart = UpperSlashWindowStart,
        UpperSlashWindowEnd = UpperSlashWindowEnd,
        ActionBufferTicks = ActionBufferTicks,
    }.Clamped();

    /// <summary>Lab convenience: targets never drop below 1 HP (no defeat from damage).</summary>
    [Export]
    public bool TargetsCannotDie { get; set; }

    [Export]
    public EvidenceLabel Evidence { get; set; } = EvidenceLabel.Provisional;

    [Export(PropertyHint.MultilineText)]
    public string EvidenceNotes { get; set; } = string.Empty;

    public CombatRules CopyWith(bool? hitstop = null, bool? cannotDie = null, int? bufferTicks = null,
        float? hitstopScale = null, HitstopDurations? hitstopOverrides = null, AerialTuning? aerial = null,
        ContextualActionTuning? action = null)
    {
        return new CombatRules
        {
            AerialDefaults = AerialDefaults,
            UpperSlashWindowStart = UpperSlashWindowStart,
            UpperSlashWindowEnd = UpperSlashWindowEnd,
            ActionBufferTicks = ActionBufferTicks,
            _action = (action ?? Action).Clamped(),
            _aerial = (aerial ?? Aerial).Clamped(),
            HitstopEnabled = hitstop ?? HitstopEnabled,
            HitstopScale = hitstopScale ?? HitstopScale,
            HitstopOverrides = hitstopOverrides ?? HitstopOverrides,
            AttackBufferTicks = bufferTicks ?? AttackBufferTicks,
            TargetsCannotDie = cannotDie ?? TargetsCannotDie,
            Evidence = Evidence,
            EvidenceNotes = EvidenceNotes,
        };
    }
}

/// <summary>
/// Live action-button values (Upper Slash, D-029). Immutable; the Combat Lab replaces the record.
/// The window is in local ticks of the ground swing being followed; end is exclusive.
/// </summary>
public sealed record ContextualActionTuning
{
    public const int DefaultWindowStart = 12;
    public const int DefaultWindowEnd = 30;
    public const int DefaultBufferTicks = 20;
    public const int MaxTicks = 120;

    public int UpperSlashWindowStart { get; init; } = DefaultWindowStart;

    public int UpperSlashWindowEnd { get; init; } = DefaultWindowEnd;

    public int ActionBufferTicks { get; init; } = DefaultBufferTicks;

    /// <summary>Start 0..119, end at least start + 1, buffer 1..120.</summary>
    public ContextualActionTuning Clamped()
    {
        int start = Mathf.Clamp(UpperSlashWindowStart, 0, MaxTicks - 1);
        return this with
        {
            UpperSlashWindowStart = start,
            UpperSlashWindowEnd = Mathf.Clamp(UpperSlashWindowEnd, start + 1, MaxTicks),
            ActionBufferTicks = Mathf.Clamp(ActionBufferTicks, 1, MaxTicks),
        };
    }
}
