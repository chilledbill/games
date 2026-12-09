using Godot;
using StratosKingdom.Combat;
using StratosKingdom.Core;
using StratosKingdom.Presentation;

namespace StratosKingdom.Debug;

/// <summary>Combat Lab controls for one feedback instance and the existing hitstop rules.</summary>
public partial class CombatFeedbackPanel : PanelContainer
{
    private CombatFeedback _feedback = null!;
    private CombatWorld _world = null!;
    private CheckBox _enabled = null!;
    private CheckBox _hitstop = null!;
    private HSlider _duration = null!;

    public void Initialize(CombatFeedback feedback, CombatWorld world, System.Action statusChanged)
    {
        _feedback = feedback;
        _world = world;
        CombatFeedbackSettings settings = feedback.Settings;
        SetAnchorsAndOffsetsPreset(LayoutPreset.TopRight);
        OffsetLeft = -268.0f;
        OffsetRight = -12.0f;
        OffsetTop = 12.0f;
        var margin = new MarginContainer();
        foreach (string side in new[] { "left", "top", "right", "bottom" })
        {
            margin.AddThemeConstantOverride($"margin_{side}", 12);
        }

        AddChild(margin);
        var rows = new VBoxContainer();
        margin.AddChild(rows);
        rows.AddChild(new Label { Text = "Combat feedback" });
        _enabled = AddToggle(rows, "Feedback enabled (6)", settings.Enabled,
            value => { SetFeedbackEnabled(value); statusChanged(); });
        AddToggle(rows, "Sword trails", settings.SwordTrails, value => { settings.SwordTrails = value; feedback.ApplySettings(); });
        AddToggle(rows, "Hit sparks", settings.HitSparks, value => { settings.HitSparks = value; feedback.ApplySettings(); });
        AddToggle(rows, "Enemy flashes", settings.EnemyFlashes, value => { settings.EnemyFlashes = value; feedback.ApplySettings(); });
        AddSlider(rows, "Camera shake", settings.CameraShake, 1.0f, 0.05f, "%", value => { settings.CameraShake = value; feedback.ApplySettings(); });
        AddSlider(rows, "Sound volume", settings.SoundVolume, 1.0f, 0.05f, "%", value => { settings.SoundVolume = value; feedback.ApplySettings(); });
        rows.AddChild(new HSeparator());
        _hitstop = AddToggle(rows, "Hitstop enabled (3)", world.Resolver.Rules.HitstopEnabled,
            value => { world.SetRules(world.Resolver.Rules.CopyWith(hitstop: value)); statusChanged(); });
        _duration = AddSlider(rows, "Hitstop duration", world.Resolver.Rules.HitstopScale, 2.0f, 0.25f, "×",
            value =>
            {
                if (world.Resolver.Rules.HitstopScale != value)
                {
                    world.SetRules(world.Resolver.Rules.CopyWith(hitstopScale: value));
                    statusChanged();
                }
            });
        Hide();
    }

    public void ToggleMaster() => SetFeedbackEnabled(!_feedback.Settings.Enabled);

    private void SetFeedbackEnabled(bool enabled)
    {
        _feedback.Settings.Enabled = enabled;
        _enabled.SetPressedNoSignal(enabled);
        _feedback.ApplySettings();
    }

    public void SyncHitstop()
    {
        CombatRules rules = _world.Resolver.Rules;
        _hitstop.SetPressedNoSignal(rules.HitstopEnabled);
        // The slider also refreshes its value label. The setter skips a duplicate rules write.
        _duration.Value = rules.HitstopScale;
    }

    private static CheckBox AddToggle(VBoxContainer rows, string title, bool initial, System.Action<bool> changed)
    {
        var toggle = new CheckBox { Text = title, ButtonPressed = initial, FocusMode = FocusModeEnum.None };
        toggle.Toggled += value => changed(value);
        rows.AddChild(toggle);
        return toggle;
    }

    private static HSlider AddSlider(VBoxContainer rows, string title, float initial, float max, float step,
        string unit, System.Action<float> changed)
    {
        var label = new Label();
        void ShowValue(double value) => label.Text = unit == "%" ? $"{title}  {value:P0}" : $"{title}  {value:0.##}{unit}";
        ShowValue(initial);
        rows.AddChild(label);
        var slider = new HSlider { MaxValue = max, Step = step, Value = initial, FocusMode = FocusModeEnum.None };
        slider.ValueChanged += value => { ShowValue(value); changed((float)value); };
        rows.AddChild(slider);
        return slider;
    }
}
