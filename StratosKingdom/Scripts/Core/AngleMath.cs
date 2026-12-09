using Godot;

namespace StratosKingdom.Core;

/// <summary>
/// Yaw helpers in Godot's convention.
///
/// Project convention (Runtime v0.2 §4): Y up, local -Z forward, angles in radians.
/// A yaw is the Y rotation of a node, so a facing yaw <c>f</c> looks along
/// <c>(-sin f, 0, -cos f)</c>. Planar vectors are stored as <see cref="Vector2"/> where
/// <c>X</c> is world X and <c>Y</c> is world Z.
///
/// The PM2CRAZY reference uses forward = (sin yaw, cos yaw). Its character facing therefore
/// differs from ours by pi; its camera yaw ("direction from look point to eye") is identical
/// to ours, because a Godot camera with rotation y = yaw sits at +(sin yaw, cos yaw) from what
/// it looks at.
/// </summary>
public static class AngleMath
{
    /// <summary>Wraps an angle into [-pi, pi).</summary>
    public static float Wrap(float angle)
    {
        float wrapped = Mathf.PosMod(angle + Mathf.Pi, Mathf.Tau) - Mathf.Pi;
        return wrapped;
    }

    /// <summary>
    /// Character turning (reference <c>turn_toward</c>): snaps to the goal when it is within
    /// one step, otherwise turns by exactly <paramref name="maxStep"/>.
    /// </summary>
    public static float TurnToward(float from, float to, float maxStep)
    {
        float difference = Wrap(to - from);
        if (Mathf.Abs(difference) <= maxStep)
        {
            return Wrap(to);
        }

        return Wrap(from + maxStep * Mathf.Sign(difference));
    }

    /// <summary>Camera turning (reference <c>approach_angle</c>): clamps the change to the step.</summary>
    public static float ApproachAngle(float current, float goal, float maxStep)
    {
        float difference = Mathf.Clamp(Wrap(goal - current), -maxStep, maxStep);
        return Wrap(current + difference);
    }

    /// <summary>Yaw that faces along a planar direction (X = world x, Y = world z).</summary>
    public static float YawFromDirection(Vector2 planarDirection)
    {
        return Mathf.Atan2(-planarDirection.X, -planarDirection.Y);
    }

    /// <summary>Unit planar forward vector for a yaw.</summary>
    public static Vector2 DirectionFromYaw(float yaw)
    {
        return new Vector2(-Mathf.Sin(yaw), -Mathf.Cos(yaw));
    }

    public static Vector2 ToPlanar(Vector3 vector) => new(vector.X, vector.Z);

    public static Vector3 FromPlanar(Vector2 planar, float y = 0.0f) => new(planar.X, y, planar.Y);

    public static float PlanarDistance(Vector3 a, Vector3 b) => ToPlanar(b - a).Length();
}
