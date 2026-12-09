using System;
using Godot;
using StratosKingdom.Combat;

namespace StratosKingdom.Debug;

/// <summary>
/// Combat Lab panel (key 0): equips the combo abilities on player 1 and jumps to the
/// Milestone 3 fixtures. Changes apply to the next attack press; the loadout resource on disk
/// is never edited (the combo component holds its own copy).
/// </summary>
public partial class AbilityLoadoutPanel : PanelContainer
{
    private ComboComponent _combo = null!;
    private Action _changed = null!;
    private Label _summary = null!;
    private CheckBox _slapshot = null!;
    private CheckBox _slideDash = null!;
    private CheckBox _negative = null!;
    private CheckBox _master = null!;
    private CheckBox _portLock = null!;
    private SpinBox _comboPlus = null!;
    private SpinBox _finishingPlus = null!;
    private bool _refreshing;

    internal void Initialize(ComboComponent combo, Action<int> selectLayout, Action changed)
    {
        _combo = combo;
        _changed = changed;
        SetAnchorsAndOffsetsPreset(LayoutPreset.TopRight);
        OffsetLeft = -360;
        OffsetRight = -12;
        OffsetTop = 12;
        GrowHorizontal = GrowDirection.Begin;
        CustomMinimumSize = new Vector2(360, 0);
        Visible = false;
        var margin = new MarginContainer();
        foreach (string side in new[] { "left", "top", "right", "bottom" })
        {
            margin.AddThemeConstantOverride($"margin_{side}", 12);
        }

        AddChild(margin);
        var content = new VBoxContainer();
        margin.AddChild(content);
        content.AddChild(new Label { Text = "Combo abilities (player 1)" });

        _slapshot = AddCheck(content, "Slapshot (close)", "Equips Slapshot: its combo row is tried before the base swings when the target is very close.");
        _slideDash = AddCheck(content, "Slide Dash (far)", "Equips Slide Dash: a fixed-distance dash and strike for a target 3–6.5 m away (lock on to reach past 3 m).");
        _comboPlus = AddSpin(content, "Combo Plus", "Each one adds one ground step before the finisher.");
        _negative = AddCheck(content, "Negative Combo", "Removes one ground step (finisher comes sooner).");
        _finishingPlus = AddSpin(content, "Finishing Plus", "Each one allows a further finisher after a connected finisher.");
        _master = AddCheck(content, "Combo Master", "Whiffed ground swings advance the combo count (also key 2).");
        _portLock = AddCheck(content, "Port option: lock-only crowd rows",
            "PORT-ONLY (reference project, not KH2): while locked on, the crowd finisher only looks at the locked target.");

        var layout = new OptionButton { FocusMode = FocusModeEnum.None };
        layout.AddItem("Milestone 3 fixture…");
        layout.SetItemDisabled(0, true);
        foreach (int index in CombatLab.Milestone3LayoutIndices)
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
        _summary = new Label { AutowrapMode = TextServer.AutowrapMode.WordSmart, CustomMinimumSize = new Vector2(320, 0) };
        content.AddChild(_summary);
        Refresh();
    }

    /// <summary>Shows the component's current values (e.g. after key 2 toggled Combo Master).</summary>
    public void Refresh()
    {
        _refreshing = true;
        AbilityLoadout loadout = _combo.Loadout;
        _slapshot.ButtonPressed = loadout.IsEquipped(AbilityLoadout.Slapshot);
        _slideDash.ButtonPressed = loadout.IsEquipped(AbilityLoadout.SlideDash);
        _comboPlus.Value = loadout.ComboPlus;
        _negative.ButtonPressed = loadout.NegativeCombo;
        _finishingPlus.Value = loadout.FinishingPlus;
        _master.ButtonPressed = loadout.ComboMaster;
        _portLock.ButtonPressed = _combo.PortLockFiltersBaseKind2Rows;
        _summary.Text = $"Ground combo: {loadout.GroundMaxCount} steps, {loadout.MaxFinishers} finisher(s). {loadout.Describe()}.";
        _refreshing = false;
    }

    private void Apply()
    {
        if (_refreshing)
        {
            return;
        }

        AbilityLoadout loadout = _combo.Loadout.Copy();
        loadout.SetEquipped(AbilityLoadout.Slapshot, _slapshot.ButtonPressed);
        loadout.SetEquipped(AbilityLoadout.SlideDash, _slideDash.ButtonPressed);
        loadout.ComboPlus = (int)_comboPlus.Value;
        loadout.NegativeCombo = _negative.ButtonPressed;
        loadout.FinishingPlus = (int)_finishingPlus.Value;
        loadout.ComboMaster = _master.ButtonPressed;
        _combo.SetLoadout(loadout);
        _combo.PortLockFiltersBaseKind2Rows = _portLock.ButtonPressed;
        Refresh();
        _changed();
    }

    private CheckBox AddCheck(VBoxContainer parent, string text, string tooltip)
    {
        var check = new CheckBox { Text = text, TooltipText = tooltip, FocusMode = FocusModeEnum.None };
        check.Toggled += _ => Apply();
        parent.AddChild(check);
        return check;
    }

    private SpinBox AddSpin(VBoxContainer parent, string text, string tooltip)
    {
        var row = new HBoxContainer { TooltipText = tooltip };
        row.AddChild(new Label { Text = text, CustomMinimumSize = new Vector2(150, 0), TooltipText = tooltip });
        var spin = new SpinBox { MinValue = 0, MaxValue = 3, Step = 1, TooltipText = tooltip, FocusMode = FocusModeEnum.None };
        spin.ValueChanged += _ => Apply();
        row.AddChild(spin);
        parent.AddChild(row);
        return spin;
    }
}
