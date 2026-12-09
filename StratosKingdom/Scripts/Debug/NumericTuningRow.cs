using System;
using Godot;

namespace StratosKingdom.Debug;

/// <summary>Shared Lab control for a bounded value with a slider, direct entry and per-field reset.</summary>
internal sealed class NumericTuningRow
{
    public HSlider Control { get; }
    private readonly SpinBox _number;

    public double Value => Control.Value;

    public NumericTuningRow(VBoxContainer parent, string label, string unit, string tooltip,
        double min, double max, double step, Action<float> changed, Action reset)
    {
        parent.AddChild(new Label { Text = label, TooltipText = tooltip, MouseFilter = Godot.Control.MouseFilterEnum.Pass });
        var row = new HBoxContainer();
        parent.AddChild(row);
        Control = new HSlider
        {
            MinValue = min, MaxValue = max, Step = step, TooltipText = tooltip,
            FocusMode = Godot.Control.FocusModeEnum.None, SizeFlagsHorizontal = Godot.Control.SizeFlags.ExpandFill,
        };
        _number = new SpinBox
        {
            MinValue = min, MaxValue = max, Step = step, Suffix = unit.Trim(), TooltipText = tooltip,
            CustomMinimumSize = new Vector2(124, 0),
        };
        _number.GetLineEdit().TooltipText = tooltip;
        var button = new Button { Text = "Reset", TooltipText = $"Restore the default for {label}.", FocusMode = Godot.Control.FocusModeEnum.None };
        Control.ValueChanged += value =>
        {
            _number.Value = value;
            changed((float)value);
        };
        _number.ValueChanged += value =>
        {
            if (value != Control.Value)
            {
                Control.Value = value;
            }
        };
        button.Pressed += reset;
        row.AddChild(Control);
        row.AddChild(_number);
        row.AddChild(button);
    }

    public void Refresh(double value)
    {
        Control.SetValueNoSignal(value);
        _number.Value = Control.Value;
    }
}
