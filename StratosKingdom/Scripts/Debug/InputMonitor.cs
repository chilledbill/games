using Godot;
using StratosKingdom.Core;
using StratosKingdom.InputSystem;

namespace StratosKingdom.Debug;

/// <summary>
/// Combat Lab Input Monitor (F12): a compact, read-only panel showing what one player's input
/// source reports and what the simulation received: device, raw and filtered sticks with their
/// dead zones, triggers, per-tick button edges, live held buttons and recent edge history.
///
/// It only reads <see cref="PlayerContext.GetInputMonitorSnapshot"/>, which samples the device
/// without consuming edges, so it cannot influence gameplay. One monitor per PlayerContext, so a
/// split-screen layout can give each player its own.
///
/// The footer shows the combo (domain, count, finishers, air budget), the running ability with
/// its gravity policy and action windows, and the attack buffer: the waiting press, the world
/// tick it expires on (actor time: hitstop pushes it later) and how the previous press ended.
/// </summary>
public partial class InputMonitor : Control
{
    private const float PanelWidth = 404.0f;
    private const float PanelHeight = 352.0f;
    private const float StickBoxSize = 74.0f;
    private const int FontSize = 11;
    private const float LineHeight = 14.0f;

    private static readonly Color Background = new(0.03f, 0.04f, 0.08f, 0.78f);
    private static readonly Color TextColor = new(0.93f, 0.95f, 1.0f);
    private static readonly Color DimText = new(0.6f, 0.64f, 0.72f);
    private static readonly Color DeadZoneFill = new(0.9f, 0.3f, 0.3f, 0.18f);
    private static readonly Color RawDot = new(1.0f, 1.0f, 1.0f, 0.9f);
    private static readonly Color FilteredDot = new(0.35f, 1.0f, 0.5f);
    private static readonly Color PressedColor = new(1.0f, 0.85f, 0.2f);
    private static readonly Color HeldColor = new(0.3f, 0.85f, 0.4f);
    private static readonly Color ReleasedColor = new(0.95f, 0.45f, 0.35f);
    private static readonly Color IdleColor = new(0.25f, 0.27f, 0.32f);

    private PlayerInputMonitorSnapshot? _snapshot;

    [Export]
    public PlayerContext? Player { get; set; }

    [Export]
    public CombatWorld? World { get; set; }

    public override void _Ready()
    {
        CustomMinimumSize = new Vector2(PanelWidth, PanelHeight);
        Size = CustomMinimumSize;
        MouseFilter = MouseFilterEnum.Ignore;
        Visible = false;
    }

    public void Toggle()
    {
        Visible = !Visible;
    }

    public override void _Process(double delta)
    {
        if (!Visible || Player == null)
        {
            return;
        }

        // Bottom-right corner, recomputed so window resizes keep it in place.
        Vector2 viewport = GetViewportRect().Size;
        Position = new Vector2(viewport.X - PanelWidth - 8.0f, viewport.Y - PanelHeight - 8.0f);
        _snapshot = Player.GetInputMonitorSnapshot();
        QueueRedraw();
    }

    public override void _Draw()
    {
        if (_snapshot == null)
        {
            return;
        }

        PlayerInputMonitorSnapshot snapshot = _snapshot;
        Font font = ThemeDB.FallbackFont;
        DrawRect(new Rect2(Vector2.Zero, new Vector2(PanelWidth, PanelHeight)), Background);

        float y = 14.0f;
        int worldTick = World?.WorldTick ?? 0;
        Text(font, 8, y, $"INPUT MONITOR  P{snapshot.PlayerIndex + 1}   sim tick {worldTick}   frame t={snapshot.LastFrameTick}   [F12]", TextColor);
        y += LineHeight;
        Text(font, 8, y, DescribeSource(snapshot), DimText);
        y += 8.0f;

        InputDeviceDiagnostics? device = snapshot.Device;
        DrawSticks(font, y, device);
        y += StickBoxSize + 30.0f;

        y = DrawButtons(font, y, snapshot);
        DrawHistory(font, y, snapshot);
        Color actionColor = snapshot.ActionButtonState switch
        {
            Combat.ActionButtonState.Ready => HeldColor,
            Combat.ActionButtonState.Waiting => PressedColor,
            _ => DimText,
        };
        Text(font, 8, PanelHeight - 90, snapshot.DefenseDecision, TextColor);
        Text(font, 8, PanelHeight - 76, snapshot.DefenseWindows, TextColor);
        Text(font, 8, PanelHeight - 62, snapshot.DefensePermissions, TextColor);
        Text(font, 8, PanelHeight - 48.0f, snapshot.ActionButtonLine, actionColor);
        Text(font, 8, PanelHeight - 34.0f, snapshot.ComboLine, TextColor);
        Text(font, 8, PanelHeight - 20.0f, snapshot.ActionLine, TextColor);
        Text(font, 8, PanelHeight - 6.0f, DescribeBuffer(snapshot), snapshot.Buffered != null ? TextColor : DimText);
    }

