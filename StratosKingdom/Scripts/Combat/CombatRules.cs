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

    /// <summary>Lab convenience: targets never drop below 1 HP (no defeat from damage).</summary>
    [Export]
    public bool TargetsCannotDie { get; set; }

    [Export]
    public EvidenceLabel Evidence { get; set; } = EvidenceLabel.Provisional;

    [Export(PropertyHint.MultilineText)]
    public string EvidenceNotes { get; set; } = string.Empty;

    public CombatRules CopyWith(bool? hitstop = null, bool? cannotDie = null, int? bufferTicks = null,
        float? hitstopScale = null, HitstopDurations? hitstopOverrides = null, AerialTuning? aerial = null)
    {
        return new CombatRules
        {
            AerialDefaults = AerialDefaults,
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
