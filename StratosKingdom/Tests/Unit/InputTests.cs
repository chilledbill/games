using System.Linq;
using System.Collections.Generic;
using Godot;
using StratosKingdom.InputSystem;
using StratosKingdom.Tests.Framework;

namespace StratosKingdom.Tests.Unit;

/// <summary>Input capture, edges and per-device routing (Master v2.1 §5, Runtime v0.2 §6).</summary>
public static class InputTests
{
    public static IEnumerable<UnitTestCase> All()
    {
        yield return new UnitTestCase("T12-a", "Press, hold and release become one edge each per tick", Edges);
        yield return new UnitTestCase("T12-b", "A tap shorter than one tick is still a press", SubTickTap);
        yield return new UnitTestCase("T12-c", "Events from another pad or a disabled keyboard are ignored", DeviceRouting);
        yield return new UnitTestCase("T12-d", "Key echo is not a new press; trigger axis drives the target modifier", EchoAndTrigger);
        yield return new UnitTestCase("T12-e", "Scripted source derives edges from held levels", ScriptedEdges);
        yield return new UnitTestCase("T12-g", "Input Monitor sampling is read-only: edges survive repeated sampling", MonitorSamplingIsReadOnly);
        yield return new UnitTestCase("T12-f", "Move stick: per-axis dead zone removes sideways drift, keeps diagonals", StickConditioning);
    }

    private static InputEventJoypadButton PadButton(int device, JoyButton button, bool pressed) =>
        new() { Device = device, ButtonIndex = button, Pressed = pressed };

    private static PlayerInputSource NewSource(int device = 0, bool keyboard = true)
    {
        return new PlayerInputSource { JoypadDevice = device, UsesKeyboardAndMouse = keyboard };
    }

    private static void Edges(TestContext t)
    {
        PlayerInputSource source = NewSource();
        source.HandleInputEvent(PadButton(0, JoyButton.B, true));
        InputFrame first = source.CaptureFrame(0);
        InputFrame second = source.CaptureFrame(1);
        source.HandleInputEvent(PadButton(0, JoyButton.B, false));
        InputFrame third = source.CaptureFrame(2);
        t.True(first.Jump.Pressed && first.Jump.Held, "B (Circle) = jump: pressed and held");
        t.True(!second.Jump.Pressed && second.Jump.Held, "held, not pressed again");
        t.True(third.Jump.Released && !third.Jump.Held, "released");
        t.False(first.Attack.Pressed, "attack untouched");
        source.Free();
    }

    private static void SubTickTap(TestContext t)
    {
        PlayerInputSource source = NewSource();
        source.HandleInputEvent(PadButton(0, JoyButton.A, true));
        source.HandleInputEvent(PadButton(0, JoyButton.A, false));
        InputFrame frame = source.CaptureFrame(0);
        t.True(frame.Attack.Pressed, "press kept");
        t.False(frame.Attack.Held, "not held");
        t.True(frame.Attack.Released, "release kept");
        t.False(source.CaptureFrame(1).Attack.Pressed, "consumed exactly once");
        source.Free();
    }

    private static void DeviceRouting(TestContext t)
    {
        PlayerInputSource padOnly = NewSource(device: 0, keyboard: false);
        padOnly.HandleInputEvent(PadButton(1, JoyButton.B, true));
        padOnly.HandleInputEvent(new InputEventKey { PhysicalKeycode = Key.Space, Pressed = true });
        t.False(padOnly.CaptureFrame(0).Jump.Pressed, "pad 1 and keyboard ignored by a pad-0-only player");

        PlayerInputSource secondPlayer = NewSource(device: 1, keyboard: false);
        secondPlayer.HandleInputEvent(PadButton(1, JoyButton.B, true));
        t.True(secondPlayer.CaptureFrame(0).Jump.Pressed, "pad 1 routed to the player that owns it");

        PlayerInputSource keyboardPlayer = NewSource(device: -1, keyboard: true);
        keyboardPlayer.HandleInputEvent(new InputEventKey { PhysicalKeycode = Key.Space, Pressed = true });
        t.True(keyboardPlayer.CaptureFrame(0).Jump.Pressed, "Space = jump on keyboard");
        padOnly.Free();
        secondPlayer.Free();
        keyboardPlayer.Free();
    }

