using System.Collections.Generic;
using System.Linq;
using Godot;
using StratosKingdom.Core;

namespace StratosKingdom.Targeting;

/// <summary>A potential target as seen by one player this tick (positions are physics positions).</summary>
public readonly record struct TargetCandidate(
    ActorId Id,
    string Name,
    Vector3 Feet,
    Vector3 TargetPoint,
    Vector3 CameraPoint,
    float Radius,
    bool HasLineOfSight);

/// <summary>Why a candidate was or was not chosen. Shown in the Combat Lab.</summary>
public readonly record struct CandidateEvaluation(
    ActorId Id,
    string Name,
    float PlanarDistance,
    float FacingAngleDegrees,
    bool Eligible,
    string Reason,
    int Rank);

public enum SwitchDirection
{
    /// <summary>Toward the target to the left on screen (counter-clockwise seen from above).</summary>
    Left,

    /// <summary>Toward the target to the right on screen (clockwise seen from above).</summary>
    Right,
}

/// <summary>
/// Pure target selection rules, kept free of nodes so they can be unit tested. Ties are broken
/// by the lower <see cref="ActorId"/> so identical distances always resolve the same way.
/// </summary>
public static class TargetSelector
{
    /// <summary>
    /// Ranks soft-target candidates: nearest eligible by planar distance (PROVISIONAL; the
    /// reference also picks the nearest within reach). Ineligible candidates keep their reason.
    /// </summary>
    public static List<CandidateEvaluation> EvaluateSoftCandidates(
        Vector3 origin, float facingYaw, IReadOnlyList<TargetCandidate> candidates, TargetingSettings settings)
    {
        Vector2 facing = AngleMath.DirectionFromYaw(facingYaw);
        var evaluations = new List<CandidateEvaluation>(candidates.Count);
        foreach (TargetCandidate candidate in candidates)
        {
            Vector2 toTarget = AngleMath.ToPlanar(candidate.Feet - origin);
            float distance = toTarget.Length();
            float angle = distance > 1e-4f ? Mathf.RadToDeg(facing.AngleTo(toTarget.Normalized())) : 0.0f;
            angle = Mathf.Abs(angle);

            string reason = "eligible";
            bool eligible = true;
            if (distance > settings.SoftRangeMeters)
            {
                eligible = false;
                reason = $"out of soft range ({distance:0.0} > {settings.SoftRangeMeters:0.0} m)";
            }
            else if (angle > settings.SoftFacingHalfAngleDegrees)
            {
                eligible = false;
                reason = $"outside facing cone ({angle:0} > {settings.SoftFacingHalfAngleDegrees:0} deg)";
            }
            else if (settings.SoftRequiresLineOfSight && !candidate.HasLineOfSight)
            {
                eligible = false;
                reason = "occluded";
            }

            evaluations.Add(new CandidateEvaluation(candidate.Id, candidate.Name, distance, angle, eligible, reason, 0));
        }

        List<CandidateEvaluation> ordered = evaluations
            .OrderByDescending(evaluation => evaluation.Eligible)
            .ThenBy(evaluation => evaluation.PlanarDistance)
            .ThenBy(evaluation => evaluation.Id.Value)
            .ToList();

        int rank = 1;
        for (int index = 0; index < ordered.Count; index++)
        {
            if (ordered[index].Eligible)
            {
                ordered[index] = ordered[index] with { Rank = rank++ };
            }
        }

        return ordered;
    }

    public static ActorId PickSoftTarget(IReadOnlyList<CandidateEvaluation> rankedEvaluations)
    {
        foreach (CandidateEvaluation evaluation in rankedEvaluations)
        {
            if (evaluation.Eligible)
            {
                return evaluation.Id;
            }
        }

        return ActorId.None;
    }

    /// <summary>Manual lock acquisition: the nearest (3D distance) within lock range. No facing preference (reference).</summary>
    public static ActorId SelectLockTarget(Vector3 origin, IReadOnlyList<TargetCandidate> candidates, TargetingSettings settings)
    {
        ActorId best = ActorId.None;
        float bestDistance = float.MaxValue;
        foreach (TargetCandidate candidate in candidates)
        {
            if (settings.HardLockRequiresLineOfSight && !candidate.HasLineOfSight)
            {
                continue;
            }

            float distance = origin.DistanceTo(candidate.Feet);
            if (distance > settings.HardLockRangeMeters)
            {
                continue;
            }

            bool closer = distance < bestDistance - 1e-5f;
            bool tieWithLowerId = Mathf.Abs(distance - bestDistance) <= 1e-5f && candidate.Id.Value < best.Value;
            if (closer || tieWithLowerId)
            {
                best = candidate.Id;
                bestDistance = distance;
            }
        }

        return best;
    }

    /// <summary>
    /// Target switch (reference, REF-EXE): among the other candidates in lock range, the one
    /// with the smallest turn from the current target in the requested direction.
    /// </summary>
    public static ActorId SelectSwitchTarget(
        Vector3 origin, ActorId current, IReadOnlyList<TargetCandidate> candidates, TargetingSettings settings, SwitchDirection direction)
    {
        TargetCandidate? currentCandidate = null;
        foreach (TargetCandidate candidate in candidates)
        {
            if (candidate.Id == current)
            {
                currentCandidate = candidate;
            }
        }

        if (currentCandidate == null)
        {
            return ActorId.None;
        }

        float currentYaw = AngleMath.YawFromDirection(AngleMath.ToPlanar(currentCandidate.Value.Feet - origin));

        // Godot yaw grows counter-clockwise seen from above, so "right on screen" is a decrease.
        float sign = direction == SwitchDirection.Left ? 1.0f : -1.0f;
        ActorId best = ActorId.None;
        float bestTurn = float.MaxValue;
        foreach (TargetCandidate candidate in candidates)
        {
            if (candidate.Id == current || origin.DistanceTo(candidate.Feet) > settings.HardLockRangeMeters)
            {
                continue;
            }

            float yaw = AngleMath.YawFromDirection(AngleMath.ToPlanar(candidate.Feet - origin));
            float turn = AngleMath.Wrap(yaw - currentYaw) * sign;
            if (turn <= 0.0f)
            {
                continue;
            }

            if (turn < bestTurn - 1e-5f || (Mathf.Abs(turn - bestTurn) <= 1e-5f && candidate.Id.Value < best.Value))
            {
                best = candidate.Id;
                bestTurn = turn;
            }
        }

        return best;
    }

    /// <summary>Whether an existing hard lock survives this tick. Reason is set when it does not.</summary>
    public static bool IsLockStillValid(Vector3 origin, TargetCandidate? candidate, TargetingSettings settings, out string reason)
    {
        if (candidate == null)
        {
            reason = "target no longer targetable";
            return false;
        }

        float distance = origin.DistanceTo(candidate.Value.Feet);
        if (distance > settings.HardLockReleaseRangeMeters)
        {
            reason = $"beyond release range ({distance:0.0} > {settings.HardLockReleaseRangeMeters:0.0} m)";
            return false;
        }

        reason = string.Empty;
        return true;
    }
}
