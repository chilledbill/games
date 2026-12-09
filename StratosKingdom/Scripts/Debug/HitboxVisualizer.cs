using System.Collections.Generic;
using Godot;
using StratosKingdom.Abilities;
using StratosKingdom.Characters;
using StratosKingdom.Combat;
using StratosKingdom.Core;

namespace StratosKingdom.Debug;

/// <summary>
/// Combat Lab drawing (key 1): every actor's hurt volumes (green, red while in hitstun),
/// every live attack's tested centres this tick including sweep copies (yellow, orange once
/// the attack connected), and the root path an attack commits to (cyan line). Visual only; it
/// reads the same data the resolver used and never changes it.
/// </summary>
public partial class HitboxVisualizer : MeshInstance3D
{
    private const int Segments = 20;
    private readonly ImmediateMesh _mesh = new();
    private readonly List<HurtShape> _shapes = new();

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
        if (!Visible || World == null)
        {
            return;
        }

        _mesh.SurfaceBegin(Mesh.PrimitiveType.Lines);
        foreach (CombatActor actor in World.Actors)
        {
            DrawHurtVolumes(actor);
            DrawLiveAttack(actor);
        }

        _mesh.SurfaceEnd();
    }

    private void DrawHurtVolumes(CombatActor actor)
    {
        if (actor.Hurtbox is not { Enabled: true } hurtbox || actor.IsDefeated)
        {
            return;
        }

        bool staggered = actor.Abilities?.Tags.Has(GameplayTags.Staggered) ?? false;
        var color = staggered ? new Color(1.0f, 0.25f, 0.25f, 0.9f) : new Color(0.3f, 1.0f, 0.45f, 0.7f);
        _shapes.Clear();
        hurtbox.CollectShapes(_shapes);
        foreach (HurtShape shape in _shapes)
        {
            if (shape.Kind == HurtShapeKind.Sphere)
            {
                DrawSphere(shape.Center, shape.Radius, color);
            }
            else
            {
                DrawColumn(shape.Center, shape.Radius, shape.HalfHeight, color);
            }
        }
    }

    private void DrawLiveAttack(CombatActor actor)
    {
        AbilityExecution? execution = actor.Abilities?.ActiveExecution;
        MeleeAttackState? melee = execution?.Melee;
        if (execution == null || melee == null || World == null)
        {
            return;
        }

        // Committed root path: from the swing's start to where the authored motion would end.
        Vector2 forward = AngleMath.DirectionFromYaw(melee.CommittedYaw);
        float remaining = melee.Attack.TotalRootDistance - melee.Attack.CumulativeRootAt(execution.LocalTick);
        Vector3 feet = actor.GlobalPosition + Vector3.Up * 0.05f;
        _mesh.SurfaceSetColor(new Color(0.3f, 0.9f, 1.0f, 0.9f));
        _mesh.SurfaceAddVertex(feet);
        _mesh.SurfaceAddVertex(feet + AngleMath.FromPlanar(forward) * Mathf.Max(0.0f, remaining));

        bool recent = melee.LastSampleWorldTick >= World.WorldTick - 2;
        if (!recent)
        {
            return;
        }

        var color = melee.Connected ? new Color(1.0f, 0.55f, 0.1f, 0.95f) : new Color(1.0f, 0.95f, 0.2f, 0.95f);
        for (int index = 0; index < melee.Attack.Hits.Count; index++)
        {
            float radius = melee.Attack.Hits[index].Radius;
            List<Vector3> samples = melee.LastSamples[index];
            for (int sample = 0; sample < samples.Count; sample++)
            {
                DrawSphere(samples[sample], radius, sample == 0 ? color : color with { A = 0.45f });
            }
        }
    }

    private void DrawColumn(Vector3 center, float radius, float halfHeight, Color color)
    {
        DrawCircle(center + Vector3.Up * halfHeight, radius, color);
        DrawCircle(center + Vector3.Down * halfHeight, radius, color);
        for (int index = 0; index < 4; index++)
        {
            float angle = Mathf.Tau * index / 4.0f;
            var offset = new Vector3(Mathf.Cos(angle), 0, Mathf.Sin(angle)) * radius;
            _mesh.SurfaceSetColor(color);
            _mesh.SurfaceAddVertex(center + offset + Vector3.Up * halfHeight);
            _mesh.SurfaceAddVertex(center + offset + Vector3.Down * halfHeight);
        }
    }

    private void DrawSphere(Vector3 center, float radius, Color color)
    {
        DrawCircle(center, radius, color);
        DrawRing(center, radius, color, Vector3.Right, Vector3.Up);
        DrawRing(center, radius, color, Vector3.Back, Vector3.Up);
    }

    private void DrawCircle(Vector3 center, float radius, Color color) =>
        DrawRing(center, radius, color, Vector3.Right, Vector3.Back);

    private void DrawRing(Vector3 center, float radius, Color color, Vector3 axisA, Vector3 axisB)
    {
        _mesh.SurfaceSetColor(color);
        for (int index = 0; index < Segments; index++)
        {
            float a0 = Mathf.Tau * index / Segments;
            float a1 = Mathf.Tau * (index + 1) / Segments;
            _mesh.SurfaceAddVertex(center + (axisA * Mathf.Cos(a0) + axisB * Mathf.Sin(a0)) * radius);
            _mesh.SurfaceAddVertex(center + (axisA * Mathf.Cos(a1) + axisB * Mathf.Sin(a1)) * radius);
        }
    }
}
