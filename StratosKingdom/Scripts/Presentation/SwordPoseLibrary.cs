using Godot;
using StratosKingdom.Combat;

namespace StratosKingdom.Presentation;

/// <summary>
/// The look of one sword motion kind: where the blade tip is held at the top of the wind-up and at
/// the end of the follow-through, and how the body leans (Euler radians: pitch, yaw, roll; actor
/// local, forward is -Z). The blade still follows the attack's real hit path during the live window;
/// these only shape the frames before and after it. Presentation only.
/// </summary>
public readonly record struct SwordPose(
    Vector3 WindupTip,
    Vector3 FollowThroughTip,
    Vector3 BodyWindup,
    Vector3 BodyStrike,
    float SpinTurns = 0.0f,
    float SnapFraction = 0.3f,
    float FlipTurns = 0.0f);

/// <summary>Phases of a melee attack as the presenter draws them.</summary>
public enum SwordPhase
{
    Windup,
    Strike,
    Recovery,
}

/// <summary>
/// One pose per <see cref="SwordMotionKind"/>, plus the per-tick body rotation. Pure static data
/// (no nodes, no state) so new kinds for air attacks, guards or Reaction Commands are one entry here.
/// </summary>
public static class SwordPoseLibrary
{
    /// <summary>Extra body motion on finishers, so they read bigger at a glance.</summary>
    public const float FinisherBodyScale = 1.35f;

    public static SwordPose Get(SwordMotionKind kind) => kind switch
    {
        SwordMotionKind.Counterguard => new SwordPose(new(0, 1.5f, -0.4f), new(-1, 1.2f, 0),
            new(0, -0.5f, 0), new(0, 0.6f, 0), SpinTurns: 1),

        // Overhead chop: sword raised high behind the head, body arches back, then pitches forward.
        SwordMotionKind.Vertical => new SwordPose(
            new Vector3(0.15f, 2.1f, 0.35f), new Vector3(-0.1f, 0.35f, -0.75f),
            new Vector3(-0.18f, 0.05f, 0.0f), new Vector3(0.22f, 0.0f, 0.0f)),

        // Flat sweep right to left: blade cocked out to the right, torso twists right then unwinds.
        SwordMotionKind.Horizontal => new SwordPose(
            new Vector3(1.05f, 1.15f, 0.25f), new Vector3(-1.0f, 1.0f, 0.1f),
            new Vector3(0.0f, -0.42f, -0.08f), new Vector3(0.05f, 0.4f, 0.06f)),

        // Lunge: blade drawn back low at the hip, body crouches forward and drives through.
        SwordMotionKind.Thrust => new SwordPose(
            new Vector3(0.45f, 0.85f, 0.55f), new Vector3(0.1f, 1.05f, -1.25f),
            new Vector3(0.12f, -0.18f, 0.0f), new Vector3(0.32f, 0.05f, 0.0f), SnapFraction: 0.2f),

        // Upward cut from low on the left.
        SwordMotionKind.Rising => new SwordPose(
            new Vector3(-0.5f, 0.3f, -0.4f), new Vector3(0.2f, 2.0f, -0.3f),
            new Vector3(0.18f, 0.2f, 0.08f), new Vector3(-0.2f, -0.1f, 0.0f)),

        // Downward drive from above the front.
        SwordMotionKind.Descending => new SwordPose(
            new Vector3(0.0f, 2.2f, -0.3f), new Vector3(0.0f, 0.2f, -0.9f),
            new Vector3(-0.22f, 0.0f, 0.0f), new Vector3(0.35f, 0.0f, 0.0f)),

        // Finisher spin: crouched wind-up with the blade across the back, a full body turn while live.
        SwordMotionKind.Spin => new SwordPose(
            new Vector3(0.9f, 1.3f, 0.7f), new Vector3(-0.6f, 1.6f, -0.6f),
            new Vector3(0.1f, -0.5f, 0.0f), new Vector3(-0.08f, 0.0f, -0.05f), SpinTurns: 1.0f),

        // Quick wrist snap: hardly any wind-up, the blade flicks from the shoulder, short lean in.
        SwordMotionKind.Snap => new SwordPose(
            new Vector3(0.55f, 1.65f, -0.15f), new Vector3(-0.45f, 0.6f, -0.55f),
            new Vector3(-0.06f, -0.12f, 0.0f), new Vector3(0.16f, 0.12f, 0.0f), SnapFraction: 0.5f),

        // Crowd finisher: low wide stance, blade out flat, body tilted into a full turn the other way.
        SwordMotionKind.Whirl => new SwordPose(
            new Vector3(-1.2f, 0.8f, 0.2f), new Vector3(0.9f, 0.75f, 0.6f),
            new Vector3(0.15f, 0.45f, 0.18f), new Vector3(0.1f, 0.0f, -0.2f), SpinTurns: -1.0f),

        // Air finisher: blade drawn back over the shoulder, then a full forward somersault (pitch turn).
        SwordMotionKind.Flip => new SwordPose(
            new Vector3(0.2f, 1.9f, 0.6f), new Vector3(0.1f, 0.5f, -1.0f),
            new Vector3(-0.35f, 0.0f, 0.1f), new Vector3(0.15f, 0.0f, 0.0f), SpinTurns: 0.0f, FlipTurns: -1.0f),

        // Upper Slash: deep crouch with the blade low at the side, then a big rising lean back.
        SwordMotionKind.Launcher => new SwordPose(
            new Vector3(0.6f, 0.2f, 0.1f), new Vector3(-0.2f, 2.3f, -0.2f),
            new Vector3(0.38f, -0.2f, 0.0f), new Vector3(-0.32f, 0.1f, 0.0f), SnapFraction: 0.25f),

        // Jump attack: blade cocked low behind, body tilted up into the leap.
        SwordMotionKind.Leap => new SwordPose(
            new Vector3(0.35f, 0.5f, 0.75f), new Vector3(-0.3f, 2.2f, -0.5f),
            new Vector3(0.25f, 0.1f, -0.1f), new Vector3(-0.4f, -0.1f, 0.1f)),

        _ => Get(SwordMotionKind.Vertical),
    };

