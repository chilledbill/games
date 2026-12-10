using System;
using Godot;
using StratosKingdom.Abilities;
using StratosKingdom.Characters;

namespace StratosKingdom.Debug;

/// <summary>Per-player copies of defense definitions. Running executions keep their activation snapshots.</summary>
public partial class DefensePanel : PanelContainer
{
    private string _savePath = "user://defense.cfg";
    private static readonly string[] Ids = { "guard", "guard_recoil", "counterguard", "dodge_roll", "quick_run", "aerial_dodge", "aerial_recovery", "hit_launch" };
    private readonly ConfigFile _settings = new();
    private readonly VBoxContainer _rows = new();
    private CombatActor _player = null!;
    private string _id = "guard";

    internal void Initialize(CombatActor player, Action<int> layout, bool loadSaved, string savePath = "user://defense.cfg")
    {
        _savePath = savePath;
        _player = player;
        if (loadSaved && Godot.FileAccess.FileExists(_savePath) && _settings.Load(_savePath) == Error.Ok)
            foreach (string id in Ids)
                if (_settings.HasSection(id)) Apply(id);

        SetAnchorsAndOffsetsPreset(LayoutPreset.RightWide);
        OffsetLeft = -396;
        OffsetRight = -12;
        OffsetTop = 12;
        OffsetBottom = -12;
        var content = new VBoxContainer();
        AddChild(content);
        content.AddChild(new Label { Text = "Defense practice [V]" });
        var fixtures = new OptionButton();
        fixtures.AddItem("Select practice fixture");
        for (int i = 18; i < CombatLab.Layouts.Count - 1; i++) fixtures.AddItem(CombatLab.Layouts[i].Name, i);
        fixtures.ItemSelected += index => { if (index > 0) { layout(fixtures.GetItemId((int)index)); fixtures.Select(0); } };
        content.AddChild(fixtures);
        var choices = new OptionButton();
        foreach (string id in Ids) choices.AddItem(Baseline(id).DisplayName);
        choices.ItemSelected += index => { _id = Ids[index]; BuildRows(); };
        content.AddChild(choices);
        var save = new Button { Text = "Save defense settings" };
        save.Pressed += () => save.Text = _settings.Save(_savePath) == Error.Ok ? "Settings saved" : "Save failed";
        content.AddChild(save);
        var scroll = new ScrollContainer { SizeFlagsVertical = SizeFlags.ExpandFill };
        content.AddChild(scroll);
        scroll.AddChild(_rows);
        _rows.SizeFlagsHorizontal = SizeFlags.ExpandFill;
        VisibilityChanged += () => { if (Visible) BuildRows(); };
        Hide();
    }

    private static AbilityDefinition Baseline(string id) => GD.Load<AbilityDefinition>($"res://Data/Abilities/{id}.tres");

    private void BuildRows()
    {
        foreach (Node child in _rows.GetChildren()) { _rows.RemoveChild(child); child.QueueFree(); }
        AbilityDefinition baseline = Baseline(_id);
        if (_id != "guard_recoil" && _id != "hit_launch")
        {
            var toggle = new CheckButton { Text = "Equipped", ButtonPressed = _player.Combo!.Loadout.IsEquipped(_id) };
            toggle.Toggled += enabled =>
            {
                _settings.SetValue(_id, "equipped", enabled);
                _player.Combo!.Loadout.SetEquipped(_id, enabled);
            };
            _rows.AddChild(toggle);
        }

        Row("Duration", "ticks", baseline.DurationTicks, 1, 600, 1, "Length of the whole execution.");
        if (_id is "dodge_roll" or "quick_run" or "aerial_dodge")
        {
            Row("Distance", "m", baseline.DistanceMeters, 0, 25, 0.05f, "Unobstructed travel before recovery.");
            Row("Recovery", "ticks", baseline.RecoveryTicks, 0, 240, 1, "Final stationary ticks.");
        }
        if (baseline.RiseMeters > 0) Row("Rise", "m", baseline.RiseMeters, 0, 8, 0.05f, "Height of the initial hop.");
        if (_id == "guard") Row("Half angle", "deg", baseline.GuardHalfAngleDegrees, 0, 180, 1, "Angle from facing to each edge of protection.");
        foreach (var w in baseline.Windows)
        {
            Row($"{w.Kind} start", "ticks", w.StartTick, 0, 600, 1, "First included local tick.");
            Row($"{w.Kind} end", "ticks", w.EndTickExclusive, -1, 600, 1, "First excluded tick. -1 uses duration.");
        }
    }

    private void Row(string key, string unit, float initial, float min, float max, float step, string tooltip)
    {
        NumericTuningRow? row = null;
        void Change(float value)
        {
            _settings.SetValue(_id, key, value);
            Apply(_id);
        }
        row = new NumericTuningRow(_rows, key, unit, tooltip, min, max, step, Change,
            () => { Change(initial); row!.Refresh(initial); });
        row.Refresh(_settings.GetValue(_id, key, initial).AsSingle());
    }

    private void Apply(string id)
    {
        var definition = (AbilityDefinition)Baseline(id).DuplicateDeep(Resource.DeepDuplicateMode.All);
        float Value(string key, float fallback) => _settings.GetValue(id, key, fallback).AsSingle();
        definition.DurationTicks = Mathf.Clamp((int)Value("Duration", definition.DurationTicks), 1, 600);
        definition.RecoveryTicks = Mathf.Clamp((int)Value("Recovery", definition.RecoveryTicks), 0, definition.DurationTicks);
        definition.DistanceMeters = Mathf.Clamp(Value("Distance", definition.DistanceMeters), 0, 25);
        definition.RiseMeters = Mathf.Clamp(Value("Rise", definition.RiseMeters), 0, 8);
        definition.GuardHalfAngleDegrees = Mathf.Clamp(Value("Half angle", definition.GuardHalfAngleDegrees), 0, 180);
        foreach (var w in definition.Windows)
        {
            w.StartTick = Mathf.Clamp((int)Value($"{w.Kind} start", w.StartTick), 0, definition.DurationTicks);
            w.EndTickExclusive = Mathf.Clamp((int)Value($"{w.Kind} end", w.EndTickExclusive), -1, definition.DurationTicks);
        }
        _player.Abilities!.ReplaceGrantedDefinition(definition);
        if (_settings.HasSectionKey(id, "equipped"))
            _player.Combo!.Loadout.SetEquipped(id, _settings.GetValue(id, "equipped").AsBool());
    }
}
