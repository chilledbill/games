using Godot;
using StratosKingdom.Core;

namespace StratosKingdom.Combat;

/// <summary>
/// One short sentence on why the combo resolver picked a row, for the ability readout. Pure and
/// read-only: it describes a <see cref="ComboChoice"/> that was already made. Distances are shown
/// in meters (gap = centre distance minus the target's radius, as the rows measure it).
/// </summary>
public static class ComboExplainer
{
    public static string Reason(ComboChoice choice, int count, int maxCount)
    {
        ComboRowData row = choice.Row;
        string ability = row.HasRequiredAbility ? $"{Title(row.RequiredAbility)}: " : string.Empty;
        switch (choice.Route)
        {
            case ComboChoiceRoute.Isolation:
                return "Isolation test: chosen in the Lab, combo rows skipped";
            case ComboChoiceRoute.Contextual:
                return $"{ability}action button in a ground combo (step {count}/{maxCount})";
            case ComboChoiceRoute.Fallback:
                return row.IsAir
                    ? $"Air step {count}/{maxCount}, nothing in range: default air swing (fallback row {row.RowId})"
                    : $"Nothing in range of a row: default swing (fallback row {row.RowId})";
            case ComboChoiceRoute.SubstituteForRepeat:
                return row.IsAir
                    ? $"Air step {count}/{maxCount}: alternate swing, the previous motion can't repeat (row {row.RowId})"
                    : $"Alternate swing: the previous motion can't repeat (row {row.RowId})";
        }

        if (row.IsFinisher && row.Kind == 2 && choice.Target is { } crowd)
        {
            return $"Combo step {count}/{maxCount}, a foe {Angle(crowd.FacingDot):0}° off your aim {Gap(crowd):0.0} m away: crowd finisher";
        }

        if (row.IsFinisher)
        {
            return row.IsAir ? $"Air step {count}/{maxCount}: air finisher" : $"Combo step {count}/{maxCount}: finisher";
        }

        if (row.IsPursuit && !row.IsAir && choice.Target is { } high)
        {
            return $"Target {Kh2Units.UnitsToMeters(high.Dy):0.0} m up, {Gap(high):0.0} m away: jump attack into the air (row {row.RowId})";
        }

        return row.Kind switch
        {
            1 when choice.Target is { } target =>
                $"{ability}target {Gap(target):0.0} m away (row {row.RowId} reaches {row.Near / 100f:0.0}–{row.Far / 100f:0.0} m)",
            2 when choice.Target is { } other =>
                $"{ability}a foe {Angle(other.FacingDot):0}° off your aim, {Gap(other):0.0} m away (row {row.RowId})",
            _ when row.IsAir => $"Air step {count}/{maxCount}: nothing in reach, default air swing (row {row.RowId})",
            _ => $"{ability}nothing in a row's reach: default swing (row {row.RowId})",
        };
    }

    private static float Gap(in ComboTargetGeometry target) => (target.Distance - target.Radius) / 100.0f;

    private static float Angle(float dot) => Mathf.RadToDeg(Mathf.Acos(Mathf.Clamp(dot, -1.0f, 1.0f)));

    private static string Title(StringName id)
    {
        string text = id.ToString().Replace('_', ' ');
        return text.Length == 0 ? text : char.ToUpperInvariant(text[0]) + text[1..];
    }
}
