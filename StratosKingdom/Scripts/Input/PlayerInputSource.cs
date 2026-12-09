using System.Collections.Generic;
using Godot;

namespace StratosKingdom.InputSystem;

/// <summary>
/// Per-player device input. Captures press/release edges in <see cref="_Input"/> as they arrive
/// (render rate) and hands them to the simulation once per tick in <see cref="CaptureFrame"/>.
///
/// Device routing: Godot's global <c>Input.IsActionPressed</c> merges every device, which
/// would break future local co-op. This source therefore tracks its own held state from the
/// events of its assigned joypad (<see cref="JoypadDevice"/>) and, optionally, the keyboard and
/// mouse. Analog sticks are read per device with <see cref="Input.GetJoyAxis"/>.
/// </summary>
public partial class PlayerInputSource : Node, ICommandSource
{
    /// <summary>Buttons tracked from events. Order is the array index.</summary>
    private enum TrackedAction
    {
        Attack,
        Jump,
        Action,
        Reaction,
        LockOn,
        CameraReset,
        TargetModifier,
        TargetSwitchLeft,
        TargetSwitchRight,

        // Keyboard-only analog substitutes (pads use the raw stick axes instead).
        MoveLeft,
        MoveRight,
        MoveForward,
        MoveBack,
        WalkModifier,
        CameraLeft,
        CameraRight,
        CameraZoomIn,
        CameraZoomOut,
    }

    private const int TrackedActionCount = (int)TrackedAction.CameraZoomOut + 1;
    private const TrackedAction FirstKeyboardOnlyAction = TrackedAction.MoveLeft;

    private static readonly StringName[] ActionNames =
    {
        InputActionNames.Attack,
        InputActionNames.Jump,
        InputActionNames.Action,
        InputActionNames.Reaction,
        InputActionNames.LockOn,
        InputActionNames.CameraReset,
        InputActionNames.TargetModifier,
        InputActionNames.TargetSwitchLeft,
        InputActionNames.TargetSwitchRight,
        InputActionNames.MoveLeft,
        InputActionNames.MoveRight,
        InputActionNames.MoveForward,
        InputActionNames.MoveBack,
        InputActionNames.WalkModifier,
        InputActionNames.CameraLeft,
        InputActionNames.CameraRight,
        InputActionNames.CameraZoomIn,
        InputActionNames.CameraZoomOut,
    };

    private readonly bool[] _heldByKeyboard = new bool[TrackedActionCount];
    private readonly bool[] _heldByJoypad = new bool[TrackedActionCount];
    private readonly bool[] _pressedSinceLastTick = new bool[TrackedActionCount];
    private readonly bool[] _releasedSinceLastTick = new bool[TrackedActionCount];

    /// <summary>Joypad device index routed to this player; -1 for none.</summary>
    [Export]
    public int JoypadDevice { get; set; } = 0;

    /// <summary>Whether keyboard and mouse events belong to this player (development input).</summary>
    [Export]
    public bool UsesKeyboardAndMouse { get; set; } = true;

    /// <summary>
    /// Per-axis dead zone for the move (left) stick, removed and rescaled like the KH engine's
    /// pad step (see <see cref="StickConditioner"/>). Makes a stick held straight forward read
    /// exactly straight despite sideways noise or drift. PROVISIONAL 0.2; the documented KH1 PC
    /// value is 0.47 (<see cref="StickConditioner.KhPcAxisDeadZone"/>).
    /// </summary>
    [Export(PropertyHint.Range, "0,0.6,0.01")]
    public float MoveStickAxisDeadZone { get; set; } = DefaultMoveStickAxisDeadZone;

    /// <summary>PROVISIONAL default for <see cref="MoveStickAxisDeadZone"/> (also used by tests).</summary>
    public const float DefaultMoveStickAxisDeadZone = 0.2f;

    /// <summary>
    /// Radial dead zone for the camera (right) stick, only to hide pad drift. The camera applies
    /// KH2's own half-tilt rule per axis on top (Kh2CameraModel). PROVISIONAL.
    /// </summary>
    [Export(PropertyHint.Range, "0,0.5,0.01")]
    public float LookStickHardwareDeadZone { get; set; } = 0.15f;

    /// <summary>Tilt produced by WASD while the walk modifier (Shift) is held. Below the run threshold.</summary>
    [Export(PropertyHint.Range, "0.11,0.49,0.01")]
    public float KeyboardWalkTilt { get; set; } = 0.4f;

    public override void _Ready()
    {
        Input.JoyConnectionChanged += OnJoyConnectionChanged;
    }

    public override void _ExitTree()
    {
        Input.JoyConnectionChanged -= OnJoyConnectionChanged;
    }

    private readonly HashSet<MouseButton> _uiMouseButtons = new();

    /// <summary>Optional screen-space UI filter. A click stays with whoever received its press.</summary>
    public System.Func<Vector2, bool>? IgnoreMousePressAt { get; set; }