    private static string DescribeBuffer(PlayerInputMonitorSnapshot snapshot)
    {
        string last = snapshot.LastBufferOutcome is { } outcome
            ? $"last t{outcome.WorldTick} {outcome.Result}"
            : "nothing buffered yet";
        if (snapshot.Buffered is not { } command)
        {
            return $"buffer: empty | {last}";
        }

        string frozen = snapshot.PawnHitstopRemaining > 0 ? $", hitstop {snapshot.PawnHitstopRemaining}" : string.Empty;
        return $"buffer: {command.Button} @t{command.CapturedWorldTick} -> expires t{snapshot.BufferExpiresAtWorldTick} ({command.RemainingTicks} left{frozen}) | {last}";
    }

    private static string DescribeSource(PlayerInputMonitorSnapshot snapshot)
    {
        if (snapshot.Device is not { } device)
        {
            return $"source: {snapshot.SourceDescription} (no device)";
        }

        string pad = device.JoypadDevice < 0
            ? "no pad assigned"
            : device.JoypadConnected
                ? $"pad {device.JoypadDevice}: {Trim(device.JoypadName, 34)}"
                : $"pad {device.JoypadDevice}: not connected";
        string keyboard = device.UsesKeyboardAndMouse ? " + keyboard" : string.Empty;
        string pending = device.PendingEdgeCount > 0 ? $"   {device.PendingEdgeCount} edge(s) waiting for next tick" : string.Empty;
        return pad + keyboard + pending;
    }

    private void DrawSticks(Font font, float top, InputDeviceDiagnostics? device)
    {
        InputDeviceDiagnostics d = device ?? default;
        Vector2 frameMove = _snapshot!.LastFrame.MoveStick;
        Vector2 frameLook = _snapshot.LastFrame.LookStick;

        // Left: move stick, per-axis dead zone bands. Right: camera stick, round dead zone plus
        // the camera's own half-tilt lines (KH2: each axis does nothing below 0.5).
        Vector2 leftOrigin = new(8.0f, top);
        DrawStickBox(leftOrigin, device.HasValue ? d.RawMoveStick : null, device.HasValue ? d.FilteredMoveStick : frameMove, d.MoveStickAxisDeadZone, axisDeadZone: true);
        float textX = leftOrigin.X + StickBoxSize + 8.0f;
        Text(font, textX, top + 10, "L move", TextColor);
        Text(font, textX, top + 24, device.HasValue ? $"raw  {Format(d.RawMoveStick)}" : "raw  - (no device)", DimText);
        Text(font, textX, top + 38, $"used {Format(device.HasValue ? d.FilteredMoveStick : frameMove)}", FilteredDot);
        Text(font, textX, top + 52, device.HasValue ? $"dz {d.MoveStickAxisDeadZone:0.00}/axis" : "dz -", DimText);
        Text(font, textX, top + 66, $"tick {Format(frameMove)}", DimText);

        Vector2 rightOrigin = new(206.0f, top);
        DrawStickBox(rightOrigin, device.HasValue ? d.RawLookStick : null, device.HasValue ? d.FilteredLookStick : frameLook, d.LookStickRadialDeadZone, axisDeadZone: false);
        textX = rightOrigin.X + StickBoxSize + 8.0f;
        Text(font, textX, top + 10, "R camera", TextColor);
        Text(font, textX, top + 24, device.HasValue ? $"raw  {Format(d.RawLookStick)}" : "raw  - (no device)", DimText);
        Text(font, textX, top + 38, $"used {Format(device.HasValue ? d.FilteredLookStick : frameLook)}", FilteredDot);
        Text(font, textX, top + 52, device.HasValue ? $"dz {d.LookStickRadialDeadZone:0.00} round" : "dz -", DimText);
        Text(font, textX, top + 66, "cam acts > 0.50", DimText);

        float triggerY = top + StickBoxSize + 8.0f;
        DrawTrigger(font, new Vector2(8.0f, triggerY), "LT", d.LeftTrigger, d.TriggerActionDeadZone);
        DrawTrigger(font, new Vector2(206.0f, triggerY), "RT", d.RightTrigger, d.TriggerActionDeadZone);
    }

