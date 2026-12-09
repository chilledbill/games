using System;
using System.Collections.Generic;
using System.IO;
using System.Text.Json;
using Godot;
using StratosKingdom.Combat;
using StratosKingdom.Core;

namespace StratosKingdom.Debug;

/// <summary>
/// Combat Lab panel (key G, Milestone 4): the aerial fixtures and the live aerial values
/// (<see cref="AerialTuning"/>): pursuit caps, the air swing hang, the air flinch and the launch
/// scale. Edits replace the world's rules (never the resource on disk); "Save Settings" keeps them
/// in user://aerial_tuning.json for the next launch. Every value is PROVISIONAL.
/// </summary>
public partial class AerialTuningPanel : PanelContainer
{
    private const string SavePath = "user://aerial_tuning.json";
    private readonly List<Action<AerialTuning>> _refresh = new();
    private CombatWorld _world = null!;
    private AerialTuning _defaults = new();
    private Label _status = null!;

    internal void Initialize(CombatWorld world, Action<int> selectLayout, bool loadSaved)
    {
        _world = world;
        _defaults = world.Resolver.Rules.AerialDefaults?.ToTuning() ?? new AerialTuning();
        SetAnchorsAndOffsetsPreset(LayoutPreset.RightWide);
        OffsetLeft = -380;
        OffsetRight = -12;
        OffsetTop = 12;
        OffsetBottom = -12;
        var margin = new MarginContainer();
        foreach (string side in new[] { "left", "top", "right", "bottom" })
        {
            margin.AddThemeConstantOverride($"margin_{side}", 12);
        }

        AddChild(margin);
        var content = new VBoxContainer();
        margin.AddChild(content);
        content.AddChild(new Label { Text = "Aerial combat (Milestone 4)" });

        // Long fixture names must not widen the panel past the screen edge.
        var layout = new OptionButton { FocusMode = FocusModeEnum.None, FitToLongestItem = false, ClipText = true };
        layout.AddItem("Milestone 4 fixture…");
        layout.SetItemDisabled(0, true);
        foreach (int index in CombatLab.Milestone4LayoutIndices)
        {
            layout.AddItem(CombatLab.Layouts[index].Name, index);
        }

        layout.Select(0);
        layout.ItemSelected += item =>
        {
            selectLayout(layout.GetItemId((int)item));
            layout.Select(0);
        };
        content.AddChild(layout);

        var actions = new HBoxContainer();
        content.AddChild(actions);
        var save = new Button { Text = "Save Settings", FocusMode = FocusModeEnum.None };
        save.Pressed += Save;
        actions.AddChild(save);
        var reset = new Button { Text = "Restore Defaults", FocusMode = FocusModeEnum.None };
        reset.Pressed += () => Apply(_defaults, refresh: true);
        actions.AddChild(reset);
        _status = new Label { TextOverrunBehavior = TextServer.OverrunBehavior.TrimEllipsis };
        content.AddChild(_status);

        var scroll = new ScrollContainer { SizeFlagsVertical = SizeFlags.ExpandFill, HorizontalScrollMode = ScrollContainer.ScrollMode.Disabled };
        content.AddChild(scroll);
        var rows = new VBoxContainer { SizeFlagsHorizontal = SizeFlags.ExpandFill };
        scroll.AddChild(rows);

        AddNumeric(rows, "Air pursuit: highest hop", "m",
            "Most an air attack hops up to bring its middle level with the target. 0 = no vertical pursuit.",
            0, AerialTuning.MaxRiseLimit, 0.01, t => t.AirPursuitMaxRise, (t, v) => t with { AirPursuitMaxRise = v });
        AddNumeric(rows, "Air pursuit: fastest chase", "m/s",
            "Planar chase speed cap of an air attack toward its target (decays by air drag; no homing).",
            0, AerialTuning.MaxSpeedLimit, 0.05, t => t.AirPursuitMaxSpeed, (t, v) => t with { AirPursuitMaxSpeed = v });
        AddNumeric(rows, "Jump attack: highest rise", "m",
            "Most the ground-to-air jump attack rises toward an elevated or launched target.",
            0, AerialTuning.MaxRiseLimit, 0.01, t => t.GroundToAirMaxRise, (t, v) => t with { GroundToAirMaxRise = v });
        AddNumeric(rows, "Jump attack: fastest chase", "m/s",
            "Planar speed cap of the ground-to-air jump attack.",
            0, AerialTuning.MaxSpeedLimit, 0.05, t => t.GroundToAirMaxSpeed, (t, v) => t with { GroundToAirMaxSpeed = v });
        AddNumeric(rows, "Air swing hang time", "×",
            "Scales each air attack's no-gravity window. 0 = air swings fall the whole time; 1 = authored.",
            0, AerialTuning.MaxScaleLimit, 0.01, t => t.HoverWindowScale, (t, v) => t with { HoverWindowScale = v });
        AddNumeric(rows, "Air flinch hop", "m",
            "Hop of a defender hit while airborne (KH2 reported: 50 units = 0.5 m). Keeps juggled targets up.",
            0, AerialTuning.MaxHopLimit, 0.01, t => t.AirFlinchHop, (t, v) => t with { AirFlinchHop = v });
        AddNumeric(rows, "Air flinch drift", "×",
            "Airborne defender's drift, units per tick per knockback unit (KH2 reported hit_back_to_jump 0.048).",
            0, AerialTuning.MaxDriftFactorLimit, 0.001, t => t.HitBackToJump, (t, v) => t with { HitBackToJump = v });
        AddNumeric(rows, "Launch height", "×",
            "Multiplies the up speed of every launch (Upper Slash, finishers). 1 = authored.",
            0, AerialTuning.MaxScaleLimit, 0.01, t => t.LaunchUpScale, (t, v) => t with { LaunchUpScale = v });

        if (loadSaved)
        {
            Load();
        }

        Refresh();
        Hide();
    }

