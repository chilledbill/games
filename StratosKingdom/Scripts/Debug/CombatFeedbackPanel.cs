using System;
using System.Collections.Generic;
using System.IO;
using System.Text.Json;
using Godot;
using StratosKingdom.Combat;
using StratosKingdom.Core;
using StratosKingdom.Presentation;

namespace StratosKingdom.Debug;

/// <summary>Live Combat Lab controls with a saved startup profile and portable JSON import/export.</summary>
public partial class CombatFeedbackPanel : PanelContainer
{
    private CombatFeedback _feedback = null!;
    private CombatWorld _world = null!;
    private CombatRules _defaultRules = null!;
    private Action _statusChanged = null!;
    private Label _message = null!;
    private CheckBox _hitstop = null!;
    private SliderRow _normalHitstop = null!;
    private SliderRow _finisherHitstop = null!;
    private FileDialog _fileDialog = null!;
    private readonly List<Action> _refreshControls = new();

    public void Initialize(CombatFeedback feedback, CombatWorld world, Action statusChanged, bool loadSaved)
    {
        _feedback = feedback;
        _world = world;
        _defaultRules = world.Resolver.Rules;
        _statusChanged = statusChanged;
        SetAnchorsAndOffsetsPreset(LayoutPreset.RightWide);
        OffsetLeft = -370;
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
        content.AddChild(new Label { Text = "Combat feedback" });
        var presets = new HBoxContainer();
        content.AddChild(presets);
        foreach (CombatFeedbackSettings.Preset preset in Enum.GetValues<CombatFeedbackSettings.Preset>())
        {
            AddButton(presets, preset.ToString(), () =>
            {
                ApplyFeedback(CombatFeedbackSettings.ForPreset(preset));
                ShowMessage($"{preset} preset applied.");
            });
        }

        var files = new GridContainer { Columns = 2 };
        content.AddChild(files);
        AddButton(files, "Save Settings", () => SaveProfile(CombatFeedbackProfile.DefaultPath, "Saved as startup settings."));
        AddButton(files, "Load Settings", () => LoadProfile(CombatFeedbackProfile.DefaultPath));
        AddButton(files, "Export JSON…", () => OpenFileDialog(export: true));
        AddButton(files, "Import JSON…", () => OpenFileDialog(export: false));
        AddButton(content, "Restore Defaults", RestoreDefaults);
        _message = new Label { TextOverrunBehavior = TextServer.OverrunBehavior.TrimEllipsis };
        content.AddChild(_message);

        var scroll = new ScrollContainer
        {
            Name = "FeedbackCategories",
            SizeFlagsVertical = SizeFlags.ExpandFill,
            HorizontalScrollMode = ScrollContainer.ScrollMode.Disabled,
        };
        content.AddChild(scroll);
        var rows = new VBoxContainer { SizeFlagsHorizontal = SizeFlags.ExpandFill };
        scroll.AddChild(rows);

        CombatFeedbackSettings settings = feedback.Settings;
        AddToggle(rows, "Feedback enabled (6)", () => settings.Enabled, value => settings.Enabled = value);
        string currentGroup = string.Empty;
        foreach (CombatFeedbackSettings.Slider slider in CombatFeedbackSettings.Sliders)
        {
            if (slider.Group != currentGroup)
            {
                currentGroup = slider.Group;
                AddCategory(rows, currentGroup);
                AddGroupToggle(rows, currentGroup, settings);
            }

            SliderRow row = AddSlider(rows, slider.Label, slider.Unit, slider.Min, slider.Max, slider.Step,
                value => { slider.Apply(settings, value); _feedback.ApplySettings(); });
            row.Control.Name = slider.Key;
            _refreshControls.Add(() => row.Refresh(slider.Read(settings)));
        }

        AddCategory(rows, "Hitstop (simulation)");
        _hitstop = new CheckBox { Text = "Hitstop enabled (3)", FocusMode = FocusModeEnum.None };
        _hitstop.Toggled += value => SetRules(_world.Resolver.Rules.CopyWith(hitstop: value));
        rows.AddChild(_hitstop);
        _normalHitstop = AddSlider(rows, "Normal hitstop", " ticks", 0, CombatRules.MaxLabHitstopTicks, 1,
            value => SetHitstopDuration((int)value, finisher: false));
        _normalHitstop.Control.Name = "NormalHitstopTicks";
        _finisherHitstop = AddSlider(rows, "Finisher hitstop", " ticks", 0, CombatRules.MaxLabHitstopTicks, 1,
            value => SetHitstopDuration((int)value, finisher: true));
        _finisherHitstop.Control.Name = "FinisherHitstopTicks";

        _fileDialog = new FileDialog
        {
            Access = FileDialog.AccessEnum.Filesystem,
            Filters = new[] { "*.json ; Combat feedback profiles" },
            UseNativeDialog = true,
        };
        _fileDialog.FileSelected += path =>
        {
            if (_fileDialog.FileMode == FileDialog.FileModeEnum.SaveFile)
            {
                SaveProfile(path, "Exported feedback profile.");
            }
            else
            {
                LoadProfile(path);
            }
        };
        AddChild(_fileDialog);

        RefreshControls();
        if (loadSaved && File.Exists(CombatFeedbackProfile.DefaultPath))
        {
            LoadProfile(CombatFeedbackProfile.DefaultPath);
        }

        Hide();
    }

