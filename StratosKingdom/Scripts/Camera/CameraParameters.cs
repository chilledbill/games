using Godot;

namespace StratosKingdom.Camera;

/// <summary>
/// KH2 field camera numbers (row 0, normal field and battle areas). All REF-EXE as reported in
/// the reference's docs/camera-model.md unless marked otherwise. Distances are stored in KH2
/// units so they match the source; <see cref="Kh2CameraModel"/> converts them.
/// </summary>
[GlobalClass]
public partial class CameraParameters : Resource
{
    /// <summary>REF-EXE: horizontal FOV 1.5 rad on the game's 4:3 frame (69.9 degrees vertical).</summary>
    [ExportGroup("Framing")]
    [Export]
    public float HorizontalFovRadians4By3 { get; set; } = 1.5f;

    [Export]
    public float DefaultDistanceUnits { get; set; } = 420.0f;

    /// <summary>REF-EXE: lock-on comfort distance, also the lock-on reset distance.</summary>
    [Export]
    public float LockDistanceUnits { get; set; } = 380.0f;

    [Export]
    public float MinDistanceUnits { get; set; } = 250.0f;

    [Export]
    public float MaxDistanceUnits { get; set; } = 500.0f;

    /// <summary>REF-EXE: eye height above the look point = k (dist - min)^2 - 150, in units.</summary>
    [Export]
    public float HeightCoefficient { get; set; } = 0.008f;

    /// <summary>REF-EXE: the look point sits 170 units above the feet.</summary>
    [Export]
    public float LookHeightUnits { get; set; } = 170.0f;

    /// <summary>REF-EXE: at the minimum distance the eye is 150 units below the look point.</summary>
    [Export]
    public float EyeDropAtMinimumUnits { get; set; } = 150.0f;

    /// <summary>REF-EXE: yaw turns toward its goal at most 10 degrees per frame.</summary>
    [ExportGroup("Manual control")]
    [Export]
    public float YawGoalLimitDegreesPerTick { get; set; } = 10.0f;

    /// <summary>REF-EXE: right stick turns 3 degrees per frame at full tilt.</summary>
    [Export]
    public float StickYawDegreesPerTick { get; set; } = 3.0f;

    /// <summary>REF-EXE: right stick zooms 8 units per frame at full tilt.</summary>
    [Export]
    public float StickZoomUnitsPerTick { get; set; } = 8.0f;

    /// <summary>
    /// REF-EXE: each right-stick axis does nothing until past half tilt; then it moves by the
    /// tilt (scaling by tilt is "Inferred" in the reference).
    /// </summary>
    [Export(PropertyHint.Range, "0,0.95,0.01")]
    public float StickAxisThreshold { get; set; } = 0.5f;

    /// <summary>REF-EXE: the free camera's distance drifts back to default at 0.5 units per frame while swinging.</summary>
    [Export]
    public float FreeDistanceDriftUnitsPerTick { get; set; } = 0.5f;

    /// <summary>REF-EXE: swing-behind base rate 0.25 degrees per frame (0.0043633 rad).</summary>
    [ExportGroup("Swing behind")]
    [Export]
    public float SwingBehindBaseRadiansPerTick { get; set; } = 0.004363323f;

    /// <summary>REF-EXE: swing-behind run-speed term per unit of run speed above 8.</summary>
    [Export]
    public float SwingBehindRunTermRadiansPerTick { get; set; } = 0.00017453f;

    /// <summary>REF-EXE: the look point goes 30% of the way from the chest to the target.</summary>
    [ExportGroup("Lock-on")]
    [Export]
    public float LockLookWeight { get; set; } = 0.3f;

    /// <summary>REF-EXE: a target escaping sideways adds 20 degrees (direction Inferred).</summary>
    [Export]
    public float LockSideOffsetDegrees { get; set; } = 20.0f;

    /// <summary>REF-EXE: Sora's on-screen test point is 100 units above the feet.</summary>
    [Export]
    public float LockPlayerTestHeightUnits { get; set; } = 100.0f;

    /// <summary>REF-EXE: beyond 300 units and steeply above, the target is ignored by the look point.</summary>
    [Export]
    public float LockFarUnits { get; set; } = 300.0f;

    /// <summary>REF-EXE: lock distance drifts to the lock distance at 1 unit per frame.</summary>
    [Export]
    public float LockDistanceDriftUnitsPerTick { get; set; } = 1.0f;

    /// <summary>REF-EXE: distance shrinks 2 units per frame while the target or Sora sits at the bottom edge.</summary>
    [Export]
    public float LockBottomShrinkUnitsPerTick { get; set; } = 2.0f;

    /// <summary>REF-EXE: wall hit pulls the eye to the hit point plus 5 units along the normal.</summary>
    [ExportGroup("Smoothing and walls")]
    [Export]
    public float WallGapUnits { get; set; } = 5.0f;

    /// <summary>REF-EXE: spring dead band of about 1 unit.</summary>
    [Export]
    public float SpringDeadBandUnits { get; set; } = 1.0f;

    /// <summary>
    /// REF-EXE: spring rate (game rate per 30 Hz frame, halved at 60 Hz) for the eye; the look
    /// point adds 0.03. Closes about 9% (eye) and 16% (look point) of the gap per frame.
    /// </summary>
    [Export]
    public float SpringBaseRate { get; set; } = 0.07f;

    /// <summary>Automatic swing-behind (KH2 Camera "Auto" option). Lab toggle: F11.</summary>
    [ExportGroup("Options")]
    [Export]
    public bool AutoSwingBehind { get; set; } = true;
}
