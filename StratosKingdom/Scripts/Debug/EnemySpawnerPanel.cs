using System;
using System.IO;
using System.Text.Json;
using Godot;
using StratosKingdom.Enemies;

namespace StratosKingdom.Debug;

/// <summary>Staged Combat Lab inputs. The encounter controller owns all world mutations.</summary>
public partial class EnemySpawnerPanel : PanelContainer
{
    private const string SettingsFile = "user://enemy_spawner.json";
    private EnemySpawner _spawner = null!;
    private OptionButton _mode = null!;
    private OptionButton _type = null!;
    private SpinBox _count = null!;
    private SpinBox _capacity = null!;
    private SpinBox _delay = null!;
    private SpinBox _distance = null!;
    private SpinBox _angle = null!;
    private SpinBox _health = null!;
    private SpinBox _seed = null!;
    private CheckBox _randomized = null!;
    private Label _status = null!;
    private Label _message = null!;

    public void Initialize(EnemySpawner spawner, Action enterEncounter, bool loadSaved)
    {
        _spawner = spawner;
        SetAnchorsAndOffsetsPreset(LayoutPreset.RightWide);
        OffsetLeft = -348;
        OffsetRight = -12;
        OffsetTop = 12;
        OffsetBottom = -12;
        var margin = new MarginContainer();
        margin.AddThemeConstantOverride("margin_left", 12);
        margin.AddThemeConstantOverride("margin_right", 12);
        margin.AddThemeConstantOverride("margin_top", 12);
        margin.AddThemeConstantOverride("margin_bottom", 12);
        AddChild(margin);
        var content = new VBoxContainer();
        margin.AddChild(content);
        content.AddChild(new Label { Text = "Enemy spawner" });

        var actions = new GridContainer { Columns = 2 };
        content.AddChild(actions);
        AddButton(actions, "Spawn Enemies", () => { enterEncounter(); spawner.RequestSpawn(ReadSettings()); });
        AddButton(actions, "Restart Encounter", () => { enterEncounter(); spawner.RequestRestart(ReadSettings()); });
        AddButton(actions, "Clear Enemies", () => { enterEncounter(); spawner.RequestClear(); });
        AddButton(actions, "Restore Defaults", () =>
        {
            ShowSettings(new EnemySpawnSettings());
            _message.Text = "Defaults restored. Save to keep them.";
        });
        AddButton(content, "Save Settings", SaveSettings);
        _status = new Label();
        _message = new Label { TextOverrunBehavior = TextServer.OverrunBehavior.TrimEllipsis };
        content.AddChild(_status);
        content.AddChild(_message);

        var scroll = new ScrollContainer
        {
            SizeFlagsVertical = SizeFlags.ExpandFill,
            HorizontalScrollMode = ScrollContainer.ScrollMode.Disabled,
        };
        content.AddChild(scroll);
        var rows = new VBoxContainer { SizeFlagsHorizontal = SizeFlags.ExpandFill };
        scroll.AddChild(rows);
        _mode = AddOption(rows, "Encounter mode");
        _mode.AddItem("Manual", (int)EncounterMode.Manual);
        _mode.AddItem("Auto respawn", (int)EncounterMode.Respawn);
        _mode.AddItem("Endless waves", (int)EncounterMode.EndlessWaves);
        _mode.AddItem("Fixed encounter", (int)EncounterMode.Fixed);
        _type = AddOption(rows, "Enemy type");
        _type.AddItem("Mixed");
        _type.SetItemMetadata(0, EnemySpawnSettings.Mixed);
        foreach (EnemySpawnType type in spawner.Catalog)
        {
            _type.AddItem(type.Label);
            _type.SetItemMetadata(_type.ItemCount - 1, type.Key);
        }

        _count = AddNumber(rows, "Enemy count", 1, EnemySpawnSettings.MaxCount);
        _capacity = AddNumber(rows, "Maximum simultaneous enemies", 1, EnemySpawnSettings.MaxSimultaneous);
        _delay = AddNumber(rows, "Respawn / wave delay (ticks at 60 Hz)", 0, EnemySpawnSettings.MaxDelayTicks);
        _distance = AddNumber(rows, "Distance from player (m)", EnemySpawnSettings.MinDistance, EnemySpawnSettings.MaxDistance, 0.25);
        _angle = AddNumber(rows, "Angle from player facing (degrees)", -180, 180);
        _health = AddNumber(rows, "Enemy health (0 uses type default)", 0, EnemySpawnSettings.MaxHealth);
        _randomized = new CheckBox { Text = "Randomize positions", FocusMode = FocusModeEnum.None };
        rows.AddChild(_randomized);
        _seed = AddNumber(rows, "Random seed", 0, int.MaxValue);

        ShowSettings(loadSaved ? LoadSettings() : new EnemySpawnSettings());
        Hide();
    }