    public void ToggleMaster()
    {
        _feedback.Settings.Enabled = !_feedback.Settings.Enabled;
        _feedback.ApplySettings();
        RefreshControls();
        _statusChanged();
    }

    public void SyncHitstop()
    {
        CombatRules rules = _world.Resolver.Rules;
        _hitstop.SetPressedNoSignal(rules.HitstopEnabled);
        // These are the authored values on the Lab's current ground attacks.
        _normalHitstop.Refresh(rules.HitstopOverrides.NormalTicks ?? Mathf.RoundToInt(3 * rules.HitstopScale));
        _finisherHitstop.Refresh(rules.HitstopOverrides.FinisherTicks ?? Mathf.RoundToInt(5 * rules.HitstopScale));
    }

    internal void ReloadCombatRules(CombatRules authoredRules)
    {
        CombatRules current = _world.Resolver.Rules;
        bool usingAuthored = current.HitstopEnabled == _defaultRules.HitstopEnabled
            && current.HitstopScale == _defaultRules.HitstopScale
            && current.HitstopOverrides == _defaultRules.HitstopOverrides;
        _defaultRules = authoredRules;
        SetRules(usingAuthored ? authoredRules : authoredRules.CopyWith(hitstop: current.HitstopEnabled,
            hitstopScale: current.HitstopScale, hitstopOverrides: current.HitstopOverrides));
        SyncHitstop();
    }

    private void SetHitstopDuration(int ticks, bool finisher)
    {
        CombatRules rules = _world.Resolver.Rules;
        CombatRules.HitstopDurations durations = rules.HitstopOverrides;
        durations = finisher ? durations with { FinisherTicks = ticks } : durations with { NormalTicks = ticks };
        SetRules(rules.CopyWith(hitstopOverrides: durations));
    }

    private void SetRules(CombatRules rules)
    {
        _world.SetRules(rules);
        _statusChanged();
    }

    private void ApplyFeedback(CombatFeedbackSettings settings)
    {
        // Keep the same instance so active trails and any readers see the changed values.
        _feedback.Settings.CopyFrom(settings);
        _feedback.ApplySettings();
        RefreshControls();
        _statusChanged();
    }

    private void RefreshControls()
    {
        foreach (Action refresh in _refreshControls)
        {
            refresh();
        }

        SyncHitstop();
    }

    private void RestoreDefaults()
    {
        SetRules(_world.Resolver.Rules.CopyWith(hitstop: _defaultRules.HitstopEnabled,
            hitstopScale: _defaultRules.HitstopScale, hitstopOverrides: _defaultRules.HitstopOverrides));
        ApplyFeedback(_feedback.Defaults ?? new CombatFeedbackSettings());
        ShowMessage("Project defaults restored. Save to keep them.");
    }