    /// <summary>
    /// Body rotation for a phase and its progress <paramref name="t"/> (0..1). Wind-up eases into the
    /// lean, the strike swings to the strike lean (plus any full turns), recovery eases back to rest.
    /// </summary>
    public static Vector3 BodyRotation(in SwordPose pose, SwordPhase phase, float t, bool finisher)
    {
        t = Mathf.Clamp(t, 0.0f, 1.0f);
        float scale = finisher ? FinisherBodyScale : 1.0f;
        Vector3 rotation = phase switch
        {
            SwordPhase.Windup => pose.BodyWindup * Ease(t),
            SwordPhase.Strike => pose.BodyWindup.Lerp(pose.BodyStrike, Ease(Mathf.Min(1.0f, t * 1.6f)))
                + new Vector3(Mathf.Tau * pose.FlipTurns * Ease(t), Mathf.Tau * pose.SpinTurns * Ease(t), 0.0f) / scale,
            _ => pose.BodyStrike * (1.0f - Ease(t)),
        };

        return rotation * scale;
    }

    /// <summary>
    /// Blade tip during the wind-up: rest -> the pose's wind-up point, then a fast snap to where the
    /// hit path starts in the last <see cref="SwordPose.SnapFraction"/> of the wind-up.
    /// </summary>
    public static Vector3 WindupTip(in SwordPose pose, Vector3 restTip, Vector3 pathStart, float t)
    {
        t = Mathf.Clamp(t, 0.0f, 1.0f);
        float hold = 1.0f - pose.SnapFraction;
        return t < hold
            ? restTip.Lerp(pose.WindupTip, Ease(t / hold))
            : pose.WindupTip.Lerp(pathStart, Ease((t - hold) / pose.SnapFraction));
    }

    /// <summary>Blade tip in recovery: carry through to the follow-through point, then ease back to rest.</summary>
    public static Vector3 RecoveryTip(in SwordPose pose, Vector3 pathEnd, Vector3 restTip, float t)
    {
        t = Mathf.Clamp(t, 0.0f, 1.0f);
        const float carry = 0.35f;
        return t < carry
            ? pathEnd.Lerp(pose.FollowThroughTip, Ease(t / carry))
            : pose.FollowThroughTip.Lerp(restTip, Ease((t - carry) / (1.0f - carry)));
    }

    public static float Ease(float t) => t * t * (3.0f - 2.0f * t);
}
