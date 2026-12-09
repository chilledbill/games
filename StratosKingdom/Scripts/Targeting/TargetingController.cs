using System.Collections.Generic;
using Godot;
using StratosKingdom.Characters;
using StratosKingdom.Core;
using StratosKingdom.InputSystem;

namespace StratosKingdom.Targeting;

/// <summary>
/// Per-player target selection (Master v2.1 §5.1). Two deliberately separate concepts:
/// <list type="bullet">
/// <item><b>Soft target</b> (automatic): re-evaluated every tick while there is no hard lock;
/// the candidate an attack would use. Shown with the small blue reticle.</item>
/// <item><b>Hard lock</b> (manual): toggled with R1/Tab, kept until released, out of release
/// range or invalid; switched with R2 + right stick (Z/C on keyboard). Large orange reticle and
/// lock-on camera.</item>
/// </list>
/// Runs in phase 1 after input is gathered, using positions from the end of the previous tick.
/// It never moves the actor and never starts actions.
/// </summary>
public partial class TargetingController : Node
{
    // Reused for every line-of-sight ray (no per-candidate allocation).
    private readonly PhysicsRayQueryParameters3D _lineOfSight = new() { CollisionMask = CollisionLayers.LineOfSightBlockers };

    private readonly List<TargetCandidate> _candidates = new();
    private CombatActor? _self;
    private TraceLog? _trace;
    private bool _switchStickLatched;

    [Export]
    public TargetingSettings? Settings { get; set; }

    public ActorId SoftTarget { get; private set; } = ActorId.None;

    public ActorId HardLock { get; private set; } = ActorId.None;

    /// <summary>Hard lock when valid, otherwise the soft target.</summary>
    public ActorId PrimaryTarget => HardLock.IsValid ? HardLock : SoftTarget;

    public bool IsHardLocked => HardLock.IsValid;

    public IReadOnlyList<CandidateEvaluation> LastSoftEvaluations { get; private set; } = new List<CandidateEvaluation>();

    public string LastEventDescription { get; private set; } = string.Empty;

    public IReadOnlyList<TargetCandidate> LastCandidates => _candidates;

    public void Initialize(CombatActor self, TraceLog? trace)
    {
        _self = self;
        _trace = trace;
        if (Settings == null)
        {
            GD.PushError($"[Targeting {self.Id}] No TargetingSettings assigned; using code defaults.");
            Settings = new TargetingSettings();
        }
    }

    public void ReloadSettings(TargetingSettings settings)
    {
        Settings = settings;
    }

    /// <summary>Phase 1 update.</summary>
    public void Tick(int worldTick, in InputFrame input, IReadOnlyList<CombatActor> actors)
    {
        if (_self == null || Settings == null)
        {
            return;
        }

        Vector3 origin = _self.GlobalPosition;
        BuildCandidates(actors);

        MaintainHardLock(worldTick, origin);
        HandleLockButton(worldTick, input, origin);
        HandleTargetSwitch(worldTick, input, origin);
        UpdateSoftTarget(worldTick, origin);
    }

    public TargetCandidate? FindCandidate(ActorId id)
    {
        foreach (TargetCandidate candidate in _candidates)
        {
            if (candidate.Id == id)
            {
                return candidate;
            }
        }

        return null;
    }

    internal void ForgetActor(ActorId id, int worldTick)
    {
        _candidates.RemoveAll(candidate => candidate.Id == id);
        if (SoftTarget == id)
        {
            SoftTarget = ActorId.None;
        }

        if (HardLock == id)
        {
            ReleaseHardLock(worldTick, "target removed");
        }

        if (LastSoftEvaluations is List<CandidateEvaluation> evaluations)
        {
            evaluations.RemoveAll(evaluation => evaluation.Id == id);
        }
    }

    public void ResetRuntimeState()
    {
        SoftTarget = ActorId.None;
        HardLock = ActorId.None;
        _candidates.Clear();
        LastSoftEvaluations = new List<CandidateEvaluation>();
        _switchStickLatched = false;
        LastEventDescription = string.Empty;
    }

