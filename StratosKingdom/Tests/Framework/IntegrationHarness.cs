using System;
using System.Threading.Tasks;
using Godot;
using StratosKingdom.Characters;
using StratosKingdom.Core;
using StratosKingdom.Debug;
using StratosKingdom.InputSystem;

namespace StratosKingdom.Tests.Framework;

/// <summary>One loaded Combat Lab instance for an integration test.</summary>
public sealed class LabInstance
{
    public LabInstance(CombatLab lab)
    {
        Lab = lab;
        World = lab.World!;
        Context = lab.PlayerOne!;
        Player = lab.PlayerOne!.Pawn!;
    }

    public CombatLab Lab { get; }

    public CombatWorld World { get; }

    public PlayerContext Context { get; }

    public CombatActor Player { get; }

    public CombatActor Dummy(int index) => Lab.Dummies[index];
}

/// <summary>
/// Loads the real Combat Lab scene and advances real physics frames. Tests run with
/// <c>--fixed-fps</c>, so frames are simulated as fast as possible without real-time waits.
/// </summary>
public sealed class IntegrationHarness
{
    private const string LabScenePath = "res://Scenes/Lab/CombatLab.tscn";
    private readonly Node _host;

    public IntegrationHarness(Node host)
    {
        _host = host;
    }

    public SceneTree Tree => _host.GetTree();

    /// <summary>
    /// Instantiates the lab and installs a scripted command source before the first tick runs
    /// (AddChild runs every _Ready synchronously).
    /// </summary>
    public LabInstance LoadLab(Func<int, ScriptedPad>? script = null, bool worldSpaceStick = true, bool walkIn = false)
    {
        var scene = GD.Load<PackedScene>(LabScenePath);
        var lab = scene.Instantiate<CombatLab>();
        lab.LoadSavedFeedback = false;
        lab.LoadSavedSpawner = false;
        lab.LoadSavedBehavior = false;
        lab.LoadSavedAerial = false;
        lab.WalkInEnabled = walkIn;
        _host.AddChild(lab);
        var instance = new LabInstance(lab);
        instance.Context.SetCommandSource(new ScriptedCommandSource(script ?? (_ => default), worldSpaceStick));
        if (instance.Context.DeviceInput != null)
        {
            // Keep real devices from interfering with scripted tests.
            instance.Context.DeviceInput.SetProcessInput(false);
        }

        return instance;
    }

    public void SetScript(LabInstance instance, Func<int, ScriptedPad> script, bool worldSpaceStick = true)
    {
        instance.Context.SetCommandSource(new ScriptedCommandSource(script, worldSpaceStick));
    }

    /// <summary>Waits until the world has run <paramref name="ticks"/> more ticks.</summary>
    public async Task RunTicks(CombatWorld world, int ticks)
    {
        long target = world.TotalTicksRun + ticks;
        int guard = 0;
        while (world.TotalTicksRun < target)
        {
            await _host.ToSignal(Tree, SceneTree.SignalName.PhysicsFrame);
            guard++;
            if (guard > ticks * 4 + 240)
            {
                throw new TestAbortedException($"world did not advance {ticks} ticks (paused?)");
            }
        }
    }

    /// <summary>Waits for physics frames (used around pause and reset, which act at frame boundaries).</summary>
    public async Task RunFrames(int frames)
    {
        for (int index = 0; index < frames; index++)
        {
            await _host.ToSignal(Tree, SceneTree.SignalName.PhysicsFrame);
        }
    }

    public async Task Unload(LabInstance instance)
    {
        instance.Lab.QueueFree();
        await _host.ToSignal(Tree, SceneTree.SignalName.ProcessFrame);
        await _host.ToSignal(Tree, SceneTree.SignalName.PhysicsFrame);
    }
}
