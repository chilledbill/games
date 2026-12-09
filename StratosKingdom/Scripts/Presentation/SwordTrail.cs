using System.Collections.Generic;
using Godot;

namespace StratosKingdom.Presentation;

/// <summary>World-space ribbon from successive pairs of posed blade endpoints.</summary>
public partial class SwordTrail : MeshInstance3D
{
    private const float Lifetime = 0.115f; // PROVISIONAL, render seconds
    private readonly List<BladeSample> _samples = new();
    private readonly ImmediateMesh _ribbon = new();
    private float _clock;
    private Node3D? _blade;
    private Vector3 _localBase;
    private Vector3 _localTip;

    internal static StandardMaterial3D CreateRibbonMaterial() => new()
    {
        Transparency = BaseMaterial3D.TransparencyEnum.Alpha,
        ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded,
        CullMode = BaseMaterial3D.CullModeEnum.Disabled,
        VertexColorUseAsAlbedo = true,
    };

    public override void _Ready()
    {
        TopLevel = true;
        GlobalTransform = Transform3D.Identity;
        CastShadow = ShadowCastingSetting.Off;
        Mesh = _ribbon;
        MaterialOverride = CreateRibbonMaterial();
        Hide();
        SetProcess(false);
    }

    public void Sample(Node3D blade, Vector3 basePoint, Vector3 tipPoint, bool finisher)
    {
        _blade = blade;
        _localBase = basePoint;
        _localTip = tipPoint;
        Transform3D pose = blade.GlobalTransform;
        Vector3 root = pose * basePoint;
        Vector3 tip = pose * tipPoint;
        if (_samples.Count > 0 && _samples[^1].Tip.DistanceSquaredTo(tip) < 0.00001f)
        {
            return;
        }

        _samples.Add(new BladeSample(root, tip, _clock, finisher));
        SetProcess(true);
    }

    public void EndSampling() => _blade = null;

    public void Clear()
    {
        EndSampling();
        _samples.Clear();
        _ribbon.ClearSurfaces();
        Hide();
        SetProcess(false);
    }

    public override void _Process(double delta)
    {
        _clock += (float)delta;
        _samples.RemoveAll(sample => _clock - sample.Time >= Lifetime);
        _ribbon.ClearSurfaces();
        if (_samples.Count < 2)
        {
            Hide();
            SetProcess(_samples.Count != 0);
            return;
        }

        _ribbon.SurfaceBegin(Mesh.PrimitiveType.TriangleStrip);
        for (int index = 0; index < _samples.Count; index++)
        {
            BladeSample sample = _samples[index];
            if (index == _samples.Count - 1 && _blade != null)
            {
                // Glue the head of the ribbon to the rendered blade between physics poses.
                Transform3D pose = _blade.GetGlobalTransformInterpolated();
                sample = sample with { Root = pose * _localBase, Tip = pose * _localTip };
            }

            float opacity = 1.0f - (_clock - sample.Time) / Lifetime;
            Color edge = sample.Finisher ? new Color(1.0f, 0.82f, 0.36f) : new Color(0.62f, 0.87f, 1.0f);
            _ribbon.SurfaceSetColor(new Color(edge, opacity * 0.05f));
            _ribbon.SurfaceAddVertex(sample.Root);
            _ribbon.SurfaceSetColor(new Color(edge, opacity * (sample.Finisher ? 0.82f : 0.61f)));
            _ribbon.SurfaceAddVertex(sample.Tip);
        }

        _ribbon.SurfaceEnd();
        Show();
    }

    private readonly record struct BladeSample(Vector3 Root, Vector3 Tip, float Time, bool Finisher);
}
