using Godot;

namespace StratosKingdom.InputSystem;

/// <summary>
/// Semantic input action names defined in project.godot (Project Settings → Input Map).
/// Gameplay code binds to these names, never to physical buttons.
/// </summary>
public static class InputActionNames
{
    public static readonly StringName MoveLeft = "move_left";
    public static readonly StringName MoveRight = "move_right";
    public static readonly StringName MoveForward = "move_forward";
    public static readonly StringName MoveBack = "move_back";
    public static readonly StringName WalkModifier = "walk_modifier";

    public static readonly StringName CameraLeft = "camera_left";
    public static readonly StringName CameraRight = "camera_right";
    public static readonly StringName CameraZoomIn = "camera_zoom_in";
    public static readonly StringName CameraZoomOut = "camera_zoom_out";

    public static readonly StringName Attack = "attack";
    public static readonly StringName Jump = "jump";
    public static readonly StringName Action = "action";
    public static readonly StringName Reaction = "reaction";
    public static readonly StringName LockOn = "lock_on";
    public static readonly StringName TargetModifier = "target_modifier";
    public static readonly StringName TargetSwitchLeft = "target_switch_left";
    public static readonly StringName TargetSwitchRight = "target_switch_right";
    public static readonly StringName CameraReset = "camera_reset";

    public static readonly StringName LabReset = "lab_reset";
    public static readonly StringName LabPause = "lab_pause";
    public static readonly StringName LabStep = "lab_step";
    public static readonly StringName LabDefeatTarget = "lab_defeat_target";
    public static readonly StringName LabSlowMotion = "lab_slow_motion";
}
