using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text.Json;
using Godot;
using StratosKingdom.Characters;
using StratosKingdom.Core;
using StratosKingdom.Enemies;

namespace StratosKingdom.Debug;

/// <summary>Edits per-behavior Lab copies and applies them to existing and future enemies.</summary>
public partial class EnemyBehaviorPanel : PanelContainer
{
    private const string SavePath = "user://enemy_behavior.json";
    private readonly Dictionary<EnemyBehavior, EnemyBehaviorTuning> _defaults = new();
    private readonly Dictionary<EnemyBehavior, EnemyBehaviorTuning> _values = new();
    private readonly List<Action<EnemyBehaviorTuning>> _refresh = new();
    private CombatWorld _world = null!;
    private Label _status = null!;
    private EnemyBehavior _selected;

    internal void Initialize(CombatWorld world, IEnumerable<EnemySpawnType> catalog, Action<int> selectLayout, bool loadSaved)
    {
        _world = world;
        foreach (EnemyBehaviorProfile profile in catalog.Select(entry => entry.BehaviorProfile).OfType<EnemyBehaviorProfile>())
        {
            _defaults[profile.Behavior] = profile.Defaults;
            _values[profile.Behavior] = profile.Defaults;
        }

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
        content.AddChild(new Label { Text = "Enemy behavior" });
        var layout = new OptionButton { FocusMode = FocusModeEnum.None };
        layout.AddItem("Choose a test layout…");
        layout.SetItemDisabled(0, true);
        for (int index = CombatLab.FirstEnemyBehaviorLayout; index < CombatLab.Layouts.Count; index++)
        {
            layout.AddItem(CombatLab.Layouts[index].Name, index);
        }

        layout.Select(0);
        layout.ItemSelected += index =>
        {
            selectLayout(layout.GetItemId((int)index));
            layout.Select(0);
            Hide();
        };
        content.AddChild(layout);

        var actions = new HBoxContainer();
        content.AddChild(actions);
        var save = new Button { Text = "Save Settings", FocusMode = FocusModeEnum.None };
        save.Pressed += Save;
        actions.AddChild(save);
        var reset = new Button { Text = "Restore Behavior Defaults", FocusMode = FocusModeEnum.None };
        reset.Pressed += () => UpdateTuning(_defaults[_selected], refresh: true);
        actions.AddChild(reset);
        _status = new Label { TextOverrunBehavior = TextServer.OverrunBehavior.TrimEllipsis };
        content.AddChild(_status);

        var scroll = new ScrollContainer { SizeFlagsVertical = SizeFlags.ExpandFill, HorizontalScrollMode = ScrollContainer.ScrollMode.Disabled };
        content.AddChild(scroll);
        var rows = new VBoxContainer { SizeFlagsHorizontal = SizeFlags.ExpandFill };
        scroll.AddChild(rows);
        var behavior = new OptionButton { FocusMode = FocusModeEnum.None };
        behavior.AddItem("Passive Pursuer", (int)EnemyBehavior.Pursuer);
        behavior.AddItem("Circling Enemy", (int)EnemyBehavior.Circling);
        behavior.AddItem("Basic Attacker", (int)EnemyBehavior.Attacker);
        behavior.ItemSelected += index =>
        {
            _selected = (EnemyBehavior)behavior.GetItemId((int)index);
            Refresh();
        };
        rows.AddChild(new Label { Text = "Behavior to tune" });
        rows.AddChild(behavior);
        var aggression = new CheckBox
        {
            Text = "Aggression enabled",
            TooltipText = "Allow this behavior to move and start attacks. An active swing keeps its committed timeline.",
            FocusMode = FocusModeEnum.None,
        };
        aggression.Toggled += enabled => UpdateTuning(_values[_selected] with { Aggressive = enabled });
        rows.AddChild(aggression);
        _refresh.Add(settings => aggression.SetPressedNoSignal(settings.Aggressive));

        AddNumeric(rows, "Movement speed", "m/s", "Maximum ground speed of this enemy behavior.",
            0, EnemyBehaviorTuning.MaxSpeed, 0.01, s => s.Speed, (s, v) => s with { Speed = v });
        AddNumeric(rows, "Preferred distance", "m", "Stopping distance for pursuers and the orbit radius for circling enemies.",
            EnemyBehaviorTuning.MinDistance, EnemyBehaviorTuning.MaxDistance, 0.01, s => s.PreferredDistance,
            (s, v) => s with { PreferredDistance = v });
        AddNumeric(rows, "Attack range", "m", "Distance at which attackers stop and can start their melee swing. Also adjusts reach.",
            EnemyBehaviorTuning.MinDistance, EnemyBehaviorTuning.MaxAttackRange, 0.01, s => s.AttackRange, (s, v) => s with { AttackRange = v });
        AddNumeric(rows, "Attack windup", "ticks", "Telegraph length before the hitbox appears, at 60 Hz.",
            0, EnemyBehaviorTuning.MaxPhaseTicks, 1, s => s.WindupTicks, (s, v) => s with { WindupTicks = (int)v });
        AddNumeric(rows, "Attack recovery", "ticks", "Vulnerable time after the hitbox closes, at 60 Hz.",
            0, EnemyBehaviorTuning.MaxPhaseTicks, 1, s => s.RecoveryTicks, (s, v) => s with { RecoveryTicks = (int)v });
        AddNumeric(rows, "Attack cooldown", "ticks", "Additional time between swings after completion or interruption.",
            0, EnemyBehaviorTuning.MaxCooldownTicks, 1, s => s.CooldownTicks, (s, v) => s with { CooldownTicks = (int)v });
        AddNumeric(rows, "Base attack damage", "HP", "Damage before the existing defense and hit rules.",
            0, EnemyBehaviorTuning.MaxDamage, 1, s => s.Damage, (s, v) => s with { Damage = (int)v });

        if (loadSaved)
        {
            Load();
        }

        _world.ActorRegistered += ApplyTo;
        _selected = EnemyBehavior.Attacker;
        behavior.Select(behavior.GetItemIndex((int)_selected));
        Refresh();
        Hide();
    }

