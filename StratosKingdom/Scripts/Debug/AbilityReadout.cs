using System.Collections.Generic;
using Godot;
using StratosKingdom.Core;

namespace StratosKingdom.Debug;

/// <summary>
/// Compact on-screen ability display (key H), readable without the full debug overlay: the ability
/// running now (large, gold for finishers), its phase, the combo step and finisher count, why it was
/// chosen, and the last few abilities with hit / miss / interrupted results. Read-only: it builds
/// from <see cref="AbilityReadoutText"/> once per frame and never touches gameplay state.
/// </summary>
public partial class AbilityReadout : PanelContainer
{
    private const int HistoryLines = 6;
    private readonly List<Label> _historyLabels = new();
    private Label _title = null!;
    private Label _phase = null!;
    private Label _combo = null!;
    private Label _reason = null!;
    private Label _isolation = null!;

    private CombatWorld? _world;
    private PlayerContext? _player;

    public AbilityHistory? History { get; private set; }

    /// <summary>Starts recording right away, so history is there even while the readout is hidden.</summary>
    public void Initialize(CombatWorld world, PlayerContext player)
    {
        _world = world;
        _player = player;
        if (player.Pawn?.Abilities is { } abilities)
        {
            History = new AbilityHistory(abilities, () => world.WorldTick);
        }

        world.ResetCompleted += OnWorldReset;
    }

    public override void _Ready()
    {
        MouseFilter = MouseFilterEnum.Ignore;
        SetAnchorsAndOffsetsPreset(LayoutPreset.CenterTop);
        GrowHorizontal = GrowDirection.Both;
        OffsetTop = 8;

        // Left of centre so it clears the abilities panel (key 0) at 1280 px wide.
        OffsetLeft = -330;
        OffsetRight = 90;
        CustomMinimumSize = new Vector2(420, 0);
        var background = new StyleBoxFlat { BgColor = new Color(0.03f, 0.04f, 0.08f, 0.62f) };
        background.SetContentMarginAll(8);
        background.SetCornerRadiusAll(6);
        AddThemeStyleboxOverride("panel", background);

        var column = new VBoxContainer { MouseFilter = MouseFilterEnum.Ignore };
        column.AddThemeConstantOverride("separation", 1);
        AddChild(column);
        _isolation = AddLabel(column, 15, AbilityReadoutText.InterruptColor);
        _isolation.AutowrapMode = TextServer.AutowrapMode.WordSmart;
        _isolation.CustomMinimumSize = new Vector2(400, 0);
        _title = AddLabel(column, 26, AbilityReadoutText.Normal);
        _phase = AddLabel(column, 15, AbilityReadoutText.Normal);
        _combo = AddLabel(column, 15, AbilityReadoutText.Normal);
        _reason = AddLabel(column, 14, AbilityReadoutText.Dim);
        _reason.AutowrapMode = TextServer.AutowrapMode.WordSmart;
        _reason.CustomMinimumSize = new Vector2(400, 0);
        for (int index = 0; index < HistoryLines; index++)
        {
            _historyLabels.Add(AddLabel(column, 13, AbilityReadoutText.Dim));
        }
    }

    public void Toggle() => Visible = !Visible;

    public override void _Process(double delta)
    {
        if (!Visible || _player?.Pawn == null)
        {
            return;
        }

        AbilityReadoutModel model = AbilityReadoutText.Build(_player.Pawn, History, HistoryLines);
        _isolation.Visible = model.IsolationBanner != null;
        _isolation.Text = model.IsolationBanner ?? string.Empty;
        _title.Text = model.IsFinisher ? $"{model.Title}   ★ FINISHER" : model.Title;
        _title.AddThemeColorOverride("font_color", model.IsFinisher ? AbilityReadoutText.FinisherColor : AbilityReadoutText.Normal);
        _phase.Text = model.Phase;
        _combo.Text = model.ComboLine;
        _combo.Visible = model.ComboLine.Length > 0;
        _reason.Text = model.Reason.Length > 0 ? $"Why: {model.Reason}" : string.Empty;
        for (int index = 0; index < _historyLabels.Count; index++)
        {
            Label label = _historyLabels[index];
            label.Visible = index < model.History.Count;
            if (label.Visible)
            {
                label.Text = model.History[index].Text;
                label.AddThemeColorOverride("font_color", model.History[index].Color);
            }
        }
    }

    public override void _ExitTree()
    {
        if (_world != null)
        {
            _world.ResetCompleted -= OnWorldReset;
        }

        History?.Dispose();
    }

    private void OnWorldReset() => History?.Clear();

    private static Label AddLabel(VBoxContainer parent, int size, Color color)
    {
        var label = new Label { MouseFilter = MouseFilterEnum.Ignore, HorizontalAlignment = HorizontalAlignment.Center };
        label.AddThemeFontSizeOverride("font_size", size);
        label.AddThemeColorOverride("font_color", color);
        label.AddThemeColorOverride("font_shadow_color", new Color(0, 0, 0, 0.9f));
        label.AddThemeConstantOverride("shadow_offset_x", 1);
        label.AddThemeConstantOverride("shadow_offset_y", 1);
        parent.AddChild(label);
        return label;
    }
}
