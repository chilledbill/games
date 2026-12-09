using System.Collections.Generic;
using System.Linq;
using Godot;
using StratosKingdom.Abilities;
using StratosKingdom.Combat;
using StratosKingdom.Core;
using StratosKingdom.Presentation;
using StratosKingdom.Tests.Framework;

namespace StratosKingdom.Tests.Unit;

/// <summary>
/// Readability pass (before Milestone 4): every player attack has its own sword motion, the pose
/// library gives each kind a distinct wind-up / lean / follow-through that starts and ends at rest,
/// finishers move bigger, and the selection explanations read correctly. Presentation and text
/// only: nothing here changes timing, selection or damage.
/// </summary>
public static class ReadabilityTests
{
    private const string TablePath = "res://Data/ComboRules/SoraBaseGround.tres";

    private static readonly string[] PlayerAttacks =
    {
        "ground_slash_a", "ground_slash_b", "ground_finisher", "ground_finisher_crowd", "slapshot", "slide_dash",
        "air_slash_a", "air_slash_b", "air_finisher", "jump_slash", "upper_slash",
    };

    public static IEnumerable<UnitTestCase> All()
    {
        yield return new UnitTestCase("RD-01", "Each implemented player attack uses a different sword motion", DistinctMotions);
        yield return new UnitTestCase("RD-02", "Pose library: distinct wind-up, lean and follow-through per kind; rest at both ends; finishers bigger", Poses);
        yield return new UnitTestCase("RD-03", "Selection reasons: range rows, finishers, crowd finisher, fallback and isolation", Reasons);
    }

    private static AbilityDefinition Ability(string id) =>
        ResourceLoader.Load<AbilityDefinition>($"res://Data/Abilities/{id}.tres", null, ResourceLoader.CacheMode.Ignore);

    private static void DistinctMotions(TestContext t)
    {
        var motions = PlayerAttacks.ToDictionary(id => id, id => Ability(id).Melee!.SwordMotion);
        t.Note(string.Join(", ", motions.Select(pair => $"{pair.Key}={pair.Value}")));
        t.Equal(PlayerAttacks.Length, motions.Values.Distinct().Count(), "every attack has its own sword motion");
        t.Equal(SwordMotionKind.Flip, motions["air_finisher"], "air finisher somersaults");
        t.Equal(SwordMotionKind.Spin, motions["ground_finisher"], "single-target finisher spins");
        t.Equal(SwordMotionKind.Whirl, motions["ground_finisher_crowd"], "crowd finisher whirls low and wide");
    }

    private static void Poses(TestContext t)
    {
        SwordMotionKind[] kinds = System.Enum.GetValues<SwordMotionKind>();
        var windups = new HashSet<Vector3>();
        foreach (SwordMotionKind kind in kinds)
        {
            SwordPose pose = SwordPoseLibrary.Get(kind);
            windups.Add(pose.WindupTip);
            t.True(SwordPoseLibrary.BodyRotation(pose, SwordPhase.Windup, 0.0f, false).Length() < 1e-5f, $"{kind}: starts upright");
            t.True(SwordPoseLibrary.BodyRotation(pose, SwordPhase.Recovery, 1.0f, false).Length() < 1e-5f, $"{kind}: ends upright");
            t.True(pose.BodyWindup.DistanceTo(pose.BodyStrike) > 0.1f, $"{kind}: wind-up lean differs from strike lean");

            Vector3 rest = new(0.0f, 1.9f, 0.0f);
            Vector3 pathStart = new(0.3f, 1.2f, -0.8f);
            t.True(SwordPoseLibrary.WindupTip(pose, rest, pathStart, 0.0f).DistanceTo(rest) < 1e-5f, $"{kind}: wind-up starts at rest");
            t.True(SwordPoseLibrary.WindupTip(pose, rest, pathStart, 1.0f).DistanceTo(pathStart) < 1e-5f, $"{kind}: wind-up ends on the hit path");
            t.True(SwordPoseLibrary.RecoveryTip(pose, pathStart, rest, 1.0f).DistanceTo(rest) < 1e-5f, $"{kind}: recovery returns to rest");
        }

        t.Equal(kinds.Length, windups.Count, "every kind has its own wind-up point");
        SwordPose spin = SwordPoseLibrary.Get(SwordMotionKind.Spin);
        float turn = SwordPoseLibrary.BodyRotation(spin, SwordPhase.Strike, 1.0f, false).Y - spin.BodyStrike.Y;
        t.Near(Mathf.Tau, turn, 0.01, "spin finisher turns the body a full circle while live");
        SwordPose vertical = SwordPoseLibrary.Get(SwordMotionKind.Vertical);
        Vector3 normal = SwordPoseLibrary.BodyRotation(vertical, SwordPhase.Windup, 1.0f, false);
        Vector3 finisher = SwordPoseLibrary.BodyRotation(vertical, SwordPhase.Windup, 1.0f, true);
        t.True(finisher.Length() > normal.Length() * 1.2f, "finishers lean further");
    }

    private static void Reasons(TestContext t)
    {
        List<ComboRowData> rows = ResourceLoader.Load<ComboTable>(TablePath, null, ResourceLoader.CacheMode.Ignore)
            .Rows.Select(ComboRowData.From).ToList();
        ComboRowData Row(int id) => rows.First(row => row.RowId == id);
        var front = new ComboTargetGeometry(new ActorId(2), 100.0f, 91.5f, 40.0f, 91.5f, 1.0f);
        var beside = new ComboTargetGeometry(new ActorId(3), 150.0f, 91.5f, 40.0f, 91.5f, 0.0f);

        string slapshot = ComboExplainer.Reason(new ComboChoice(Row(11), front, ComboChoiceRoute.TableOrder), 1, 3);
        t.True(slapshot.StartsWith("Slapshot: target 0.6 m away"), slapshot);
        string finisher = ComboExplainer.Reason(new ComboChoice(Row(1), front, ComboChoiceRoute.TableOrder), 3, 3);
        t.True(finisher.Contains("3/3") && finisher.Contains("finisher"), finisher);
        string crowd = ComboExplainer.Reason(new ComboChoice(Row(10), beside, ComboChoiceRoute.TableOrder), 3, 3);
        t.True(crowd.Contains("90°") && crowd.Contains("crowd finisher"), crowd);
        string fallback = ComboExplainer.Reason(new ComboChoice(Row(5), null, ComboChoiceRoute.Fallback), 1, 3);
        t.True(fallback.Contains("default swing"), fallback);
        string isolation = ComboExplainer.Reason(new ComboChoice(Row(1), null, ComboChoiceRoute.Isolation), 1, 1);
        t.True(isolation.StartsWith("Isolation test"), isolation);
        t.Note($"{slapshot} | {finisher} | {crowd} | {fallback}");
    }
}