    private AerialTuning Current => _world.Resolver.Rules.Aerial;

    private void AddNumeric(VBoxContainer rows, string label, string unit, string help, double min, double max, double step,
        Func<AerialTuning, float> read, Func<AerialTuning, float, AerialTuning> write)
    {
        var row = new NumericTuningRow(rows, label, unit, help, min, max, step,
            value => Apply(write(Current, value)),
            () => Apply(write(Current, read(_defaults)), refresh: true));
        _refresh.Add(tuning => row.Refresh(read(tuning)));
    }

    private void Refresh()
    {
        foreach (Action<AerialTuning> refresh in _refresh)
        {
            refresh(Current);
        }
    }

    /// <summary>Replaces the world's rules with a copy carrying the new aerial values (next attacks use them).</summary>
    private void Apply(AerialTuning tuning, bool refresh = false)
    {
        if (tuning == Current)
        {
            return;
        }

        _world.SetRules(_world.Resolver.Rules.CopyWith(aerial: tuning));
        if (refresh)
        {
            Refresh();
        }
    }

    private void Save()
    {
        string path = ProjectSettings.GlobalizePath(SavePath);
        string temporary = path + "." + Guid.NewGuid().ToString("N") + ".tmp";
        try
        {
            try
            {
                File.WriteAllText(temporary, JsonSerializer.Serialize(Current, new JsonSerializerOptions { WriteIndented = true }));
                File.Move(temporary, path, overwrite: true);
            }
            finally
            {
                File.Delete(temporary);
            }

            _status.Text = "Saved for the next launch.";
        }
        catch (Exception error) when (error is IOException or UnauthorizedAccessException)
        {
            _status.Text = "Could not save aerial settings.";
            GD.PushWarning($"[AerialTuningPanel] {error.Message}");
        }
    }

    private void Load()
    {
        string path = ProjectSettings.GlobalizePath(SavePath);
        if (!File.Exists(path))
        {
            return;
        }

        try
        {
            AerialTuning? saved = JsonSerializer.Deserialize<AerialTuning>(File.ReadAllText(path));
            if (saved != null)
            {
                Apply(saved.Clamped());
                _status.Text = "Loaded saved aerial settings.";
            }
        }
        catch (Exception error) when (error is IOException or JsonException or UnauthorizedAccessException)
        {
            _status.Text = "Saved aerial settings were unreadable; using defaults.";
            GD.PushWarning($"[AerialTuningPanel] {error.Message}");
        }
    }

    /// <summary>Test and automation hook: the same path the sliders take.</summary>
    internal void ApplyForTest(AerialTuning tuning) => Apply(tuning.Clamped(), refresh: true);
}
