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