    private static void EchoAndTrigger(TestContext t)
    {
        PlayerInputSource source = NewSource();
        source.HandleInputEvent(new InputEventKey { PhysicalKeycode = Key.J, Pressed = true });
        source.CaptureFrame(0);
        source.HandleInputEvent(new InputEventKey { PhysicalKeycode = Key.J, Pressed = true, Echo = true });
        t.False(source.CaptureFrame(1).Attack.Pressed, "echo is not a press");

        source.HandleInputEvent(new InputEventJoypadMotion { Device = 0, Axis = JoyAxis.TriggerRight, AxisValue = 0.9f });
        t.True(source.CaptureFrame(2).TargetModifierHeld, "RT held");
        source.HandleInputEvent(new InputEventJoypadMotion { Device = 0, Axis = JoyAxis.TriggerRight, AxisValue = 0.1f });
        t.False(source.CaptureFrame(3).TargetModifierHeld, "RT released");
        source.Free();
    }

    private static void StickConditioning(TestContext t)
    {
        const float deadZone = PlayerInputSource.DefaultMoveStickAxisDeadZone;
        foreach (float drift in new[] { -0.15f, -0.08f, 0.0f, 0.05f, 0.12f, 0.2f })
        {
            Vector2 forward = StickConditioner.Condition(new Vector2(drift, 0.99f), deadZone);
            t.Equal(0.0f, forward.X, $"sideways {drift} on a forward stick reads exactly 0");
            t.True(forward.Y > 0.98f, $"forward still full tilt ({forward.Y:0.000})");
        }

        t.Equal(Vector2.Zero, StickConditioner.Condition(new Vector2(0.12f, -0.15f), deadZone), "resting-stick drift reads as neutral");
        Vector2 diagonal = StickConditioner.Condition(new Vector2(0.7071f, 0.7071f), deadZone);
        t.Near(diagonal.X, diagonal.Y, 1e-6, "45 degree diagonal stays 45 degrees");
        t.Near(0.0, StickConditioner.Condition(new Vector2(0.2001f, 0), deadZone).X, 0.001, "continuous at the dead zone edge");
        t.Near(1.0, StickConditioner.Condition(new Vector2(1, 0), deadZone).X, 1e-6, "full tilt still reaches 1");
        t.True(StickConditioner.Condition(new Vector2(1, 1), deadZone).Length() <= 1.0f + 1e-6f, "clamped to length 1");
        t.True(StickConditioner.Condition(new Vector2(0.45f, 0.9f), deadZone).X > 0.25f, "a deliberate sideways tilt still steers");
    }

    private static void MonitorSamplingIsReadOnly(TestContext t)
    {
        PlayerInputSource source = NewSource();
        source.HandleInputEvent(PadButton(0, JoyButton.B, true));
        InputDeviceDiagnostics first = default;
        for (int sample = 0; sample < 5; sample++)
        {
            first = source.SampleDiagnostics();
        }

        t.True(first.HeldActions.Contains("jump"), "jump shown as held between ticks");
        t.Equal(1, first.PendingEdgeCount, "one press waiting for the next tick");
        t.Near(PlayerInputSource.DefaultMoveStickAxisDeadZone, first.MoveStickAxisDeadZone, 1e-6, "configured move dead zone reported");
        InputFrame frame = source.CaptureFrame(0);
        t.True(frame.Jump.Pressed && frame.Jump.Held, "the press still reaches the simulation after sampling");
        t.Equal(0, source.SampleDiagnostics().PendingEdgeCount, "edges consumed only by CaptureFrame");
        source.Free();
    }

    private static void ScriptedEdges(TestContext t)
    {
        var script = new ScriptedCommandSource(tick => new ScriptedPad { Jump = tick is 1 or 2 });
        InputFrame f0 = script.CaptureFrame(0);
        InputFrame f1 = script.CaptureFrame(1);
        InputFrame f2 = script.CaptureFrame(2);
        InputFrame f3 = script.CaptureFrame(3);
        t.False(f0.Jump.Held, "tick 0 idle");
        t.True(f1.Jump.Pressed && f1.Jump.Held, "tick 1 press");
        t.True(!f2.Jump.Pressed && f2.Jump.Held, "tick 2 hold");
        t.True(f3.Jump.Released && !f3.Jump.Held, "tick 3 release");
    }
}
