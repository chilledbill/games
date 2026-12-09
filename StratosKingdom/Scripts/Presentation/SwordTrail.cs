using System.Collections.Generic;
using Godot;
using StratosKingdom.Abilities;

namespace StratosKingdom.Presentation;

/// <summary>World-space ribbon from successive pairs of posed blade endpoints.</summary>
public partial class SwordTrail : MeshInstance3D
{
    private readonly List<BladeSample> _samples = new();
    private readonly ImmediateMesh _ribbon = new();
    private float _clock;
    private Node3D? _blade;
    private Vector3 _localBase;
    private Vector3 _localTip;
    internal CombatFeedbackSettings Settings { get; init; } = null!;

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

    public void Sample(Node3D blade, Vector3 basePoint, Vector3 tipPoint, ExecutionId swing, bool finisher)
    {
        _blade = blade;
        _localBase = basePoint;
        _localTip = tipPoint;
        Transform3D pose = blade.GlobalTransform;
        Vector3 root = pose * basePoint;
        Vector3 tip = pose * tipPoint;
        if (_samples.Count > 0 && _samples[^1].Swing == swing && _samples[^1].Tip.DistanceSquaredTo(tip) < 0.00001f)
        {
            return;
        }

        if (_samples.Count == 240)
        {
            _samples.RemoveAt(0);
        }

        _samples.Add(new BladeSample(root, tip, _clock, swing, finisher));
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
        float lifetime = Settings.TrailLifetime;
        _samples.RemoveAll(sample => _clock - sample.Time >= lifetime);
        _ribbon.ClearSurfaces();
        if (_samples.Count < 2)
        {
            Hide();
            SetProcess(_samples.Count != 0);
            return;
        }

        bool drewRibbon = false;
        for (int start = 0; start < _samples.Count;)
        {
            int end = start + 1;
            while (end < _samples.Count && _samples[end].Swing == _samples[start].Swing)
            {
                end++;
            }

            float brightness = Settings.VisualScale(Settings.TrailBrightness, _samples[start].Finisher);
            if (end - start >= 2 && brightness > 0.0f)
            {
                _ribbon.SurfaceBegin(Mesh.PrimitiveType.TriangleStrip);
                for (int index = start; index < end; index++)
                {
                    AddEdge(index, lifetime, brightness);
                }

                _ribbon.SurfaceEnd();
                drewRibbon = true;
            }

            start = end;
        }

        Visible = drewRibbon;
    }

    private void AddEdge(int index, float lifetime, float brightness)
    {
        BladeSample sample = _samples[index];
        if (index == _samples.Count - 1 && _blade != null)
        {
            // Glue the head of the ribbon to the rendered blade between physics poses.
            Transform3D pose = _blade.GetGlobalTransformInterpolated();
            sample = sample with { Root = pose * _localBase, Tip = pose * _localTip };
        }

        float opacity = (1.0f - (_clock - sample.Time) / lifetime) * Settings.TrailOpacity;
        Color edge = sample.Finisher ? new Color(1.0f, 0.82f, 0.36f) : new Color(0.62f, 0.87f, 1.0f);
        edge = edge.Lerp(Colors.White, Mathf.Clamp((brightness - 1.0f) * 0.14f, 0.0f, 1.0f));
        _ribbon.SurfaceSetColor(new Color(edge, Mathf.Clamp(opacity * brightness * 0.08f, 0.0f, 1.0f)));
        _ribbon.SurfaceAddVertex(sample.Tip.Lerp(sample.Root, Settings.TrailWidth));
        _ribbon.SurfaceSetColor(new Color(edge, Mathf.Clamp(opacity * brightness, 0.0f, 1.0f)));
        _ribbon.SurfaceAddVertex(sample.Tip);
    }

    private readonly record struct BladeSample(Vector3 Root, Vector3 Tip, float Time, ExecutionId Swing, bool Finisher);
}