    private void DrawStickBox(Vector2 origin, Vector2? raw, Vector2 filtered, float deadZone, bool axisDeadZone)
    {
        float half = StickBoxSize * 0.5f;
        Vector2 center = origin + new Vector2(half, half);
        DrawRect(new Rect2(origin, new Vector2(StickBoxSize, StickBoxSize)), new Color(0, 0, 0, 0.35f));
        if (axisDeadZone)
        {
            float band = deadZone * half;
            DrawRect(new Rect2(center.X - band, origin.Y, band * 2.0f, StickBoxSize), DeadZoneFill);
            DrawRect(new Rect2(origin.X, center.Y - band, StickBoxSize, band * 2.0f), DeadZoneFill);
        }
        else
        {
            DrawCircle(center, deadZone * half, DeadZoneFill);
            Color threshold = new(1, 1, 1, 0.15f);
            DrawLine(center + new Vector2(-half * 0.5f, -half), center + new Vector2(-half * 0.5f, half), threshold);
            DrawLine(center + new Vector2(half * 0.5f, -half), center + new Vector2(half * 0.5f, half), threshold);
            DrawLine(center + new Vector2(-half, -half * 0.5f), center + new Vector2(half, -half * 0.5f), threshold);
            DrawLine(center + new Vector2(-half, half * 0.5f), center + new Vector2(half, half * 0.5f), threshold);
        }

        DrawArc(center, half - 1.0f, 0.0f, Mathf.Tau, 40, new Color(1, 1, 1, 0.35f), 1.0f);
        DrawLine(center + new Vector2(-half, 0), center + new Vector2(half, 0), new Color(1, 1, 1, 0.12f));
        DrawLine(center + new Vector2(0, -half), center + new Vector2(0, half), new Color(1, 1, 1, 0.12f));

        // Stick space has +Y up; screen space has +Y down. Hollow = raw, solid = what gameplay uses.
        if (raw is { } rawValue)
        {
            DrawArc(center + new Vector2(rawValue.X, -rawValue.Y) * (half - 3.0f), 4.0f, 0.0f, Mathf.Tau, 12, RawDot, 1.5f);
        }

        DrawCircle(center + new Vector2(filtered.X, -filtered.Y) * (half - 3.0f), 3.0f, FilteredDot);
    }

    private void DrawTrigger(Font font, Vector2 origin, string label, float value, float threshold)
    {
        const float width = 120.0f;
        Text(font, origin.X, origin.Y + 9, label, TextColor);
        var bar = new Rect2(origin + new Vector2(22, 1), new Vector2(width, 9));
        DrawRect(bar, new Color(0, 0, 0, 0.35f));
        DrawRect(new Rect2(bar.Position, new Vector2(width * Mathf.Clamp(value, 0, 1), 9)), value >= threshold ? HeldColor : DimText);
        float marker = bar.Position.X + width * threshold;
        DrawLine(new Vector2(marker, bar.Position.Y - 1), new Vector2(marker, bar.End.Y + 1), PressedColor);
        Text(font, bar.End.X + 6, origin.Y + 9, $"{value:0.00}", DimText);
    }

    private float DrawButtons(Font font, float top, PlayerInputMonitorSnapshot snapshot)
    {
        Text(font, 8, top + 10, $"tick {snapshot.LastFrameTick}:", DimText);
        float x = 62.0f;
        float y = top;
        foreach ((string label, ButtonState state) in snapshot.LastFrame.NamedButtons())
        {
            Color color = state.Pressed ? PressedColor : state.Released ? ReleasedColor : state.Held ? HeldColor : IdleColor;
            string mark = state.Pressed ? "P" : state.Released ? "R" : state.Held ? "H" : "·";
            string chip = $"{label} {mark}";
            float chipWidth = font.GetStringSize(chip, HorizontalAlignment.Left, -1, FontSize).X + 8.0f;
            if (x + chipWidth > PanelWidth - 6.0f)
            {
                x = 62.0f;
                y += 16.0f;
            }

            DrawRect(new Rect2(x, y, chipWidth, 14), new Color(color, 0.28f));
            Text(font, x + 4, y + 11, chip, color);
            x += chipWidth + 4.0f;
        }

        y += 18.0f;
        string held = snapshot.Device is { } device && device.HeldActions.Count > 0
            ? string.Join(" ", device.HeldActions)
            : "-";
        Text(font, 8, y + 10, $"live held: {Trim(held, 58)}", DimText);
        return y + 16.0f;
    }

    private void DrawHistory(Font font, float top, PlayerInputMonitorSnapshot snapshot)
    {
        Text(font, 8, top + 10, "history:", DimText);
        float columnWidth = (PanelWidth - 70.0f) / 2.0f;
        for (int index = 0; index < snapshot.RecentEdges.Count; index++)
        {
            // Newest first, two columns of five.
            InputEdgeRecord edge = snapshot.RecentEdges[snapshot.RecentEdges.Count - 1 - index];
            float x = 62.0f + (index / 5) * columnWidth;
            float y = top + 10 + (index % 5) * 12.0f;
            string arrow = edge.Pressed ? "down" : "up";
            Text(font, x, y, $"t={edge.WorldTick} {edge.Button} {arrow}", edge.Pressed ? PressedColor : ReleasedColor);
        }
    }

    private void Text(Font font, float x, float y, string text, Color color)
    {
        DrawString(font, new Vector2(x, y), text, HorizontalAlignment.Left, -1, FontSize, color);
    }

    private static string Format(Vector2 value) => $"({value.X,5:0.00},{value.Y,5:0.00})";

    private static string Trim(string text, int length) => text.Length <= length ? text : text[..(length - 1)] + "…";
}
