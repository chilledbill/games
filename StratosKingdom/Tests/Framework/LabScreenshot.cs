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
        if (lab.Lab.InputMonitor != null)
        {
            lab.Lab.InputMonitor.Visible = true;
            harness.SetScript(lab, tick => new ScriptedPad
            {
                Stick = new Vector2(0.4f, 0.8f),
                LookStick = new Vector2(-0.6f, 0.0f),
                Jump = tick is >= 5 and < 9,
                LockOn = tick == 12,
                TargetModifier = tick >= 14,
            }, worldSpaceStick: false);
            await harness.RunTicks(lab.World, 15);
            await Capture("04_input_monitor");
        }

        // Milestone 2: the 120 u combo fixture with hit/hurt volumes, full overlay and the
        // Input Monitor showing a buffered attack.
        lab.Lab.ApplyLayout(Debug.CombatLab.Fixture120LayoutIndex);
        await harness.RunFrames(2);
        if (lab.Lab.Hitboxes != null)
        {
            lab.Lab.Hitboxes.Visible = true;
        }

        if (lab.Lab.Ranges != null)
        {
            lab.Lab.Ranges.Visible = false;
        }

        lab.Lab.Overlay?.CycleMode();
        harness.SetScript(lab, tick => new ScriptedPad { Attack = tick < 70 && tick % 6 < 2 });
        lab.Lab.Overlay?.CycleMode();
        lab.Lab.Overlay?.CycleMode();
        await harness.RunTicks(lab.World, 9);
        await Capture("05_combo_first_hit");
        lab.Lab.Overlay?.CycleMode();
        await harness.RunTicks(lab.World, 49);
        await Capture("06_finisher_launch");

        // Milestone 3: crowd fixture, Slapshot equipped, abilities panel open.
        var loadout = new Combat.AbilityLoadout();
        loadout.SetEquipped(Combat.AbilityLoadout.Slapshot, true);
        lab.Player.Combo!.SetLoadout(loadout);
        lab.Lab.ApplyLayout(Debug.CombatLab.CrowdLayoutIndex);
        await harness.RunFrames(2);
        lab.Lab.ShowLoadoutPanel();
        harness.SetScript(lab, tick => new ScriptedPad { Attack = tick < 70 && tick % 6 < 2 });
        await harness.RunTicks(lab.World, 58);
        await Capture("07_crowd_finisher_abilities_panel");

        // Readability pass: overlay hidden, ability readout on its own, mid-finisher.
        lab.Lab.ApplyLayout(Debug.CombatLab.Fixture120LayoutIndex);
        await harness.RunFrames(2);
        for (int guard = 0; lab.Lab.Overlay != null && lab.Lab.Overlay.Mode != Debug.DebugOverlay.OverlayMode.Hidden && guard < 8; guard++)
        {
            lab.Lab.Overlay.CycleMode();
        }

        if (lab.Lab.Hitboxes != null)
        {
            lab.Lab.Hitboxes.Visible = false;
        }

        harness.SetScript(lab, tick => new ScriptedPad { Attack = tick < 70 && tick % 6 < 2 });
        await harness.RunTicks(lab.World, 61);
        await Capture("08_readout_finisher_spin");

        // Isolation test from the abilities panel: Slapshot repeated, rows skipped.
        lab.Player.Combo!.SetIsolation("slapshot");
        lab.Lab.ShowLoadoutPanel();
        harness.SetScript(lab, tick => new ScriptedPad { Attack = tick < 70 && tick % 6 < 2 });
        await harness.RunTicks(lab.World, 34);
        await Capture("09_isolation_test");
        lab.Player.Combo.SetIsolation(null);

        // Milestone 4: Upper Slash launch, jump pursuit and air combo, with the Input Monitor's aerial lines.
        var aerialLoadout = new Combat.AbilityLoadout();
        aerialLoadout.SetEquipped(Combat.AbilityLoadout.UpperSlash, true);
        lab.Player.Combo.SetLoadout(aerialLoadout);
        lab.Lab.ApplyLayout(Debug.CombatLab.LaunchLayoutIndex);
        await harness.RunFrames(2);
        lab.Lab.HideLabPanels();
        if (lab.Lab.InputMonitor != null)
        {
            lab.Lab.InputMonitor.Visible = true;
        }
        harness.SetScript(lab, tick => new ScriptedPad
        {
            Attack = tick < 4 || (tick is >= 40 and < 140 && tick % 6 < 2),
            Action = tick is >= 20 and < 24,
        });
        await harness.RunTicks(lab.World, 66);
        await Capture("10_air_combo_after_launch");
        await harness.RunTicks(lab.World, 24);
        await Capture("11_air_finisher");

        // Aerial panel over the heights fixture.
        if (lab.Lab.InputMonitor != null)
        {
            lab.Lab.InputMonitor.Visible = false;
        }

        lab.Lab.ApplyLayout(Debug.CombatLab.HeightsLayoutIndex);
        await harness.RunFrames(2);
        harness.SetScript(lab, _ => default);
        await harness.RunTicks(lab.World, 20);
        lab.Lab.ShowAerialPanel();
        await harness.RunFrames(3);
        await Capture("12_heights_aerial_panel");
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
