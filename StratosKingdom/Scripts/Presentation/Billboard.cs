using Godot;

namespace StratosKingdom.Presentation;

/// <summary>Turns a node to face the active camera every rendered frame (target reticles).</summary>
public partial class Billboard : Node3D
{
    [Export]
    public float SpinDegreesPerSecond { get; set; } = 90.0f;

    private float _spin;

    public override void _Ready()
    {
        // Rotated every rendered frame, so it must not be physics-interpolated.
        PhysicsInterpolationMode = PhysicsInterpolationModeEnum.Off;
    }

    public override void _Process(double delta)
    {
        if (!Visible)
        {
            return;
        }

        Camera3D? camera = GetViewport().GetCamera3D();
        if (camera == null)
        {
            return;
        }

        _spin = Mathf.Wrap(_spin + Mathf.DegToRad(SpinDegreesPerSecond) * (float)delta, 0.0f, Mathf.Tau);
        Vector3 toCamera = camera.GlobalPosition - GlobalPosition;
        if (toCamera.LengthSquared() < 1e-6f)
        {
            return;
        }

        // Face the camera, then spin around the view axis (cosmetic).
        LookAt(GlobalPosition - toCamera, Vector3.Up);
        RotateObjectLocal(Vector3.Forward, _spin);
    }
}
