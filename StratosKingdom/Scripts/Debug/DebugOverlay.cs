using System.Linq;
using System.Text;
using Godot;
using StratosKingdom.Abilities;
using StratosKingdom.Camera;
using StratosKingdom.Characters;
using StratosKingdom.Combat;
using StratosKingdom.Core;
using StratosKingdom.Targeting;

namespace StratosKingdom.Debug;

/// <summary>
/// Combat Lab text overlay. Reads simulation state and never writes it (GAS-Lite §6). Refreshes
/// at a limited rate so it costs little on a laptop. Times are shown in ticks and milliseconds;
/// reference units are shown next to meters where it helps comparison with KH2 data.
/// </summary>
public partial class DebugOverlay : Label
{
    public enum OverlayMode
    {
        Compact,
        Full,
        Hidden,
    }

    private double _refreshTimer;

    [Export]
    public CombatWorld? World { get; set; }

    [Export]
    public PlayerContext? Player { get; set; }

    [Export]
    public Label? BuildLabel { get; set; }

    [Export(PropertyHint.Range, "1,60,1")]
    public float RefreshesPerSecond { get; set; } = 12.0f;

    /// <summary>F1 cycles Compact (default) -> Full -> Hidden.</summary>
    public OverlayMode Mode { get; private set; } = OverlayMode.Compact;

    public void CycleMode()
    {
        Mode = Mode switch
        {
            OverlayMode.Compact => OverlayMode.Full,
            OverlayMode.Full => OverlayMode.Hidden,
            _ => OverlayMode.Compact,
        };
        Visible = Mode != OverlayMode.Hidden;
        _refreshTimer = 0.0;
    }

    /// <summary>Extra lines supplied by the Combat Lab (layout name, FPS cap, last export path).</summary>
    public string LabStatus { get; set; } = string.Empty;
    public bool WalkInPending { get; set; }

    public override void _Ready()
    {
        if (BuildLabel != null)
        {
            string name = (string)ProjectSettings.GetSetting("application/config/name");
            string version = (string)ProjectSettings.GetSetting("application/config/version");
            BuildLabel.Text = $"{name} / Combat Lab / v{version} - Milestone 4";
        }

        AddThemeFontSizeOverride("font_size", 12);
        AddThemeColorOverride("font_color", new Color(0.95f, 0.97f, 1.0f));
        AddThemeColorOverride("font_shadow_color", new Color(0, 0, 0, 0.9f));
        AddThemeConstantOverride("shadow_offset_x", 1);
        AddThemeConstantOverride("shadow_offset_y", 1);
        var background = new StyleBoxFlat { BgColor = new Color(0.03f, 0.04f, 0.08f, 0.72f) };
        background.SetContentMarginAll(8);
        AddThemeStyleboxOverride("normal", background);
        Position = new Vector2(8, 8);
        MouseFilter = MouseFilterEnum.Ignore;
    }

    public override void _Process(double delta)
    {
        _refreshTimer -= delta;
        if (_refreshTimer > 0.0 || !Visible)
        {
            return;
        }

        _refreshTimer = 1.0 / RefreshesPerSecond;
        Text = BuildText();
    }

    private string BuildText()
    {
        if (World == null || Player?.Pawn == null)
        {
            return "Combat Lab: world or player not wired.";
        }

        CombatActor pawn = Player.Pawn;
        if (Mode == OverlayMode.Compact)
        {
            return BuildCompactText(pawn);
        }

        var text = new StringBuilder();
        string runState = World.IsPaused ? "PAUSED (F7 step)" : World.SlowMotionFactor < 1.0f ? $"SLOW x{World.SlowMotionFactor:0.00}" : "running";
        text.AppendLine("STRATOS KINGDOM · Combat Lab · Milestone 4: aerial combat");
        text.AppendLine($"render {Engine.GetFramesPerSecond():0} fps | sim 60 Hz | world tick {World.WorldTick} | {runState} | sim cost {World.LastTickMilliseconds:0.00} ms");
        if (!string.IsNullOrEmpty(LabStatus))
        {
            text.AppendLine(LabStatus);
        }

        AppendMovement(text, pawn);
        AppendAction(text, pawn);
        AppendCombat(text, pawn);
        AppendCamera(text);
        AppendTargeting(text, pawn);
        AppendRecentEvents(text);
        return text.ToString();
    }