    public override void _Input(InputEvent inputEvent)
    {
        if (inputEvent is InputEventMouseButton mouse)
        {
            if (mouse.Pressed && IgnoreMousePressAt?.Invoke(mouse.Position) == true)
            {
                _uiMouseButtons.Add(mouse.ButtonIndex);
                return;
            }

            if (!mouse.Pressed && _uiMouseButtons.Remove(mouse.ButtonIndex))
            {
                return;
            }

            // A fresh gameplay press supersedes a UI press if focus was lost before release.
            _uiMouseButtons.Remove(mouse.ButtonIndex);
        }

        HandleInputEvent(inputEvent);
    }

    /// <summary>
    /// Records edges for one input event. Public so tests can inject events without a window.
    /// </summary>
    public void HandleInputEvent(InputEvent inputEvent)
    {
        bool isJoypadEvent = inputEvent is InputEventJoypadButton or InputEventJoypadMotion;
        bool isKeyboardOrMouseEvent = inputEvent is InputEventKey or InputEventMouseButton;

        if (isJoypadEvent && (JoypadDevice < 0 || inputEvent.Device != JoypadDevice))
        {
            return;
        }

        if (isKeyboardOrMouseEvent && !UsesKeyboardAndMouse)
        {
            return;
        }

        if (!isJoypadEvent && !isKeyboardOrMouseEvent)
        {
            return;
        }

        if (inputEvent is InputEventKey { Echo: true })
        {
            return;
        }

        bool[] heldByThisDevice = isJoypadEvent ? _heldByJoypad : _heldByKeyboard;
        for (int index = 0; index < TrackedActionCount; index++)
        {
            // Pads drive movement and camera from the raw stick axes, not from these actions.
            if (isJoypadEvent && index >= (int)FirstKeyboardOnlyAction)
            {
                continue;
            }

            StringName actionName = ActionNames[index];
            if (!inputEvent.IsAction(actionName))
            {
                continue;
            }

            bool isDown = inputEvent.IsActionPressed(actionName);
            bool wasHeld = heldByThisDevice[index];
            if (isDown && !wasHeld)
            {
                heldByThisDevice[index] = true;
                _pressedSinceLastTick[index] = true;
            }
            else if (!isDown && wasHeld)
            {
                heldByThisDevice[index] = false;
                _releasedSinceLastTick[index] = true;
            }
        }
    }

    public InputFrame CaptureFrame(int worldTick)
    {
        var frame = new InputFrame
        {
            MoveStick = ReadMoveStick(),
            LookStick = ReadLookStick(),
            Attack = TakeButton(TrackedAction.Attack),
            Jump = TakeButton(TrackedAction.Jump),
            Action = TakeButton(TrackedAction.Action),
            Reaction = TakeButton(TrackedAction.Reaction),
            LockOn = TakeButton(TrackedAction.LockOn),
            CameraReset = TakeButton(TrackedAction.CameraReset),
            TargetModifierHeld = IsHeld(TrackedAction.TargetModifier),
            TargetSwitchLeft = TakeButton(TrackedAction.TargetSwitchLeft),
            TargetSwitchRight = TakeButton(TrackedAction.TargetSwitchRight),
        };

        // Edges of keyboard-only analog substitutes are not used; forget them each tick.
        for (int index = (int)FirstKeyboardOnlyAction; index < TrackedActionCount; index++)
        {
            _pressedSinceLastTick[index] = false;
            _releasedSinceLastTick[index] = false;
        }

        _pressedSinceLastTick[(int)TrackedAction.TargetModifier] = false;
        _releasedSinceLastTick[(int)TrackedAction.TargetModifier] = false;
        return frame;
    }

    /// <summary>
    /// Read-only view for the Combat Lab Input Monitor. Samples the device through the same
    /// stick functions <see cref="CaptureFrame"/> uses, but consumes no edges and changes no
    /// state, so calling it any number of times (at render rate, while paused) cannot affect
    /// gameplay.
    /// </summary>
    public InputDeviceDiagnostics SampleDiagnostics()
    {
        bool hasPad = JoypadDevice >= 0;
        bool padConnected = hasPad && Input.GetConnectedJoypads().Contains(JoypadDevice);
        var held = new List<string>();
        for (int index = 0; index < TrackedActionCount; index++)
        {
            if (_heldByKeyboard[index] || _heldByJoypad[index])
            {
                held.Add(ActionNames[index].ToString());
            }
        }

        int pendingEdges = 0;
        for (int index = 0; index < TrackedActionCount; index++)
        {
            pendingEdges += (_pressedSinceLastTick[index] ? 1 : 0) + (_releasedSinceLastTick[index] ? 1 : 0);
        }

        return new InputDeviceDiagnostics
        {
            JoypadDevice = JoypadDevice,
            JoypadName = hasPad ? Input.GetJoyName(JoypadDevice) : string.Empty,
            JoypadConnected = padConnected,
            UsesKeyboardAndMouse = UsesKeyboardAndMouse,
            RawMoveStick = ReadRawLeftStick(),
            FilteredMoveStick = ReadMoveStick(),
            RawLookStick = ReadRawRightStick(),
            FilteredLookStick = ReadLookStick(),
            LeftTrigger = hasPad ? Input.GetJoyAxis(JoypadDevice, JoyAxis.TriggerLeft) : 0.0f,
            RightTrigger = hasPad ? Input.GetJoyAxis(JoypadDevice, JoyAxis.TriggerRight) : 0.0f,
            MoveStickAxisDeadZone = MoveStickAxisDeadZone,
            LookStickRadialDeadZone = LookStickHardwareDeadZone,
            TriggerActionDeadZone = InputMap.HasAction(InputActionNames.TargetModifier) ? InputMap.ActionGetDeadzone(InputActionNames.TargetModifier) : 0.5f,
            HeldActions = held,
            PendingEdgeCount = pendingEdges,
        };
    }

