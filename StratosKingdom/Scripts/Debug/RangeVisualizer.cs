using Godot;
using StratosKingdom.Characters;
using StratosKingdom.Core;
using StratosKingdom.Targeting;

namespace StratosKingdom.Debug;

/// <summary>
/// Debug drawing of targeting ranges around the player (F2): soft range and facing cone
/// (blue), hard lock range (orange), release range (dim orange), and a line to the current soft
/// target or hard lock. Visual only; uses interpolated transforms so it does not jitter.
/// </summary>
public partial class RangeVisualizer : MeshInstance3D
{
    private const int CircleSegments = 64;
    private readonly ImmediateMesh _mesh = new();

    [Export]
    public PlayerContext? Player { get; set; }

    [Export]
    public CombatWorld? World { get; set; }

    public override void _Ready()
    {
        Mesh = _mesh;
        PhysicsInterpolationMode = PhysicsInterpolationModeEnum.Off;
        CastShadow = ShadowCastingSetting.Off;
        MaterialOverride = new StandardMaterial3D
        {
            ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded,
            VertexColorUseAsAlbedo = true,
            Transparency = BaseMaterial3D.TransparencyEnum.Alpha,
            NoDepthTest = true,
        };
    }

    public override void _Process(double delta)
    {
        _mesh.ClearSurfaces();
        CombatActor? pawn = Player?.Pawn;
        TargetingController? targeting = pawn?.Targeting;
        if (!Visible || pawn == null || targeting?.Settings == null)
        {
            return;
        }

        Vector3 feet = pawn.GetGlobalTransformInterpolated().Origin + Vector3.Up * 0.03f;
        TargetingSettings settings = targeting.Settings;
        _mesh.SurfaceBegin(Mesh.PrimitiveType.Lines);

        AddCircle(feet, settings.SoftRangeMeters, new Color(0.3f, 0.65f, 1.0f, 0.9f));
        AddCircle(feet, settings.HardLockRangeMeters, new Color(1.0f, 0.6f, 0.15f, 0.8f));
        AddCircle(feet, settings.HardLockReleaseRangeMeters, new Color(1.0f, 0.6f, 0.15f, 0.3f));
        AddFacingCone(feet, pawn.FacingYaw, settings.SoftRangeMeters, settings.SoftFacingHalfAngleDegrees);

        if (World != null)
        {
            AddLineToTarget(feet, targeting.SoftTarget, new Color(0.3f, 0.65f, 1.0f));
            AddLineToTarget(feet, targeting.HardLock, new Color(1.0f, 0.55f, 0.1f));
        }

        _mesh.SurfaceEnd();
    }

    private void AddCircle(Vector3 center, float radius, Color color)
    {
        _mesh.SurfaceSetColor(color);
        for (int index = 0; index < CircleSegments; index++)
        {
            float a0 = Mathf.Tau * index / CircleSegments;
            float a1 = Mathf.Tau * (index + 1) / CircleSegments;
            _mesh.SurfaceAddVertex(center + new Vector3(Mathf.Cos(a0), 0, Mathf.Sin(a0)) * radius);
            _mesh.SurfaceAddVertex(center + new Vector3(Mathf.Cos(a1), 0, Mathf.Sin(a1)) * radius);
        }
    }

    private void AddFacingCone(Vector3 feet, float facingYaw, float radius, float halfAngleDegrees)
    {
        _mesh.SurfaceSetColor(new Color(0.3f, 0.65f, 1.0f, 0.6f));
        float halfAngle = Mathf.DegToRad(halfAngleDegrees);
        foreach (float offset in new[] { -halfAngle, 0.0f, halfAngle })
        {
            Vector2 direction = AngleMath.DirectionFromYaw(facingYaw + offset);
            _mesh.SurfaceAddVertex(feet);
            _mesh.SurfaceAddVertex(feet + AngleMath.FromPlanar(direction) * radius);
        }
    }

    private void AddLineToTarget(Vector3 feet, ActorId targetId, Color color)
    {
        CombatActor? target = targetId.IsValid ? World!.FindActor(targetId) : null;
        if (target?.Targetable == null)
        {
            return;
        }

        _mesh.SurfaceSetColor(color);
        _mesh.SurfaceAddVertex(feet + Vector3.Up * 1.0f);
        _mesh.SurfaceAddVertex(target.Targetable.TargetPoint);
    }
}