    /// <summary>Four lines: clock, movement, action, targeting.</summary>
    private string BuildCompactText(CombatActor pawn)
    {
        var text = new StringBuilder();
        string runState = World!.IsPaused ? "PAUSED" : World.SlowMotionFactor < 1.0f ? $"SLOW x{World.SlowMotionFactor:0.00}" : "run";
        text.AppendLine($"tick {World.WorldTick} | {runState} | {Engine.GetFramesPerSecond():0} fps | F1 more");
        if (WalkInPending)
        {
            text.AppendLine("Walk forward (W / left stick) to spawn enemies");
        }
        if (pawn.Movement != null)
        {
            LocomotionModel model = pawn.Movement.Model;
            string air = pawn.Movement.IsGrounded ? "ground" : model.Arc is { IsRising: true } ? "rising" : "falling";
            text.AppendLine($"{air} {model.LastSpeedClass} {model.HorizontalVelocity.Length() * Kh2Units.TicksPerSecond:0.0} m/s | h {pawn.Movement.LastHeightAboveGround:0.00} m");
        }

        if (pawn.Abilities != null)
        {
            string rejection = pawn.Abilities.RecentRejections.Count > 0
                ? $" | last refusal: {pawn.Abilities.RecentRejections.Last().AbilityId} {ActivationResult.ToReasonCode(pawn.Abilities.RecentRejections.Last().Result.Failure)}"
                : string.Empty;
            text.AppendLine($"{pawn.Abilities.DescribeActive()}{rejection}");
        }

        if (pawn.Combo != null)
        {
            text.AppendLine(DescribeCombo(pawn));
        }

        if (pawn.Targeting != null)
        {
            text.AppendLine($"soft {Describe(pawn.Targeting.SoftTarget)} | lock {Describe(pawn.Targeting.HardLock)}");
        }

        AppendEnemyStates(text);
        return text.ToString();
    }

    private void AppendEnemyStates(StringBuilder text)
    {
        foreach (CombatActor actor in World!.Actors.Where(actor => actor.Brain != null).Take(4))
        {
            text.AppendLine($"{actor.DisplayName} ({actor.Id}): {actor.Brain!.State}");
        }
    }

    private static string DescribeCombo(CombatActor pawn)
    {
        ComboComponent combo = pawn.Combo!;
        string buffer = pawn.AttackBuffer.Command is { } command
            ? $" | buffered {command.Button} ({command.RemainingTicks} t left)"
            : string.Empty;
        if (combo.State.Count == 0)
        {
            return $"combo: none{(string.IsNullOrEmpty(combo.LastComboSummary) ? string.Empty : $" ({combo.LastComboSummary})")}{buffer}";
        }

        string connected = pawn.Abilities?.ActiveExecution?.Melee is { } melee ? (melee.Connected ? "connected" : "no contact yet") : string.Empty;
        string domain = combo.State.Air ? "AIR COMBO" : "COMBO";
        string carry = combo.State.AirCarry ? " | carried through the fall" : string.Empty;
        return $"{domain} count {combo.State.Count}/{combo.MaxCountFor(combo.State.Air)} finishers {combo.State.Finishers} | step {combo.State.StepsThisCombo} hits {combo.State.HitsThisCombo} | {connected}{carry} | gravity {pawn.Movement?.Gravity}{buffer}";
    }

    private void AppendCombat(StringBuilder text, CombatActor pawn)
    {
        if (pawn.Combo == null || World == null)
        {
            return;
        }

        text.AppendLine(DescribeCombo(pawn) + (pawn.Combo.ComboMaster ? " | Combo Master" : string.Empty));
        if (pawn.Combo.LastReport is { } report)
        {
            string choice = report.Choice?.ToString() ?? "nothing";
            text.AppendLine($"   last press t={report.WorldTick}: count {report.Count}/{report.MaxCount} {(report.FromAttack ? (report.PreviousConnected ? "after a connected swing" : "after a whiff") : "from free state")} -> {choice} [{report.Result}]");
            foreach (ComboRowVerdict verdict in report.Verdicts)
            {
                text.AppendLine($"     row {verdict.RowId} ({verdict.Motion}): {verdict.Reason}");
            }
        }

        foreach (HitResult result in World.Resolver.RecentResults.Reverse().Take(3))
        {
            text.AppendLine($"   hit {result}");
        }

        var targets = new StringBuilder("   targets:");
        foreach (CombatActor actor in World.Actors)
        {
            if (actor == pawn || actor.Abilities == null)
            {
                continue;
            }

            string state = actor.Brain?.State.ToString()
                ?? (actor.IsDefeated ? "DEFEATED" : actor.Abilities.ActiveExecution?.Ability.Id.ToString() ?? "idle");
            string stop = actor.HitstopRemaining > 0 ? $" stop {actor.HitstopRemaining}" : string.Empty;
            targets.Append($" {actor.DisplayName}({actor.Id}) hp {actor.Abilities.Attributes.Hp} {state}{stop} |");
        }

        text.AppendLine(targets.ToString().TrimEnd('|', ' '));
    }

