using System.Collections.Generic;
using Godot;
using StratosKingdom.Camera;
using StratosKingdom.Characters;
using StratosKingdom.InputSystem;
using StratosKingdom.Targeting;

namespace StratosKingdom.Core;

/// <summary>
/// Binds one local player slot together (Master v2.1 §4): device input, controlled pawn,
/// camera and target indicators. Everything per-player lives here or on the pawn, never in a
/// global singleton, so a second context can be added for split-screen later
/// (Runtime v0.2 §6). Single-player uses one context.
/// </summary>
public partial class PlayerContext : Node
{
    private const int InputHistoryLength = 600;

    private readonly Queue<(int Tick, InputFrame Frame)> _inputHistory = new();
    private readonly List<TargetableComponent> _indicatorsShown = new();
    private ICommandSource? _commandSource;

    [Export]
    public int PlayerIndex { get; set; }

    [Export]
    public CombatActor? Pawn { get; set; }

    [Export]
    public PlayerInputSource? DeviceInput { get; set; }

    [Export]
    public CameraRig? CameraRig { get; set; }

    public InputFrame LastFrame { get; private set; }

    /// <summary>World tick of <see cref="LastFrame"/>; -1 before the first tick.</summary>
    public int LastFrameTick { get; private set; } = -1;

    public IEnumerable<(int Tick, InputFrame Frame)> InputHistory => _inputHistory;

    public string CommandSourceDescription => _commandSource?.Describe() ?? "none";

    public void Initialize()
    {
        _commandSource ??= DeviceInput;
        if (Pawn == null)
        {
            GD.PushError($"[PlayerContext {PlayerIndex}] No pawn assigned.");
            return;
        }

        CameraRig?.Initialize(Pawn);
    }

    /// <summary>Replaces the command source (tests, replays). Clears its pending input.</summary>
    public void SetCommandSource(ICommandSource source)
    {
        _commandSource = source;
        source.ClearPendingInput();
    }

    /// <summary>Phase 1: capture this tick's command and make the move stick camera-relative.</summary>
    public void GatherIntent(int worldTick)
    {
        if (Pawn == null || _commandSource == null)
        {
            return;
        }

        InputFrame frame = _commandSource.CaptureFrame(worldTick);
        frame = frame with { MoveWorld = ToWorldMove(frame) };
        LastFrame = frame;
        LastFrameTick = worldTick;
        Pawn.SetCommand(frame);

        _inputHistory.Enqueue((worldTick, frame));
        while (_inputHistory.Count > InputHistoryLength)
        {
            _inputHistory.Dequeue();
        }
    }

    /// <summary>Phase 7: camera and per-player indicators, after every body moved.</summary>
    public void UpdatePresentation(int worldTick, IReadOnlyList<CombatActor> actors)
    {
        if (Pawn == null)
        {
            return;
        }

        Vector3? lockPoint = null;
        TargetingController? targeting = Pawn.Targeting;
        if (targeting != null && targeting.IsHardLocked)
        {
            lockPoint = targeting.FindCandidate(targeting.HardLock)?.CameraPoint;
        }

        CameraRig?.TickCamera(LastFrame, lockPoint);
        UpdateTargetIndicators(actors);
    }

    public void ResetRuntimeState()
    {
        _commandSource?.ClearPendingInput();
        _inputHistory.Clear();
        LastFrame = InputFrame.Neutral;
        LastFrameTick = -1;
        ClearIndicators();
        CameraRig?.SnapBehindSubject();
    }

    /// <summary>
    /// Read-only input diagnostics for this player slot (Combat Lab Input Monitor; one per
    /// player for future split-screen). Built from the frames this context already captured and,
    /// for a device source, a side-effect-free device sample. Never changes input state.
    /// </summary>
    public PlayerInputMonitorSnapshot GetInputMonitorSnapshot(int maximumEdges = 10)
    {
        var edges = new List<InputEdgeRecord>();
        foreach ((int tick, InputFrame frame) in _inputHistory)
        {
            foreach ((string label, ButtonState state) in frame.NamedButtons())
            {
                if (state.Pressed)
                {
                    edges.Add(new InputEdgeRecord(tick, label, true));
                }

                if (state.Released)
                {
                    edges.Add(new InputEdgeRecord(tick, label, false));
                }
            }
        }

        if (edges.Count > maximumEdges)
        {
            edges.RemoveRange(0, edges.Count - maximumEdges);
        }

        // Only the device source has hardware to sample; scripted sources report frames only.
        InputDeviceDiagnostics? device = _commandSource == DeviceInput && DeviceInput != null
            ? DeviceInput.SampleDiagnostics()
            : null;
        BufferedCommand? buffered = Pawn?.AttackBuffer.Command;
        int hitstop = Pawn?.HitstopRemaining ?? 0;
        return new PlayerInputMonitorSnapshot(PlayerIndex, CommandSourceDescription, LastFrameTick, LastFrame, device, edges)
        {
            Buffered = buffered,
            BufferExpiresAtWorldTick = buffered != null ? LastFrameTick + buffered.RemainingTicks + hitstop : null,
            LastBufferOutcome = Pawn?.AttackBuffer.LastOutcome,
            PawnHitstopRemaining = hitstop,
        };
    }

    private Vector2 ToWorldMove(in InputFrame frame)
    {
        if (frame.MoveStickIsWorldSpace)
        {
            return frame.MoveStick;
        }

        // Stick +Y is "away from the camera", +X is "camera right".
        Vector2 forward = CameraRig?.LogicalViewForward ?? new Vector2(0.0f, -1.0f);
        var right = new Vector2(-forward.Y, forward.X);
        return right * frame.MoveStick.X + forward * frame.MoveStick.Y;
    }

    private void UpdateTargetIndicators(IReadOnlyList<CombatActor> actors)
    {
        ClearIndicators();
        TargetingController? targeting = Pawn?.Targeting;
        if (targeting == null)
        {
            return;
        }

        foreach (CombatActor actor in actors)
        {
            if (actor.Targetable == null)
            {
                continue;
            }

            if (actor.Id == targeting.HardLock)
            {
                actor.Targetable.SetIndicator(TargetIndicatorState.Hard);
                _indicatorsShown.Add(actor.Targetable);
            }
            else if (actor.Id == targeting.SoftTarget)
            {
                actor.Targetable.SetIndicator(TargetIndicatorState.Soft);
                _indicatorsShown.Add(actor.Targetable);
            }
        }
    }

    private void ClearIndicators()
    {
        foreach (TargetableComponent targetable in _indicatorsShown)
        {
            if (IsInstanceValid(targetable))
            {
                targetable.SetIndicator(TargetIndicatorState.None);
            }
        }

        _indicatorsShown.Clear();
    }
}
