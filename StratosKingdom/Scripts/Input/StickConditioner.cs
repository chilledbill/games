using Godot;

namespace StratosKingdom.InputSystem;

/// <summary>
/// Turns a raw analog stick reading into the gameplay stick, the way the KH engine's pad step
/// does it (REF-EXE, reference docs/kh1-camera.md §5.1, PC pad routine 0x140289360): each axis
/// separately has a dead zone removed, is rescaled so the usable range still reaches 1, and the
/// result is clamped to length 1.
///
/// Why per axis matters: a stick held straight forward always reports some sideways noise or
/// drift (a few percent). A round (radial) dead zone lets that through once the stick is tilted
/// far, so the character's facing wobbles, camera-relative movement curves, and the KH2
/// swing-behind camera (which follows the character's facing) turns with it. A per-axis dead
/// zone makes the sideways component exactly 0, so straight stays straight.
///
/// The amount is PROVISIONAL. The documented engine value is 60/127.5 ≈ 0.47 per axis for KH1's
/// PC executable; KH2's own value is not documented. See Docs/KnownDifferences.md (I1).
/// </summary>
public static class StickConditioner
{
    /// <summary>REF-EXE (KH1 PC pad routine): 60 / 127.5. Not used as the default; see class notes.</summary>
    public const float KhPcAxisDeadZone = 60.0f / 127.5f;

    public static Vector2 Condition(Vector2 raw, float axisDeadZone)
    {
        float deadZone = Mathf.Clamp(axisDeadZone, 0.0f, 0.95f);
        var result = new Vector2(ConditionAxis(raw.X, deadZone), ConditionAxis(raw.Y, deadZone));
        float length = result.Length();
        return length > 1.0f ? result / length : result;
    }

    private static float ConditionAxis(float value, float deadZone)
    {
        float magnitude = Mathf.Abs(value);
        if (magnitude <= deadZone)
        {
            return 0.0f;
        }

        float rescaled = Mathf.Min((magnitude - deadZone) / (1.0f - deadZone), 1.0f);
        return Mathf.Sign(value) * rescaled;
    }
}
