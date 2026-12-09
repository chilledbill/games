using System.Threading.Tasks;
using Godot;
using StratosKingdom.InputSystem;

namespace StratosKingdom.Tests.Framework;

/// <summary>
/// Development aid: loads the Combat Lab with a short scripted input (run, jump, lock on),
/// saves a few screenshots to user://screenshots and quits. Needs a real (or virtual) display,
/// not --headless. Usage: <c>godot --path . res://Tests/LabScreenshot.tscn</c>
/// </summary>
public partial class LabScreenshot : Node
{
    public override async void _Ready()
    {
        var harness = new IntegrationHarness(this);
        LabInstance lab = harness.LoadLab(tick => new ScriptedPad
        {
            Stick = tick is > 20 and < 70 ? new Vector2(0.5f, 1.0f) : Vector2.Zero,
            Jump = tick is >= 40 and < 60,
            LockOn = tick == 130,
        }, worldSpaceStick: false);
        if (lab.Lab.Ranges != null)
        {
            lab.Lab.Ranges.Visible = true;
        }

        DirAccess.MakeDirRecursiveAbsolute("user://screenshots");
        await harness.RunTicks(lab.World, 50);
        await Capture("01_jump");
        await harness.RunTicks(lab.World, 70);
        await Capture("02_soft_target");
        await harness.RunTicks(lab.World, 90);
        await Capture("03_lock_on");
        GetTree().Quit(0);
    }

    private async Task Capture(string name)
    {
        await ToSignal(RenderingServer.Singleton, RenderingServer.SignalName.FramePostDraw);
        Image image = GetViewport().GetTexture().GetImage();
        string path = $"user://screenshots/{name}.png";
        image.SavePng(path);
        GD.Print($"[Screenshot] {ProjectSettings.GlobalizePath(path)}");
    }
}