    public override void _ExitTree()
    {
        if (_world != null)
        {
            _world.ActorRegistered -= ApplyTo;
        }
    }

    private void AddNumeric(VBoxContainer rows, string label, string unit, string help,
        double min, double max, double step, Func<EnemyBehaviorTuning, float> read,
        Func<EnemyBehaviorTuning, float, EnemyBehaviorTuning> write)
    {
        var row = new NumericTuningRow(rows, label, unit, help, min, max, step,
            value => UpdateTuning(write(_values[_selected], value)),
            () => UpdateTuning(write(_values[_selected], read(_defaults[_selected])), refresh: true));
        _refresh.Add(settings => row.Refresh(read(settings)));
    }

    private void Refresh()
    {
        foreach (Action<EnemyBehaviorTuning> refresh in _refresh)
        {
            refresh(_values[_selected]);
        }
    }

    private void UpdateTuning(EnemyBehaviorTuning settings, bool refresh = false)
    {
        _values[_selected] = settings;
        foreach (CombatActor actor in _world.Actors)
        {
            if (actor.Brain?.Profile?.Behavior == _selected)
            {
                actor.Brain.ApplyTuning(settings);
            }
        }

        if (refresh)
        {
            Refresh();
        }
    }

    private void ApplyTo(CombatActor actor)
    {
        if (actor.Brain?.Profile is { } profile && _values.TryGetValue(profile.Behavior, out var settings))
        {
            actor.Brain.ApplyTuning(settings);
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
                File.WriteAllText(temporary, JsonSerializer.Serialize(_values, new JsonSerializerOptions { WriteIndented = true }));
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
            _status.Text = "Could not save behavior settings.";
            _status.TooltipText = error.Message;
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
            using FileStream stream = File.OpenRead(path);
            if (stream.Length <= 16384 && JsonSerializer.Deserialize<Dictionary<EnemyBehavior, EnemyBehaviorTuning>>(stream) is { } saved)
            {
                foreach ((EnemyBehavior behavior, EnemyBehaviorTuning settings) in saved)
                {
                    if (settings != null && _defaults.ContainsKey(behavior))
                    {
                        _values[behavior] = settings.Normalize();
                    }
                }

                return;
            }
        }
        catch (Exception error) when (error is IOException or UnauthorizedAccessException or JsonException)
        {
            _status.TooltipText = error.Message;
        }

        _status.Text = "Could not load behavior settings. Using defaults.";
    }
}
