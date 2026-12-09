using Godot;
using StratosKingdom.Core;

namespace StratosKingdom.Characters;

/// <summary>
/// Authored base-form movement numbers, stored in KH2 reference units (units, 60 Hz frames) so
/// each value can be traced to its source. Converted once into engine units by
/// <see cref="LocomotionConstants.FromParameters"/>.
///
/// Shared, read-only at runtime: per-actor state lives in <see cref="LocomotionModel"/>.
/// Evidence labels follow Master v2.1 §2; "reference" means PM2CRAZY/KH2-Combat-in-KH1 at the
/// commit pinned in Docs/reference_sources.md. These are reported values, not independently
/// extracted by this project.
/// </summary>
[GlobalClass]
public partial class MovementParameters : Resource
{
    /// <summary>REF-DATA: prty walk speed, 2 units/frame (1.2 m/s).</summary>
    [ExportGroup("Ground")]
    [Export]
    public float WalkSpeedUnitsPerTick { get; set; } = 2.0f;

    /// <summary>REF-DATA: prty run speed, 8 units/frame (4.8 m/s).</summary>
    [Export]
    public float RunSpeedUnitsPerTick { get; set; } = 8.0f;

    /// <summary>
    /// PROVISIONAL: stick tilt at or above which Sora runs. The reference calls its 0.5 a
    /// hypothesis.
    /// </summary>
    [Export(PropertyHint.Range, "0.1,1,0.01")]
    public float RunTiltThreshold { get; set; } = 0.5f;

    /// <summary>
    /// PROVISIONAL: stick tilt above which the stick counts as "moving" (reference DEAD_ZONE).
    /// </summary>
    [Export(PropertyHint.Range, "0,0.5,0.01")]
    public float MoveTiltDeadZone { get; set; } = 0.1f;

    /// <summary>
    /// REF-DATA (reported in Master v2.1 table): facing turn cap, 15 degrees per frame. The
    /// reference host's own placeholder default is 0.25 rad/frame; real value comes from prty.
    /// </summary>
    [Export]
    public float TurnRateDegreesPerTick { get; set; } = 15.0f;

    /// <summary>
    /// REF-EXE: velocities are recomputed every second frame (30 Hz) and held for both frames.
    /// Facing and action logic still run every frame.
    /// </summary>
    [Export(PropertyHint.Range, "1,4,1")]
    public int VelocityUpdateIntervalTicks { get; set; } = 2;

    /// <summary>REF-DATA: prty jump height, 185 units (1.85 m).</summary>
    [ExportGroup("Jump")]
    [Export]
    public float JumpHeightUnits { get; set; } = 185.0f;

    /// <summary>REF-EXE: gravity 20/49 units per frame squared.</summary>
    [Export]
    public float GravityUnitsPerTickSquared { get; set; } = 20.0f / 49.0f;

    /// <summary>REF-DATA: sstm fall cap, 16 units per frame (9.6 m/s).</summary>
    [Export]
    public float FallMaxUnitsPerTick { get; set; } = 16.0f;

    /// <summary>REF-EXE: an early release only cuts the rise after more than this many frames of it.</summary>
    [Export]
    public float JumpReleaseMinRiseTicks { get; set; } = 6.0f;

    /// <summary>REF-EXE: ...and only while more than this many frames remain before the apex.</summary>
    [Export]
    public float JumpReleaseApexMarginTicks { get; set; } = 5.0f;

    /// <summary>
    /// REF-EXE: the cut replaces the rest of the rise with a hop of height g * 0.5 * n * n
    /// (n = 5, about 5.1 units).
    /// </summary>
    [Export]
    public float JumpReleaseHopTicks { get; set; } = 5.0f;

    /// <summary>
    /// OPEN. false (default) = the reference author's reading of the executable: the jump-hold
    /// flag only starts at takeoff, so only a release after takeoff shortens the jump.
    /// true = PORT-ONLY behavior of the reference host: a release during the takeoff frames
    /// also counts. Verify against footage of very short taps.
    /// </summary>
    [Export]
    public bool CountJumpReleaseDuringTakeoff { get; set; } = false;

    /// <summary>REF-EXE: air steering keeps 0.9 of the velocity per velocity tick (v = 0.9 v + 0.1 target).</summary>
    [ExportGroup("Air")]
    [Export(PropertyHint.Range, "0,1,0.001")]
    public float AirSteerKeep { get; set; } = 0.9f;

    /// <summary>REF-EXE: with no stick input the air velocity is multiplied by 0.95 per velocity tick.</summary>
    [Export(PropertyHint.Range, "0,1,0.001")]
    public float AirNoInputDrag { get; set; } = 0.95f;

    /// <summary>
    /// REF-EXE: the grounded floor ray snaps the feet down at most 24 units. Used as the
    /// CharacterBody3D floor snap length.
    /// </summary>
    [ExportGroup("Collision")]
    [Export]
    public float FloorSnapUnits { get; set; } = 24.0f;

    /// <summary>
    /// PROVISIONAL: walkable slope limit. The reference infers acos(90/115) = 38.5 degrees from
    /// KH2's collision sphere; our capsule is a different shape.
    /// </summary>
    [Export]
    public float FloorMaxAngleDegrees { get; set; } = 38.5f;
}
