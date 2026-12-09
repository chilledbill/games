using Godot;
using StratosKingdom.Characters;
using StratosKingdom.Core;
using StratosKingdom.InputSystem;

namespace StratosKingdom.Camera;

/// <summary>
/// Presentation wrapper around <see cref="Kh2CameraModel"/> for one player. The model is
/// stepped once per simulation tick (phase 7, after bodies moved) so camera behavior and the
/// camera yaw used for movement input do not depend on frame rate. Rendering interpolates the
/// last two tick results in <see cref="_Process"/>. The camera is not a combat authority.
/// </summary>
public partial class CameraRig : Node3D
{
    private Vector3 _previousEye;
    private Vector3 _previousLook;
    private Vector3 _currentEye;
    private Vector3 _currentLook;
    private CombatActor? _subject;

    [Export]
    public Camera3D? Camera { get; set; }

    [Export]
    public CameraParameters? Parameters { get; set; }

    public Kh2CameraModel? Model { get; private set; }

    public bool AutoSwingBehind
    {
        get => Parameters?.AutoSwingBehind ?? true;
        set
        {
            if (Parameters != null)
            {
                Parameters.AutoSwingBehind = value;
            }
        }
    }

    public override void _Ready()
    {
        // Runs before CombatWorld in each physics frame, so "previous" is captured before the
        // world tick updates "current".
        ProcessPhysicsPriority = -100;
        PhysicsInterpolationMode = PhysicsInterpolationModeEnum.Off;
        if (Camera != null)
        {
            Camera.PhysicsInterpolationMode = PhysicsInterpolationModeEnum.Off;
        }
    }

    public void Initialize(CombatActor subject)
    {
        _subject = subject;
        if (Parameters == null)
        {
            GD.PushError("[CameraRig] No CameraParameters assigned; using code defaults.");
            Parameters = new CameraParameters();
        }

        Model = new Kh2CameraModel(Parameters, BuildSubject(subject));
        if (Camera != null)
        {
            Camera.Fov = Model.VerticalFovDegrees;
            Camera.KeepAspect = Camera3D.KeepAspectEnum.Height;
            Camera.Near = 0.05f;
            Camera.Far = 200.0f;
        }

        SnapToModel();
    }

    /// <summary>Planar view direction of the last tick, used to make the move stick camera-relative.</summary>
    public Vector2 LogicalViewForward => Model?.PlanarViewForward ?? new Vector2(0.0f, -1.0f);

    public override void _PhysicsProcess(double delta)
    {
        _previousEye = _currentEye;
        _previousLook = _currentLook;
    }

    /// <summary>Phase 7: one camera tick.</summary>
    public void TickCamera(in InputFrame input, Vector3? lockCameraPoint)
    {
        if (Model == null || _subject == null)
        {
            return;
        }

        // R2 held turns the right stick into target switching; the camera ignores it then.
        Vector2 look = input.TargetModifierHeld ? Vector2.Zero : input.LookStick;
        var controls = new CameraControls(input.MoveStick, look, input.CameraReset.Pressed, AutoSwingBehind);
        Model.Tick(BuildSubject(_subject), controls, lockCameraPoint, QueryWall);
        _currentEye = Model.Eye;
        _currentLook = Model.LookPoint;
    }

    /// <summary>Reset: hard cut behind the subject.</summary>
    public void SnapBehindSubject()
    {
        if (Model == null || _subject == null)
        {
            return;
        }

        Model.SnapBehind(BuildSubject(_subject));
        SnapToModel();
    }

    public override void _Process(double delta)
    {
        if (Camera == null || Model == null)
        {
            return;
        }

        float alpha = (float)Engine.GetPhysicsInterpolationFraction();
        Vector3 eye = _previousEye.Lerp(_currentEye, alpha);
        Vector3 look = _previousLook.Lerp(_currentLook, alpha);
        if (eye.DistanceSquaredTo(look) < 1e-6f)
        {
            return;
        }

        Camera.LookAtFromPosition(eye, look, Vector3.Up);
    }

    private void SnapToModel()
    {
        if (Model == null)
        {
            return;
        }

        _currentEye = Model.Eye;
        _currentLook = Model.LookPoint;
        _previousEye = _currentEye;
        _previousLook = _currentLook;
        if (Camera != null && _currentEye.DistanceSquaredTo(_currentLook) > 1e-6f)
        {
            Camera.LookAtFromPosition(_currentEye, _currentLook, Vector3.Up);
        }
    }

    private static CameraSubject BuildSubject(CombatActor subject)
    {
        float runSpeedUnits = subject.Movement?.Parameters?.RunSpeedUnitsPerTick ?? 8.0f;
        return new CameraSubject(subject.GlobalPosition, subject.FacingYaw, runSpeedUnits);
    }

    // Reused every tick (no per-tick allocation); the exclude list follows the subject.
    private readonly PhysicsRayQueryParameters3D _wallRay = new() { CollisionMask = CollisionLayers.CameraObstruction };
    private Rid _wallRayExcluded;

    private (Vector3 Position, Vector3 Normal)? QueryWall(Vector3 from, Vector3 to)
    {
        if (_subject == null)
        {
            return null;
        }

        Rid subjectRid = _subject.GetRid();
        if (_wallRayExcluded != subjectRid)
        {
            _wallRay.Exclude = new Godot.Collections.Array<Rid> { subjectRid };
            _wallRayExcluded = subjectRid;
        }

        _wallRay.From = from;
        _wallRay.To = to;
        Godot.Collections.Dictionary hit = _subject.GetWorld3D().DirectSpaceState.IntersectRay(_wallRay);
        if (hit.Count == 0)
        {
            return null;
        }

        return ((Vector3)hit["position"], (Vector3)hit["normal"]);
    }
}