    public override void _Process(double delta)
    {
        if (Visible)
        {
            string wave = _spawner.WaveNumber > 0 ? $" · Wave {_spawner.WaveNumber}" : string.Empty;
            _status.Text = $"{_spawner.LiveCount} active · {_spawner.PendingCount} pending{wave}\n{_spawner.Status}";
        }
    }

    private EnemySpawnSettings ReadSettings() => new()
    {
        Mode = (EncounterMode)_mode.GetSelectedId(),
        EnemyType = _type.GetItemMetadata(_type.Selected).AsString(),
        Count = (int)_count.Value,
        Capacity = (int)_capacity.Value,
        DelayTicks = (int)_delay.Value,
        Distance = (float)_distance.Value,
        AngleDegrees = (float)_angle.Value,
        Health = (int)_health.Value,
        Randomized = _randomized.ButtonPressed,
        Seed = (int)_seed.Value,
    };

    private void ShowSettings(EnemySpawnSettings value)
    {
        EnemySpawnSettings settings = value.Normalize();
        _mode.Select(_mode.GetItemIndex((int)settings.Mode));
        _type.Select(0);
        for (int index = 1; index < _type.ItemCount; index++)
        {
            if (_type.GetItemMetadata(index).AsString() == settings.EnemyType)
            {
                _type.Select(index);
                break;
            }
        }

        _count.Value = settings.Count;
        _capacity.Value = settings.Capacity;
        _delay.Value = settings.DelayTicks;
        _distance.Value = settings.Distance;
        _angle.Value = settings.AngleDegrees;
        _health.Value = settings.Health;
        _randomized.ButtonPressed = settings.Randomized;
        _seed.Value = settings.Seed;
    }

    private void SaveSettings()
    {
        string path = ProjectSettings.GlobalizePath(SettingsFile);
        string temporary = path + "." + Guid.NewGuid().ToString("N") + ".tmp";
        try
        {
            try
            {
                File.WriteAllText(temporary, JsonSerializer.Serialize(ReadSettings(), new JsonSerializerOptions { WriteIndented = true }));
                File.Move(temporary, path, overwrite: true);
            }
            finally
            {
                File.Delete(temporary);
            }

            _message.Text = "Saved for the next launch.";
        }
        catch (Exception error) when (error is IOException or UnauthorizedAccessException)
        {
            _message.Text = "Could not save spawner settings.";
            _message.TooltipText = error.Message;
        }
    }

    private EnemySpawnSettings LoadSettings()
    {
        string path = ProjectSettings.GlobalizePath(SettingsFile);
        if (!File.Exists(path))
        {
            return new EnemySpawnSettings();
        }

        try
        {
            using FileStream stream = File.OpenRead(path);
            if (stream.Length <= 16384 && JsonSerializer.Deserialize<EnemySpawnSettings>(stream) is { } settings)
            {
                return settings;
            }
        }
        catch (Exception error) when (error is IOException or UnauthorizedAccessException or JsonException)
        {
            _message.TooltipText = error.Message;
        }

        _message.Text = "Invalid spawner settings. Loaded defaults.";
        return new EnemySpawnSettings();
    }

    private static void AddButton(Container parent, string label, Action pressed)
    {
        var button = new Button { Text = label, SizeFlagsHorizontal = SizeFlags.ExpandFill, FocusMode = FocusModeEnum.None };
        button.Pressed += pressed;
        parent.AddChild(button);
    }

    private static OptionButton AddOption(VBoxContainer rows, string label)
    {
        var option = new OptionButton { FocusMode = FocusModeEnum.None };
        rows.AddChild(new Label { Text = label });
        rows.AddChild(option);
        return option;
    }

    private static SpinBox AddNumber(VBoxContainer rows, string label, double min, double max, double step = 1.0)
    {
        var number = new SpinBox { MinValue = min, MaxValue = max, Step = step, UpdateOnTextChanged = true };
        rows.AddChild(new Label { Text = label });
        rows.AddChild(number);
        return number;
    }
}
