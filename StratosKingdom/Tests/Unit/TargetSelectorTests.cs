using System.Collections.Generic;
using Godot;
using StratosKingdom.Core;
using StratosKingdom.Targeting;
using StratosKingdom.Tests.Framework;

namespace StratosKingdom.Tests.Unit;

public static class TargetSelectorTests
{
    private static readonly TargetingSettings Settings = new();

    public static IEnumerable<UnitTestCase> All()
    {
        yield return new UnitTestCase("TGT-01", "Soft target: nearest eligible; range, facing cone and occlusion explained", SoftTargetRules);
        yield return new UnitTestCase("TGT-02", "Identical distances resolve by lower actor ID (deterministic)", TieBreak);
        yield return new UnitTestCase("TGT-03", "Hard lock: nearest within 12 m, no facing preference", LockAcquisition);
        yield return new UnitTestCase("TGT-04", "Switch right/left picks the smallest turn that way; none -> no change", SwitchDirectionRules);
        yield return new UnitTestCase("TGT-05", "Lock is released beyond 15 m or when the target is gone", LockRelease);
    }

    private static TargetCandidate Candidate(int id, float x, float z, bool visible = true)
    {
        var feet = new Vector3(x, 0, z);
        return new TargetCandidate(new ActorId(id), $"T{id}", feet, feet + Vector3.Up, feet + Vector3.Up * 1.2f, 0.4f, visible);
    }

    private static void SoftTargetRules(TestContext t)
    {
        // Player at origin facing -Z (yaw 0).
        var candidates = new List<TargetCandidate>
        {
            Candidate(2, 0, -2.0f),            // ahead, 2 m: eligible
            Candidate(3, 0, -1.0f, false),     // ahead, 1 m but occluded
            Candidate(4, 0, 1.5f),             // directly behind, 1.5 m: outside the facing cone
            Candidate(5, 0, -5.0f),            // ahead, out of soft range
        };
        List<CandidateEvaluation> ranked = TargetSelector.EvaluateSoftCandidates(Vector3.Zero, 0.0f, candidates, Settings);
        t.Equal(new ActorId(2), TargetSelector.PickSoftTarget(ranked), "nearest eligible");
        t.True(ranked.Find(e => e.Id.Value == 3).Reason.Contains("occluded"), "occlusion reason");
        t.True(ranked.Find(e => e.Id.Value == 4).Reason.Contains("facing"), "facing reason");
        t.True(ranked.Find(e => e.Id.Value == 5).Reason.Contains("range"), "range reason");
        t.Equal(1, ranked.Find(e => e.Id.Value == 2).Rank, "rank 1");

        List<CandidateEvaluation> turned = TargetSelector.EvaluateSoftCandidates(Vector3.Zero, Mathf.Pi, candidates, Settings);
        t.Equal(new ActorId(4), TargetSelector.PickSoftTarget(turned), "facing +Z picks the one behind");
    }

    private static void TieBreak(TestContext t)
    {
        var candidates = new List<TargetCandidate> { Candidate(9, 1, -1), Candidate(7, -1, -1) };
        List<CandidateEvaluation> ranked = TargetSelector.EvaluateSoftCandidates(Vector3.Zero, 0.0f, candidates, Settings);
        t.Equal(new ActorId(7), TargetSelector.PickSoftTarget(ranked), "soft tie -> lower id");
        t.Equal(new ActorId(7), TargetSelector.SelectLockTarget(Vector3.Zero, candidates, Settings), "lock tie -> lower id");
    }

    private static void LockAcquisition(TestContext t)
    {
        var candidates = new List<TargetCandidate> { Candidate(2, 0, 5), Candidate(3, 0, -8), Candidate(4, 13, 0) };
        t.Equal(new ActorId(2), TargetSelector.SelectLockTarget(Vector3.Zero, candidates, Settings), "nearest, even behind");
        var far = new List<TargetCandidate> { Candidate(4, 13, 0) };
        t.Equal(ActorId.None, TargetSelector.SelectLockTarget(Vector3.Zero, far, Settings), "beyond 12 m: none");
    }

    private static void SwitchDirectionRules(TestContext t)
    {
        // Current target straight ahead; one to the right (+X), two to the left (-X).
        var candidates = new List<TargetCandidate>
        {
            Candidate(2, 0, -5),
            Candidate(3, 3, -5),
            Candidate(4, -2, -5),
            Candidate(5, -5, -2),
        };
        t.Equal(new ActorId(3), TargetSelector.SelectSwitchTarget(Vector3.Zero, new ActorId(2), candidates, Settings, SwitchDirection.Right), "right on screen");
        t.Equal(new ActorId(4), TargetSelector.SelectSwitchTarget(Vector3.Zero, new ActorId(2), candidates, Settings, SwitchDirection.Left), "nearest turn to the left");
        t.Equal(new ActorId(5), TargetSelector.SelectSwitchTarget(Vector3.Zero, new ActorId(4), candidates, Settings, SwitchDirection.Left), "continue left");
        var single = new List<TargetCandidate> { Candidate(2, 0, -5) };
        t.Equal(ActorId.None, TargetSelector.SelectSwitchTarget(Vector3.Zero, new ActorId(2), single, Settings, SwitchDirection.Right), "nothing to switch to");
    }

    private static void LockRelease(TestContext t)
    {
        t.True(TargetSelector.IsLockStillValid(Vector3.Zero, Candidate(2, 0, -14.9f), Settings, out _), "inside release range");
        t.False(TargetSelector.IsLockStillValid(Vector3.Zero, Candidate(2, 0, -15.1f), Settings, out string far), "beyond release range");
        t.True(far.Contains("release range"), "reason");
        t.False(TargetSelector.IsLockStillValid(Vector3.Zero, null, Settings, out string gone), "target gone");
        t.True(gone.Contains("no longer"), "reason");
    }
}
