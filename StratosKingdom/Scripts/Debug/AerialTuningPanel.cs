using System;
using System.Collections.Generic;
using System.IO;
using System.Text.Json;
using Godot;
using StratosKingdom.Combat;
using StratosKingdom.Core;

namespace StratosKingdom.Debug;

/// <summary>
/// Combat Lab panel (key G, Milestone 4): the aerial fixtures, the live aerial values
/// (<see cref="AerialTuning"/>: pursuit caps, the air swing hang, the air flinch, the launch scale)
/// and Upper Slash's activation window and action-button buffer (<see cref="ContextualActionTuning"/>,
/// D-029). Edits replace the world's rules (never the resource on disk); "Save Settings" keeps them in
/// user://aerial_tuning.json and user://upper_slash.json for the next launch. Every value is PROVISIONAL.
/// </summary>
public partial class AerialTuningPanel : PanelContainer
{
    private const string SavePath = "user://aerial_tuning.json";
    private const string ActionSavePath = "user://upper_slash.json";
    private readonly List<Action<AerialTuning>> _refresh = new();
    private readonly List<Action<ContextualActionTuning>> _actionRefresh = new();
    private ContextualActionTuning _actionDefaults = new();
    private CombatWorld _world = null!;
    private AerialTuning _defaults = new();
    private Label _status = null!;

    internal void Initialize(CombatWorld world, Action<int> selectLayout, bool loadSaved)
    {
        _world = world;
        _defaults = world.Resolver.Rules.AerialDefaults?.ToTuning() ?? new AerialTuning();
        CombatRules authored = world.Resolver.Rules;
        _actionDefaults = new ContextualActionTuning
        {
            UpperSlashWindowStart = authored.UpperSlashWindowStart,
            UpperSlashWindowEnd = authored.UpperSlashWindowEnd,
            ActionBufferTicks = authored.ActionBufferTicks,
        }.Clamped();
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
        content.AddChild(new Label { Text = "Aerial combat and Upper Slash" });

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
        reset.Pressed += () =>
        {
            Apply(_defaults, refresh: true);
            ApplyAction(_actionDefaults, refresh: true);
        };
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

        rows.AddChild(new HSeparator());
        rows.AddChild(new Label { Text = "Upper Slash (action button in a ground combo)" });
        AddActionNumeric(rows, "Activation window start", "ticks",
            "First local tick of the running ground swing at which the action button starts Upper Slash. Earlier presses wait in the buffer.",
            0, ContextualActionTuning.MaxTicks - 1, 1, a => a.UpperSlashWindowStart, (a, v) => a with { UpperSlashWindowStart = (int)v });
        AddActionNumeric(rows, "Activation window end", "ticks",
            "Local tick of the running ground swing at which the window closes (exclusive). A value past the swing's length keeps it open to the end.",
            1, ContextualActionTuning.MaxTicks, 1, a => a.UpperSlashWindowEnd, (a, v) => a with { UpperSlashWindowEnd = (int)v });
        AddActionNumeric(rows, "Action input buffer", "ticks",
            "How long an early action-button press waits for the window (actor ticks; hitstop does not use it up).",
            1, ContextualActionTuning.MaxTicks, 1, a => a.ActionBufferTicks, (a, v) => a with { ActionBufferTicks = (int)v });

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

    private ContextualActionTuning CurrentAction => _world.Resolver.Rules.Action;

    private void AddActionNumeric(VBoxContainer rows, string label, string unit, string help, double min, double max, double step,
        Func<ContextualActionTuning, int> read, Func<ContextualActionTuning, float, ContextualActionTuning> write)
    {
        var row = new NumericTuningRow(rows, label, unit, help, min, max, step,
            value => ApplyAction(write(CurrentAction, value), refresh: true),
            () => ApplyAction(write(CurrentAction, read(_actionDefaults)), refresh: true));
        _actionRefresh.Add(tuning => row.Refresh(read(tuning)));
    }

    private void Refresh()
    {
        foreach (Action<AerialTuning> refresh in _refresh)
        {
            refresh(Current);
        }

        foreach (Action<ContextualActionTuning> refresh in _actionRefresh)
        {
            refresh(CurrentAction);
        }
    }

    /// <summary>Upper Slash values: start/end keep a valid window (end > start); applies to the next press.</summary>
    private void ApplyAction(ContextualActionTuning tuning, bool refresh = false)
    {
        ContextualActionTuning clamped = tuning.Clamped();
        if (clamped != CurrentAction)
        {
            _world.SetRules(_world.Resolver.Rules.CopyWith(action: clamped));
        }

        if (refresh)
        {
            Refresh();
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
                string actionPath = ProjectSettings.GlobalizePath(ActionSavePath);
                File.WriteAllText(temporary, JsonSerializer.Serialize(CurrentAction, new JsonSerializerOptions { WriteIndented = true }));
                File.Move(temporary, actionPath, overwrite: true);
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
        LoadAerial();
        LoadAction();
    }

    private void LoadAction()
    {
        string path = ProjectSettings.GlobalizePath(ActionSavePath);
        if (!File.Exists(path))
        {
            return;
        }

        try
        {
            ContextualActionTuning? saved = JsonSerializer.Deserialize<ContextualActionTuning>(File.ReadAllText(path));
            if (saved != null)
            {
                ApplyAction(saved);
            }
        }
        catch (Exception error) when (error is IOException or JsonException or UnauthorizedAccessException)
        {
            _status.Text = "Saved Upper Slash settings were unreadable; using defaults.";
            GD.PushWarning($"[AerialTuningPanel] {error.Message}");
        }
    }

    private void LoadAerial()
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

    /// <summary>Test hook for the Upper Slash values (same path as the sliders).</summary>
    internal void ApplyActionForTest(ContextualActionTuning tuning) => ApplyAction(tuning, refresh: true);
}
