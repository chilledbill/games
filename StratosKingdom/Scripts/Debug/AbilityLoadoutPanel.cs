using System;
using System.Collections.Generic;
using System.Linq;
using Godot;
using StratosKingdom.Abilities;
using StratosKingdom.Combat;

namespace StratosKingdom.Debug;

/// <summary>
/// Combat Lab panel (key 0): equips the combo abilities on player 1 and jumps to the
/// Milestone 3 fixtures. Changes apply to the next attack press; the loadout resource on disk
/// is never edited (the combo component holds its own copy). Also hosts the ability isolation
/// test: the attack button repeats one chosen attack through the ASC, skipping combo selection,
/// until "Return to contextual combat".
/// </summary>
public partial class AbilityLoadoutPanel : PanelContainer
{
    private ComboComponent _combo = null!;
    private Action _changed = null!;
    private Label _summary = null!;
    private CheckBox _slapshot = null!;
    private CheckBox _slideDash = null!;
    private CheckBox _upperSlash = null!;
    private SpinBox _airComboPlus = null!;
    private CheckBox _negative = null!;
    private CheckBox _master = null!;
    private CheckBox _portLock = null!;
    private SpinBox _comboPlus = null!;
    private SpinBox _finishingPlus = null!;
    private OptionButton _isolationChoice = null!;
    private Button _isolationStart = null!;
    private Button _isolationStop = null!;
    private Label _isolationState = null!;
    private readonly List<StringName> _isolationIds = new();
    private bool _refreshing;

    internal void Initialize(ComboComponent combo, Action<int> selectLayout, Action changed, AbilitySystemComponent? abilities = null)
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
        _upperSlash = AddCheck(content, "Upper Slash (action button)", "Equips Upper Slash: the action button during a ground combo launches the target (Milestone 4).");
        _comboPlus = AddSpin(content, "Combo Plus", "Each one adds one ground step before the finisher.");
        _airComboPlus = AddSpin(content, "Air Combo Plus", "Each one adds one air step before the air finisher.");
        _negative = AddCheck(content, "Negative Combo", "Removes one ground step and one air step (finishers come sooner).");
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
        AddIsolationControls(content, abilities);
        Refresh();
    }

    /// <summary>Shows the component's current values (e.g. after key 2 toggled Combo Master).</summary>
    public void Refresh()
    {
        _refreshing = true;
        AbilityLoadout loadout = _combo.Loadout;
        _slapshot.ButtonPressed = loadout.IsEquipped(AbilityLoadout.Slapshot);
        _slideDash.ButtonPressed = loadout.IsEquipped(AbilityLoadout.SlideDash);
        _upperSlash.ButtonPressed = loadout.IsEquipped(AbilityLoadout.UpperSlash);
        _airComboPlus.Value = loadout.AirComboPlus;
        _comboPlus.Value = loadout.ComboPlus;
        _negative.ButtonPressed = loadout.NegativeCombo;
        _finishingPlus.Value = loadout.FinishingPlus;
        _master.ButtonPressed = loadout.ComboMaster;
        _portLock.ButtonPressed = _combo.PortLockFiltersBaseKind2Rows;
        _summary.Text = $"Ground combo: {loadout.GroundMaxCount} steps, air combo: {loadout.AirMaxCount}, {loadout.MaxFinishers} finisher(s). {loadout.Describe()}.";
        bool isolated = _combo.IsolatedAbility != null;
        int selected = isolated ? _isolationIds.IndexOf(_combo.IsolatedAbility!) : -1;
        if (selected >= 0)
        {
            _isolationChoice.Select(selected);
        }

        _isolationStop.Disabled = !isolated;
        _isolationState.Text = isolated
            ? $"ISOLATION: Attack repeats {_combo.IsolatedAbility} (no combo selection)."
            : "Normal contextual combat.";
        _isolationState.AddThemeColorOverride("font_color", isolated ? AbilityReadoutText.InterruptColor : AbilityReadoutText.Dim);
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
        loadout.SetEquipped(AbilityLoadout.UpperSlash, _upperSlash.ButtonPressed);
        loadout.AirComboPlus = (int)_airComboPlus.Value;
        loadout.ComboPlus = (int)_comboPlus.Value;
        loadout.NegativeCombo = _negative.ButtonPressed;
        loadout.FinishingPlus = (int)_finishingPlus.Value;
        loadout.ComboMaster = _master.ButtonPressed;
        _combo.SetLoadout(loadout);
        _combo.PortLockFiltersBaseKind2Rows = _portLock.ButtonPressed;
        Refresh();
        _changed();
    }

    /// <summary>Every granted attack ability (anything with melee data), sorted by name.</summary>
    private void AddIsolationControls(VBoxContainer content, AbilitySystemComponent? abilities)
    {
        content.AddChild(new HSeparator());
        content.AddChild(new Label { Text = "Ability isolation test" });
        _isolationChoice = new OptionButton
        {
            FocusMode = FocusModeEnum.None,
            TooltipText = "Pick one attack. While isolation is on, every Attack press asks the ASC for it directly (tags, windows and buffer still apply; combo rows and equipment are skipped).",
        };
        if (abilities != null)
        {
            foreach (StringName id in abilities.GrantedAbilityIds.OrderBy(id => id.ToString()))
            {
                if (abilities.GetGrantedDefinition(id) is { Melee: not null } definition)
                {
                    _isolationIds.Add(id);
                    _isolationChoice.AddItem(AbilityReadoutText.ShortName(definition.DisplayName));
                }
            }
        }

        content.AddChild(_isolationChoice);
        var buttons = new HBoxContainer();
        _isolationStart = new Button { Text = "Test this attack", FocusMode = FocusModeEnum.None, Disabled = _isolationIds.Count == 0 };
        _isolationStart.Pressed += () => SetIsolation(_isolationIds[_isolationChoice.Selected]);
        _isolationStop = new Button { Text = "Return to contextual combat", FocusMode = FocusModeEnum.None };
        _isolationStop.Pressed += () => SetIsolation(null);
        buttons.AddChild(_isolationStart);
        buttons.AddChild(_isolationStop);
        content.AddChild(buttons);
        _isolationState = new Label { AutowrapMode = TextServer.AutowrapMode.WordSmart, CustomMinimumSize = new Vector2(320, 0) };
        content.AddChild(_isolationState);
    }

    private void SetIsolation(StringName? abilityId)
    {
        _combo.SetIsolation(abilityId);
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