    private void BuildCandidates(IReadOnlyList<CombatActor> actors)
    {
        _candidates.Clear();
        if (_self == null)
        {
            return;
        }

        Vector3 eye = _self.ChestPosition;
        PhysicsDirectSpaceState3D space = _self.GetWorld3D().DirectSpaceState;
        foreach (CombatActor actor in actors)
        {
            if (actor == _self || actor.Team == _self.Team || actor.Targetable is not { IsTargetable: true } targetable)
            {
                continue;
            }

            Vector3 targetPoint = targetable.TargetPoint;
            _lineOfSight.From = eye;
            _lineOfSight.To = targetPoint;
            bool visible = space.IntersectRay(_lineOfSight).Count == 0;
            _candidates.Add(new TargetCandidate(
                actor.Id, actor.DisplayName, actor.GlobalPosition, targetPoint, targetable.CameraPoint, targetable.Radius, visible));
        }
    }

    private void MaintainHardLock(int worldTick, Vector3 origin)
    {
        if (!HardLock.IsValid)
        {
            return;
        }

        if (!TargetSelector.IsLockStillValid(origin, FindCandidate(HardLock), Settings!, out string reason))
        {
            ReleaseHardLock(worldTick, reason);
        }
    }

    private void HandleLockButton(int worldTick, in InputFrame input, Vector3 origin)
    {
        if (!input.LockOn.Pressed)
        {
            return;
        }

        if (HardLock.IsValid)
        {
            ReleaseHardLock(worldTick, "lock button");
            return;
        }

        ActorId chosen = TargetSelector.SelectLockTarget(origin, _candidates, Settings!);
        if (chosen.IsValid)
        {
            HardLock = chosen;
            Report(worldTick, $"hard lock acquired: {NameOf(chosen)} ({origin.DistanceTo(FindCandidate(chosen)!.Value.Feet):0.00} m)");
        }
        else
        {
            Report(worldTick, $"lock rejected: no target within {Settings!.HardLockRangeMeters:0.0} m");
        }
    }

    private void HandleTargetSwitch(int worldTick, in InputFrame input, Vector3 origin)
    {
        SwitchDirection? direction = null;
        if (input.TargetSwitchLeft.Pressed)
        {
            direction = SwitchDirection.Left;
        }
        else if (input.TargetSwitchRight.Pressed)
        {
            direction = SwitchDirection.Right;
        }

        // R2 + right stick: one switch per flick past the threshold.
        float stickX = input.TargetModifierHeld ? input.LookStick.X : 0.0f;
        if (Mathf.Abs(stickX) >= Settings!.SwitchStickThreshold)
        {
            if (!_switchStickLatched)
            {
                direction = stickX > 0.0f ? SwitchDirection.Right : SwitchDirection.Left;
                _switchStickLatched = true;
            }
        }
        else
        {
            _switchStickLatched = false;
        }

        if (direction == null)
        {
            return;
        }

        if (!HardLock.IsValid)
        {
            Report(worldTick, "switch ignored: no hard lock");
            return;
        }

        ActorId next = TargetSelector.SelectSwitchTarget(origin, HardLock, _candidates, Settings, direction.Value);
        if (next.IsValid)
        {
            Report(worldTick, $"hard lock switched {direction}: {NameOf(HardLock)} -> {NameOf(next)}");
            HardLock = next;
        }
        else
        {
            Report(worldTick, $"switch {direction}: no other target that way");
        }
    }

    private void UpdateSoftTarget(int worldTick, Vector3 origin)
    {
        LastSoftEvaluations = TargetSelector.EvaluateSoftCandidates(origin, _self!.FacingYaw, _candidates, Settings!);
        ActorId soft = HardLock.IsValid ? ActorId.None : TargetSelector.PickSoftTarget(LastSoftEvaluations);
        if (soft != SoftTarget)
        {
            _trace?.Add(worldTick, _self.Id, TraceCategory.Targeting, $"soft target {NameOf(SoftTarget)} -> {NameOf(soft)}");
            SoftTarget = soft;
        }
    }

    private void ReleaseHardLock(int worldTick, string reason)
    {
        Report(worldTick, $"hard lock released ({NameOf(HardLock)}): {reason}");
        HardLock = ActorId.None;
    }

    private void Report(int worldTick, string message)
    {
        LastEventDescription = $"t={worldTick} {message}";
        _trace?.Add(worldTick, _self?.Id ?? ActorId.None, TraceCategory.Targeting, message);
    }

    private string NameOf(ActorId id)
    {
        if (!id.IsValid)
        {
            return "none";
        }

        TargetCandidate? candidate = FindCandidate(id);
        return candidate != null ? $"{candidate.Value.Name}({id})" : id.ToString();
    }
}
