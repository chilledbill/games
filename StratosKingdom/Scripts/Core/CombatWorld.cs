using System;
using System.Collections.Generic;
using Godot;
using StratosKingdom.Characters;

namespace StratosKingdom.Core;

/// <summary>
/// World clock and tick coordinator (Runtime v0.2 §2). Advances the combat simulation once
/// per physics frame at a fixed 60 Hz, in one explicit phase order, for every registered
/// actor and player context. Owns pause, single-step, slow motion, reset and the trace log.
///
/// <see cref="RunOneTick"/> is the short coordinator method that shows the whole execution
/// order; each phase delegates the real work to components.
/// </summary>
public partial class CombatWorld : Node
{
    private readonly List<CombatActor> _actors = new();
    private readonly List<PlayerContext> _players = new();
    private int _nextActorNumber = 1;
    private bool _stepRequested;
    private bool _resetRequested;
    private float _slowMotionFactor = 1.0f;

    /// <summary>Index of the tick that will run next. Starts at 0 and restarts on reset.</summary>
    public int WorldTick { get; private set; }

    /// <summary>Ticks run since the scene started (never reset). Used for profiling.</summary>
    public long TotalTicksRun { get; private set; }

    public bool IsPaused { get; private set; }

    public float SlowMotionFactor => _slowMotionFactor;

    public TraceLog Trace { get; } = new();

    public IReadOnlyList<CombatActor> Actors => _actors;

    public IReadOnlyList<PlayerContext> Players => _players;

    /// <summary>Milliseconds spent in the last <see cref="RunOneTick"/> (simulation cost, not rendering).</summary>
    public double LastTickMilliseconds { get; private set; }

    /// <summary>Raised after a tick completes (tests, lab tools). Argument: the tick index that ran.</summary>
    public event Action<int>? TickCompleted;

    /// <summary>Raised after an arena reset completes.</summary>
    public event Action? ResetCompleted;

    public override void _Ready()
    {
        ProcessPhysicsPriority = 0;
        Engine.PhysicsTicksPerSecond = Kh2Units.TicksPerSecond;
    }

    public override void _ExitTree()
    {
        // Slow motion changes the engine's physics rate; never leak it to other scenes or tests.
        Engine.PhysicsTicksPerSecond = Kh2Units.TicksPerSecond;
    }

    /// <summary>
    /// Registers a wired actor. Actors receive stable, never-reused IDs in registration order,
    /// which is also the stable processing order.
    /// </summary>
    public ActorId RegisterActor(CombatActor actor)
    {
        var id = new ActorId(_nextActorNumber++);
        _actors.Add(actor);
        actor.InitializeForWorld(id, Trace);
        Trace.Add(WorldTick, id, TraceCategory.World, $"registered {actor.DisplayName} ({actor.Team})");
        return id;
    }

    public void RegisterPlayer(PlayerContext context)
    {
        _players.Add(context);
        context.Initialize();
    }

    public CombatActor? FindActor(ActorId id)
    {
        foreach (CombatActor actor in _actors)
        {
            if (actor.Id == id)
            {
                return actor;
            }
        }

        return null;
    }

    public void SetPaused(bool paused)
    {
        IsPaused = paused;
        Trace.Add(WorldTick, ActorId.None, TraceCategory.Lab, paused ? "paused" : "resumed");
    }

    /// <summary>While paused, run exactly one world tick on the next physics frame.</summary>
    public void RequestSingleStep()
    {
        _stepRequested = true;
    }

    /// <summary>Reset at the next physics frame, before any tick runs.</summary>
    public void RequestReset()
    {
        _resetRequested = true;
    }

    /// <summary>
    /// Lab slow motion. Lowers the engine's physics frame rate so each tick takes longer in real
    /// time, while every tick still advances exactly one 60 Hz step (authored tick counts and
    /// phase order never change). Rendering stays smooth through physics interpolation.
    /// </summary>
    public void SetSlowMotion(float factor)
    {
        _slowMotionFactor = Mathf.Clamp(factor, 0.05f, 1.0f);
        Engine.PhysicsTicksPerSecond = Mathf.Max(1, Mathf.RoundToInt(Kh2Units.TicksPerSecond * _slowMotionFactor));
        Trace.Add(WorldTick, ActorId.None, TraceCategory.Lab, $"slow motion x{_slowMotionFactor:0.00}");
    }

    public override void _PhysicsProcess(double delta)
    {
        if (_resetRequested)
        {
            _resetRequested = false;
            ResetArenaNow();
        }

        if (IsPaused && !_stepRequested)
        {
            return;
        }

        _stepRequested = false;
        RunOneTick();
    }

    /// <summary>
    /// One world tick in the fixed phase order (Runtime v0.2 §2). Public so integration tests
    /// can reason about exact tick boundaries; normally called only from _PhysicsProcess.
    /// </summary>
    public void RunOneTick()
    {
        ulong startMicroseconds = Time.GetTicksUsec();
        int tick = WorldTick;

        // Iterate a snapshot: structural changes are deferred to the end of the tick.
        CombatActor[] actors = _actors.ToArray();

        // 0. Begin tick: reset per-tick command slots, bookkeeping.
        foreach (CombatActor actor in actors)
        {
            actor.BeginTick(tick);
        }

        // 1. Gather intent: player commands (camera-relative), then targeting for everyone.
        foreach (PlayerContext player in _players)
        {
            player.GatherIntent(tick);
        }

        foreach (CombatActor actor in actors)
        {
            actor.UpdateTargeting(tick, actors);
        }

        // 2. Arbitrate actions: ASC handles forced transitions, then voluntary requests.
        foreach (CombatActor actor in actors)
        {
            actor.ArbitrateActions(tick);
        }

        // 3. Evaluate timelines at each execution's current local tick.
        foreach (CombatActor actor in actors)
        {
            actor.EvaluateTimeline(tick);
        }

        // 4. Move bodies: one MoveAndSlide per body.
        foreach (CombatActor actor in actors)
        {
            actor.MoveBody(tick);
        }

        // 5. Gather contacts and 6. resolve combat: Milestone 2 (hitboxes, CombatResolver).

        // 7. End tick: completion and cleanup, clocks, presentation sampling, cameras.
        foreach (CombatActor actor in actors)
        {
            actor.EndTick(tick);
        }

        foreach (PlayerContext player in _players)
        {
            player.UpdatePresentation(tick, actors);
        }

        WorldTick++;
        TotalTicksRun++;
        LastTickMilliseconds = (Time.GetTicksUsec() - startMicroseconds) / 1000.0;
        TickCompleted?.Invoke(tick);
    }

    /// <summary>
    /// Arena reset (Runtime v0.2 §6): end every execution, clear commands, targets and traces,
    /// restore actors to their spawn state, restart the world clock. The engine keeps running.
    /// </summary>
    private void ResetArenaNow()
    {
        WorldTick = 0;
        Trace.Clear();
        foreach (CombatActor actor in _actors)
        {
            actor.ResetToSpawn(WorldTick);
        }

        foreach (PlayerContext player in _players)
        {
            player.ResetRuntimeState();
        }

        Trace.Add(WorldTick, ActorId.None, TraceCategory.World, "arena reset");
        ResetCompleted?.Invoke();
    }
}