    private static void AppendMovement(StringBuilder text, CombatActor pawn)
    {
        MovementController? movement = pawn.Movement;
        if (movement == null)
        {
            return;
        }

        LocomotionModel model = movement.Model;
        Vector3 position = pawn.GlobalPosition;
        float horizontalSpeed = model.HorizontalVelocity.Length() * Kh2Units.TicksPerSecond;
        float verticalSpeed = model.VerticalVelocity * Kh2Units.TicksPerSecond;
        string air = movement.IsGrounded ? "GROUNDED" : model.Arc is { IsRising: true } ? "AIRBORNE rising" : "AIRBORNE falling";
        text.AppendLine($"P1 {air} | pos ({position.X:0.00}, {position.Y:0.00}, {position.Z:0.00}) m | height {movement.LastHeightAboveGround:0.00} m ({Kh2Units.MetersToUnits(movement.LastHeightAboveGround):0} u)");
        text.AppendLine($"   speed H {horizontalSpeed:0.00} m/s ({model.LastSpeedClass}) V {verticalSpeed:0.00} m/s | facing {Mathf.RadToDeg(model.FacingYaw):0}° | {model.Arc?.ToString() ?? "no arc"} | vel tick {(model.IsVelocityUpdateTick ? "next" : "held")}");
        text.AppendLine($"   stick {pawn.CurrentInput.MoveStick.Length():0.00} | motion {movement.LastAppliedRequest.Horizontal} | intended {movement.LastIntendedDisplacement.Length() * 100:0.0} u/tick actual {movement.LastActualDisplacement.Length() * 100:0.0} u/tick");
    }

    private static void AppendAction(StringBuilder text, CombatActor pawn)
    {
        AbilitySystemComponent? abilities = pawn.Abilities;
        if (abilities == null)
        {
            return;
        }

        text.AppendLine($"ACTION {abilities.DescribeActive()} | tags {abilities.Tags.Describe()}");
        RejectedRequest[] rejections = abilities.RecentRejections.Reverse().Take(3).ToArray();
        foreach (RejectedRequest rejection in rejections)
        {
            text.AppendLine($"   rejected t={rejection.WorldTick} {rejection.AbilityId}: {rejection.Result} [{rejection.Source}]");
        }
    }

    private void AppendCamera(StringBuilder text)
    {
        Kh2CameraModel? camera = Player?.CameraRig?.Model;
        if (camera == null)
        {
            return;
        }

        string mode = camera.IsLockFraming ? "LOCK-ON framing" : "free follow";
        text.AppendLine($"CAMERA {mode} | yaw {Mathf.RadToDeg(camera.Yaw):0}° goal {Mathf.RadToDeg(camera.GoalYaw):0}° | dist {camera.Distance:0.00} m ({Kh2Units.MetersToUnits(camera.Distance):0} u) | auto-swing {(Player!.CameraRig!.AutoSwingBehind ? "on" : "off")}{(camera.LastTickWallHit ? " | WALL pull-in" : string.Empty)}");
    }

    private void AppendTargeting(StringBuilder text, CombatActor pawn)
    {
        TargetingController? targeting = pawn.Targeting;
        if (targeting == null || World == null)
        {
            return;
        }

        text.AppendLine($"TARGET soft(auto) {Describe(targeting.SoftTarget)} | hard(lock) {Describe(targeting.HardLock)} | {targeting.LastEventDescription}");
        foreach (CandidateEvaluation evaluation in targeting.LastSoftEvaluations.Take(3))
        {
            string mark = evaluation.Eligible ? $"#{evaluation.Rank}" : "x";
            text.AppendLine($"   {mark} {evaluation.Name}({evaluation.Id}) {evaluation.PlanarDistance:0.00} m {evaluation.FacingAngleDegrees:0}° {evaluation.Reason}");
        }
    }

    private void AppendRecentEvents(StringBuilder text)
    {
        if (World == null)
        {
            return;
        }

        foreach (TraceEntry entry in World.Trace.Recent(4))
        {
            text.AppendLine($"   · t={entry.WorldTick} {entry.Actor} {entry.Category}: {entry.Message}");
        }
    }

    private string Describe(ActorId id)
    {
        if (!id.IsValid || World == null)
        {
            return "none";
        }

        CombatActor? actor = World.FindActor(id);
        return actor == null ? id.ToString() : $"{actor.DisplayName}({id})";
    }
}
