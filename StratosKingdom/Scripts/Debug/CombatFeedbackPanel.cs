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
    private NumericTuningRow _normalHitstop = null!;
    private NumericTuningRow _finisherHitstop = null!;
    private FileDialog _fileDialog = null!;
    private bool _editingPlayerHits;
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
                CombatFeedbackSettings target = _editingPlayerHits ? _feedback.PlayerHits : _feedback.Settings;
                target.CopyFrom(CombatFeedbackSettings.ForPreset(preset));
                ApplyFeedback();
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

        var profileSelect = new OptionButton { Name = "ImpactProfileSelector", FocusMode = FocusModeEnum.None };
        profileSelect.AddItem("Hits on Enemies & Sword Effects");
        profileSelect.AddItem("Hits on Player");
        content.AddChild(profileSelect);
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
        var enemyRows = new VBoxContainer();
        var playerRows = new VBoxContainer { Visible = false };
        rows.AddChild(enemyRows);
        rows.AddChild(playerRows);
        BuildImpactRows(enemyRows, settings, playerHits: false);
        AddToggle(playerRows, "Player hit effects enabled", () => feedback.PlayerHits.Enabled,
            value => feedback.PlayerHits.Enabled = value);
        BuildImpactRows(playerRows, feedback.PlayerHits, playerHits: true);
        profileSelect.ItemSelected += index =>
        {
            _editingPlayerHits = index == 1;
            enemyRows.Visible = !_editingPlayerHits;
            playerRows.Visible = _editingPlayerHits;
            scroll.ScrollVertical = 0;
        };

        AddCategory(rows, "Hitstop (simulation)");
        _hitstop = new CheckBox { Text = "Hitstop enabled (3)", FocusMode = FocusModeEnum.None };
        _hitstop.Toggled += value => SetRules(_world.Resolver.Rules.CopyWith(hitstop: value));
        rows.AddChild(_hitstop);
        const string hitstopHelp = "Freeze duration in 60 Hz ticks after an effective hit. Enable hitstop above to use it.";
        _normalHitstop = new NumericTuningRow(rows, "Normal hitstop", "ticks", hitstopHelp, 0, CombatRules.MaxLabHitstopTicks, 1,
            value => SetHitstopDuration((int)value, finisher: false),
            () => SetHitstopDuration(_defaultRules.HitstopOverrides.NormalTicks, finisher: false));
        _normalHitstop.Control.Name = "NormalHitstopTicks";
        _finisherHitstop = new NumericTuningRow(rows, "Finisher hitstop", "ticks", hitstopHelp, 0, CombatRules.MaxLabHitstopTicks, 1,
            value => SetHitstopDuration((int)value, finisher: true),
            () => SetHitstopDuration(_defaultRules.HitstopOverrides.FinisherTicks, finisher: true));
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

    private void SetHitstopDuration(int? ticks, bool finisher)
    {
        CombatRules rules = _world.Resolver.Rules;
        CombatRules.HitstopDurations durations = rules.HitstopOverrides;
        durations = finisher ? durations with { FinisherTicks = ticks } : durations with { NormalTicks = ticks };
        SetRules(rules.CopyWith(hitstopOverrides: durations));
        SyncHitstop();
    }

    private void BuildImpactRows(VBoxContainer rows, CombatFeedbackSettings settings, bool playerHits)
    {
        string currentGroup = string.Empty;
        foreach (CombatFeedbackSettings.Slider slider in CombatFeedbackSettings.Sliders)
        {
            if (playerHits && (slider.Group == "Sword trails" || slider.Key == nameof(CombatFeedbackSettings.WhooshVolume)))
            {
                continue;
            }

            if (slider.Group != currentGroup)
            {
                currentGroup = slider.Group;
                AddCategory(rows, playerHits && currentGroup == "Enemy flash" ? "Player flash" : currentGroup);
                AddGroupToggle(rows, currentGroup, settings);
            }

            var row = new NumericTuningRow(rows, slider.Label, slider.Unit, slider.Help, slider.Min, slider.Max, slider.Step,
                value => { slider.Apply(settings, value); _feedback.ApplySettings(); },
                () =>
                {
                    CombatFeedbackSettings? defaults = playerHits ? _feedback.PlayerHitDefaults : _feedback.Defaults;
                    slider.Apply(settings, slider.Read(defaults ?? new CombatFeedbackSettings()));
                    ApplyFeedback();
                });
            row.Control.Name = playerHits ? $"PlayerHit{slider.Key}" : slider.Key;
            _refreshControls.Add(() => row.Refresh(slider.Read(settings)));
        }
    }

    private void SetRules(CombatRules rules)
    {
        _world.SetRules(rules);
        _statusChanged();
    }

    private void ApplyFeedback()
    {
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
        _feedback.Settings.CopyFrom(_feedback.Defaults ?? new CombatFeedbackSettings());
        _feedback.PlayerHits.CopyFrom(_feedback.PlayerHitDefaults ?? new CombatFeedbackSettings());
        ApplyFeedback();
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
            CombatFeedbackProfile.Save(path, _feedback.Settings, _world.Resolver.Rules, _feedback.PlayerHits);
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
            var (settings, rules, playerHits) = CombatFeedbackProfile.Load(path,
                _feedback.Defaults ?? new CombatFeedbackSettings(), _world.Resolver.Rules, _feedback.PlayerHitDefaults);
            SetRules(rules);
            // Keep the instances so active cues can keep reading the live controls.
            _feedback.Settings.CopyFrom(settings);
            _feedback.PlayerHits.CopyFrom(playerHits);
            ApplyFeedback();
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

}