    public void ClearPendingInput()
    {
        for (int index = 0; index < TrackedActionCount; index++)
        {
            _heldByKeyboard[index] = false;
            _heldByJoypad[index] = false;
            _pressedSinceLastTick[index] = false;
            _releasedSinceLastTick[index] = false;
        }
    }

    public string Describe()
    {
        string pad = JoypadDevice >= 0 ? $"pad {JoypadDevice} ({Input.GetJoyName(JoypadDevice)})" : "no pad";
        return UsesKeyboardAndMouse ? $"{pad} + keyboard" : pad;
    }

    private ButtonState TakeButton(TrackedAction action)
    {
        int index = (int)action;
        var state = new ButtonState(_pressedSinceLastTick[index], IsHeld(action), _releasedSinceLastTick[index]);
        _pressedSinceLastTick[index] = false;
        _releasedSinceLastTick[index] = false;
        return state;
    }

    private bool IsHeld(TrackedAction action)
    {
        int index = (int)action;
        return _heldByKeyboard[index] || _heldByJoypad[index];
    }

    private Vector2 ReadMoveStick()
    {
        var keyboard = new Vector2(
            Axis(TrackedAction.MoveLeft, TrackedAction.MoveRight),
            Axis(TrackedAction.MoveBack, TrackedAction.MoveForward));
        if (keyboard != Vector2.Zero)
        {
            float tilt = IsHeld(TrackedAction.WalkModifier) ? KeyboardWalkTilt : 1.0f;
            return keyboard.Normalized() * tilt;
        }

        if (JoypadDevice < 0)
        {
            return Vector2.Zero;
        }

        return StickConditioner.Condition(ReadRawLeftStick(), MoveStickAxisDeadZone);
    }

    private Vector2 ReadLookStick()
    {
        var keyboard = new Vector2(
            Axis(TrackedAction.CameraLeft, TrackedAction.CameraRight),
            Axis(TrackedAction.CameraZoomOut, TrackedAction.CameraZoomIn));
        if (keyboard != Vector2.Zero)
        {
            return keyboard;
        }

        if (JoypadDevice < 0)
        {
            return Vector2.Zero;
        }

        return ApplyRadialDeadZone(ReadRawRightStick(), LookStickHardwareDeadZone);
    }

    /// <summary>Raw left stick of the assigned pad in gameplay stick space (+Y = forward). Zero without a pad.</summary>
    private Vector2 ReadRawLeftStick()
    {
        if (JoypadDevice < 0)
        {
            return Vector2.Zero;
        }

        // Godot's stick Y axis points down; gameplay stick space uses +Y = forward.
        return new Vector2(
            Input.GetJoyAxis(JoypadDevice, JoyAxis.LeftX),
            -Input.GetJoyAxis(JoypadDevice, JoyAxis.LeftY));
    }

    /// <summary>Raw right stick: X right, +Y = pushed up (KH2: pushing up zooms the camera in).</summary>
    private Vector2 ReadRawRightStick()
    {
        if (JoypadDevice < 0)
        {
            return Vector2.Zero;
        }

        return new Vector2(
            Input.GetJoyAxis(JoypadDevice, JoyAxis.RightX),
            -Input.GetJoyAxis(JoypadDevice, JoyAxis.RightY));
    }

    private float Axis(TrackedAction negative, TrackedAction positive)
    {
        float value = 0.0f;
        if (IsHeld(negative))
        {
            value -= 1.0f;
        }

        if (IsHeld(positive))
        {
            value += 1.0f;
        }

        return value;
    }

    private static Vector2 ApplyRadialDeadZone(Vector2 raw, float deadZone)
    {
        float magnitude = raw.Length();
        if (magnitude < deadZone)
        {
            return Vector2.Zero;
        }

        // No rescaling: the camera's half-tilt threshold is defined on the real tilt.
        return magnitude > 1.0f ? raw / magnitude : raw;
    }

    private void OnJoyConnectionChanged(long device, bool connected)
    {
        if (device != JoypadDevice)
        {
            return;
        }

        // Runtime v0.2 §6: on disconnect, clear held inputs for the affected slot.
        for (int index = 0; index < TrackedActionCount; index++)
        {
            if (_heldByJoypad[index])
            {
                _heldByJoypad[index] = false;
                _releasedSinceLastTick[index] = true;
            }
        }

        GD.Print($"[Input] Joypad {device} {(connected ? "connected" : "disconnected")}: {Input.GetJoyName((int)device)}");
    }
}