    private void OpenFileDialog(bool export)
    {
        _fileDialog.Title = export ? "Export combat feedback" : "Import combat feedback";
        _fileDialog.FileMode = export ? FileDialog.FileModeEnum.SaveFile : FileDialog.FileModeEnum.OpenFile;
        _fileDialog.CurrentDir = Path.GetDirectoryName(CombatFeedbackProfile.DefaultPath)!;
        if (export)
        {
            _fileDialog.CurrentFile = "combat_feedback.json";
        }

        _fileDialog.PopupCenteredRatio(0.65f);
    }

    private void SaveProfile(string path, string message)
    {
        try
        {
            CombatFeedbackProfile.Save(path, _feedback.Settings, _world.Resolver.Rules);
            ShowMessage(message, path);
        }
        catch (Exception error) when (error is IOException or UnauthorizedAccessException or ArgumentException)
        {
            ShowMessage("Could not save feedback settings.", error.Message);
        }
    }

    private void LoadProfile(string path)
    {
        try
        {
            var (settings, rules) = CombatFeedbackProfile.Load(path,
                _feedback.Defaults ?? new CombatFeedbackSettings(), _world.Resolver.Rules);
            SetRules(rules);
            ApplyFeedback(settings);
            ShowMessage($"Loaded {Path.GetFileName(path)}.", path);
        }
        catch (Exception error) when (error is IOException or InvalidDataException or UnauthorizedAccessException or JsonException or ArgumentException)
        {
            ShowMessage("Could not load feedback settings.", error.Message);
        }
    }

    private void ShowMessage(string text, string? details = null)
    {
        _message.Text = text;
        _message.TooltipText = details ?? text;
    }

    private static void AddButton(Container parent, string title, Action pressed)
    {
        var button = new Button { Text = title, SizeFlagsHorizontal = SizeFlags.ExpandFill, FocusMode = FocusModeEnum.None };
        button.Pressed += pressed;
        parent.AddChild(button);
    }

    private static void AddCategory(VBoxContainer rows, string title)
    {
        rows.AddChild(new HSeparator());
        var heading = new Label { Text = title };
        heading.AddThemeColorOverride("font_color", new Color(0.65f, 0.83f, 1.0f));
        rows.AddChild(heading);
    }

    private void AddGroupToggle(VBoxContainer rows, string group, CombatFeedbackSettings settings)
    {
        switch (group)
        {
            case "Hit sparks":
                AddToggle(rows, "Enabled", () => settings.HitSparks, value => settings.HitSparks = value);
                break;
            case "Sword trails":
                AddToggle(rows, "Enabled", () => settings.SwordTrails, value => settings.SwordTrails = value);
                break;
            case "Enemy flash":
                AddToggle(rows, "Enabled", () => settings.EnemyFlashes, value => settings.EnemyFlashes = value);
                break;
        }
    }

    private void AddToggle(VBoxContainer rows, string title, Func<bool> read, Action<bool> write)
    {
        var toggle = new CheckBox { Text = title, FocusMode = FocusModeEnum.None };
        toggle.Toggled += value =>
        {
            write(value);
            _feedback.ApplySettings();
            _statusChanged();
        };
        rows.AddChild(toggle);
        _refreshControls.Add(() => toggle.SetPressedNoSignal(read()));
    }

    private sealed record SliderRow(HSlider Control, Action<float> Refresh);

    private static SliderRow AddSlider(VBoxContainer rows, string title, string unit, float min, float max, float step,
        Action<float> changed)
    {
        var readout = new Label();
        var slider = new HSlider { MinValue = min, MaxValue = max, Step = step, FocusMode = FocusModeEnum.None };
        void UpdateText(double value) => readout.Text = unit == "%" ? $"{title}  {value:P0}" : $"{title}  {value:0.###}{unit}";
        slider.ValueChanged += value => { UpdateText(value); changed((float)value); };
        rows.AddChild(readout);
        rows.AddChild(slider);
        return new SliderRow(slider, value =>
        {
            slider.SetValueNoSignal(value);
            UpdateText(slider.Value);
        });
    }
}
