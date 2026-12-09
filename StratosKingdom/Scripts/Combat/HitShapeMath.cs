using System.Collections.Generic;
using Godot;

namespace StratosKingdom.Combat;

/// <summary>
/// KH2 overlap and sweep rules, as described by the reference <c>docs/combat-model.md</c>
/// ("Hit detection", REF-EXE as reported). All comparisons are strict.
/// </summary>
public static class HitShapeMath
{
    /// <summary>Sweep step factor: a shape that moved more than 1.5 × its radius gets copies.</summary>
    public const float SweepGapFactor = 1.5f;

    /// <summary>
    /// Centres to test this tick: the new centre, plus copies one radius apart stepping back
    /// toward the previous centre until the remaining gap is at most 1.5 × the radius. The
    /// first tick of a window has no previous centre (just the new one).
    /// </summary>
    public static void SweepSamples(Vector3? previous, Vector3 current, float radius, List<Vector3> into)
    {
        into.Add(current);
        if (previous is not { } start || radius <= 0.0f)
        {
            return;
        }

        Vector3 back = start - current;
        float gap = back.Length();
        if (gap <= SweepGapFactor * radius)
        {
            return;
        }

        Vector3 step = back / gap * radius;
        Vector3 point = current;
        float remaining = gap;
        // Bounded: a 100 m jump with a 2 cm radius would still stop.
        for (int guard = 0; guard < 512 && remaining > SweepGapFactor * radius; guard++)
        {
            point += step;
            remaining -= radius;
            into.Add(point);
        }
    }

    /// <summary>Attack sphere against one hurt shape.</summary>
    public static bool Overlaps(Vector3 sphereCenter, float sphereRadius, in HurtShape shape) => shape.Kind switch
    {
        HurtShapeKind.Sphere => SphereSphere(sphereCenter, sphereRadius, shape.Center, shape.Radius),
        _ => SphereColumn(sphereCenter, sphereRadius, shape.Center, shape.Radius, shape.HalfHeight),
    };

    /// <summary>Surface nearest the winning attack sample, for presentation only.</summary>
    public static Vector3 ContactOnHurtShape(Vector3 sample, in HurtShape shape, Vector3 attacker, out Vector3 normal)
    {
        Vector3 towardSample = sample - shape.Center;
        if (shape.Kind == HurtShapeKind.Sphere)
        {
            Vector3 direction = towardSample.IsZeroApprox() ? attacker - shape.Center : towardSample;
            normal = direction.IsZeroApprox() ? Vector3.Forward : direction.Normalized();
            return shape.Center + normal * shape.Radius;
        }

        float height = Mathf.Clamp(towardSample.Y, -shape.HalfHeight, shape.HalfHeight);
        Vector3 radial = new(towardSample.X, 0.0f, towardSample.Z);
        // At the top or bottom cap the winning sample can be inside the radius.
        if (Mathf.Abs(towardSample.Y) >= shape.HalfHeight && radial.LengthSquared() <= shape.Radius * shape.Radius)
        {
            normal = Vector3.Up * Mathf.Sign(towardSample.Y);
            return shape.Center + radial + Vector3.Up * height;
        }

        if (radial.IsZeroApprox())
        {
            radial = new Vector3(attacker.X - shape.Center.X, 0.0f, attacker.Z - shape.Center.Z);
        }

        normal = radial.IsZeroApprox() ? Vector3.Forward : radial.Normalized();
        return shape.Center + normal * shape.Radius + Vector3.Up * height;
    }

    /// <summary>|d| &lt; r1 + r2.</summary>
    public static bool SphereSphere(Vector3 a, float ra, Vector3 b, float rb)
    {
        float reach = ra + rb;
        return (a - b).LengthSquared() < reach * reach;
    }

    /// <summary>
    /// Sphere (radius r, vertical half size r) against a column: no hit if |dy| ≥ r + h;
    /// otherwise horizontal |d| &lt; r' + rc, where r' = r beside the column and r·√(1 − t²) past
    /// its end, t = (|dy| − h) / r.
    /// </summary>
    public static bool SphereColumn(Vector3 sphere, float radius, Vector3 columnCenter, float columnRadius, float columnHalfHeight)
    {
        float dy = Mathf.Abs(sphere.Y - columnCenter.Y);
        if (dy >= radius + columnHalfHeight)
        {
            return false;
        }

        float effective = radius;
        if (dy > columnHalfHeight)
        {
            float t = (dy - columnHalfHeight) / radius;
            effective = radius * Mathf.Sqrt(Mathf.Max(0.0f, 1.0f - t * t));
        }

        float reach = effective + columnRadius;
        var planar = new Vector2(sphere.X - columnCenter.X, sphere.Z - columnCenter.Z);
        return planar.LengthSquared() < reach * reach;
    }
}
