using Godot;

namespace StratosKingdom.Targeting;

/// <summary>
/// Target acquisition numbers. Target selection is separate from attack range (Master v2.1
/// §5.1). The reference describes its own auto-target as approximate ("nearest within reach"),
/// so every soft-target value here is PROVISIONAL.
/// </summary>
[GlobalClass]
public partial class TargetingSettings : Resource
{
    /// <summary>
    /// PROVISIONAL (Master v2.1 §13 suggests 3 m). The reference host uses the larger of the
    /// longest combo-row reach and its own 300-unit default; neither is confirmed KH2 data.
    /// </summary>
    [ExportGroup("Soft target (automatic)")]
    [Export(PropertyHint.Range, "0.5,20,0.1")]
    public float SoftRangeMeters { get; set; } = 3.0f;

    /// <summary>
    /// PROVISIONAL: a soft target must be within this angle of the facing direction. The
    /// reference has no facing preference; Master v2.1 asks for a facing check. 180 disables it.
    /// </summary>
    [Export(PropertyHint.Range, "10,180,1")]
    public float SoftFacingHalfAngleDegrees { get; set; } = 100.0f;

    /// <summary>PROVISIONAL: soft targets must be visible (ray from chest to target point not blocked by World).</summary>
    [Export]
    public bool SoftRequiresLineOfSight { get; set; } = true;

    /// <summary>
    /// Lock-on acquisition range. The reference camera notes report sstm lock_on_range = 1200
    /// units (REF-EXE, nearest target, no facing preference). Master v2.1 asks to treat it as
    /// PROVISIONAL until confirmed.
    /// </summary>
    [ExportGroup("Hard lock (manual)")]
    [Export(PropertyHint.Range, "1,50,0.1")]
    public float HardLockRangeMeters { get; set; } = 12.0f;

    /// <summary>Reported sstm lock_on_release_range = 1500 units (REF-EXE); PROVISIONAL as above.</summary>
    [Export(PropertyHint.Range, "1,60,0.1")]
    public float HardLockReleaseRangeMeters { get; set; } = 15.0f;

    /// <summary>PROVISIONAL: the reference lock-on does not test visibility. Off by default to match it.</summary>
    [Export]
    public bool HardLockRequiresLineOfSight { get; set; } = false;

    /// <summary>PROVISIONAL: right-stick tilt (with R2 held) that counts as one switch flick.</summary>
    [Export(PropertyHint.Range, "0.2,0.95,0.01")]
    public float SwitchStickThreshold { get; set; } = 0.5f;
}
