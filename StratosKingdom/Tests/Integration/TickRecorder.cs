using System;
using System.Collections.Generic;
using Godot;
using StratosKingdom.Characters;
using StratosKingdom.Core;

namespace StratosKingdom.Tests.Integration;

/// <summary>One actor's state at the end of one world tick.</summary>
public readonly record struct TickSample(
    int WorldTick,
    Vector3 Position,
    Vector3 ActualDisplacement,
    float FacingYaw,
    bool Grounded,
    string Action,
    int ActionTick,
    ActorId SoftTarget,
    ActorId HardLock);

/// <summary>Records an actor's state after every world tick (subscribes to CombatWorld.TickCompleted).</summary>
public sealed class TickRecorder : IDisposable
{
    private readonly CombatWorld _world;
    private readonly CombatActor _actor;

    public TickRecorder(CombatWorld world, CombatActor actor)
    {
        _world = world;
        _actor = actor;
        _world.TickCompleted += OnTickCompleted;
    }

    public List<TickSample> Samples { get; } = new();

    public void Dispose()
    {
        _world.TickCompleted -= OnTickCompleted;
    }

    private void OnTickCompleted(int tick)
    {
        var abilities = _actor.Abilities;
        string action = abilities?.ActiveExecution?.Ability.Id.ToString() ?? string.Empty;
        int actionTick = abilities?.ActiveExecution?.LocalTick ?? -1;
        Samples.Add(new TickSample(
            tick,
            _actor.GlobalPosition,
            _actor.Movement?.LastActualDisplacement ?? Vector3.Zero,
            _actor.FacingYaw,
            _actor.IsGrounded,
            action,
            actionTick,
            _actor.Targeting?.SoftTarget ?? ActorId.None,
            _actor.Targeting?.HardLock ?? ActorId.None));
    }
}
