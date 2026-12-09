using Godot;
using StratosKingdom.Characters;
using StratosKingdom.Core;

namespace StratosKingdom.Enemies;

/// <summary>Validates placement against walkable ground, world geometry and character bodies.</summary>
internal sealed class SpawnPlacement
{
    private const float FloorClearance = 0.035f;
    private readonly PhysicsRayQueryParameters3D _ray = new() { CollisionMask = CollisionLayers.World };
    private readonly PhysicsShapeQueryParameters3D _overlap = new()
    {
        CollisionMask = CollisionLayers.World | CollisionLayers.Players | CollisionLayers.Enemies,
        Margin = 0.02f,
    };

    internal readonly record struct BodyShape(Shape3D Shape, Transform3D Local, Aabb LocalBounds)
    {
        public float Radius
        {
            get
            {
                Vector3 center = LocalBounds.GetCenter();
                Vector3 extent = LocalBounds.Size * 0.5f;
                float footprint = Shape is CapsuleShape3D or CylinderShape3D or SphereShape3D
                    ? Mathf.Max(extent.X, extent.Z) : AngleMath.ToPlanar(extent).Length();
                return AngleMath.ToPlanar(center).Length() + footprint;
            }
        }
    }

    internal static BodyShape? ReadBodyShape(CombatActor actor)
    {
        CollisionShape3D? collider = null;
        foreach (Node child in actor.GetChildren())
        {
            if (child is not CollisionShape3D { Disabled: false, Shape: { } } shape)
            {
                continue;
            }

            if (collider != null)
            {
                return null;
            }

            collider = shape;
        }

        if (collider?.Shape is not { } collisionShape)
        {
            return null;
        }

        return new BodyShape(collisionShape, collider.Transform, collider.Transform * collisionShape.GetDebugMesh().GetAabb());
    }

    internal bool TryFind(CombatActor anchor, in BodyShape body, Vector3 sample, out Transform3D spawn)
    {
        spawn = default;
        PhysicsDirectSpaceState3D space = anchor.GetWorld3D().DirectSpaceState;
        _ray.From = sample + Vector3.Up * 1.5f;
        _ray.To = sample + Vector3.Down * 3.0f;
        var ground = space.IntersectRay(_ray);
        if (ground.Count == 0 || ((Vector3)ground["normal"]).Y < 0.7f)
        {
            return false;
        }

        Vector3 floor = (Vector3)ground["position"];
        Vector3 feet = floor + Vector3.Up * (FloorClearance - body.LocalBounds.Position.Y);
        Vector2 towardPlayer = AngleMath.ToPlanar(anchor.GlobalPosition - feet);
        Basis facing = new(Vector3.Up, AngleMath.YawFromDirection(towardPlayer));
        spawn = new Transform3D(facing, feet);

        _ray.From = anchor.ChestPosition;
        _ray.To = spawn * body.LocalBounds.GetCenter();
        if (space.IntersectRay(_ray).Count != 0)
        {
            return false;
        }

        _overlap.Shape = body.Shape;
        _overlap.Transform = spawn * body.Local;
        return space.IntersectShape(_overlap, 1).Count == 0;
    }
}
