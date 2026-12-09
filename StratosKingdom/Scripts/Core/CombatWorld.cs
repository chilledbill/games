using System;
using System.Collections.Generic;
using Godot;
using StratosKingdom.Abilities;
using StratosKingdom.Characters;
using StratosKingdom.Combat;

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
    private readonly List<CombatActor> _newActors = new();
    private readonly Dictionary<CombatActor, Action> _enemyExitHandlers = new();
    private readonly List<PlayerContext> _players = new();
    private int _nextActorNumber = 1;
    private bool _stepRequested;
    private bool _resetRequested;
    private float _slowMotionFactor = 1.0f;
    private CombatResolver? _resolver;
    private bool _runningTick;

    /// <summary>World combat switches (hitstop, buffer lifetime). Shared resource; the lab swaps copies.</summary>
    [Export]
    public CombatRules? Rules { get; set; }

    /// <summary>Index of the tick that will run next. Starts at 0 and restarts on reset.</summary>
    public int WorldTick { get; private set; }

    /// <summary>Ticks run since the scene started (never reset). Used for profiling.</summary>
    public long TotalTicksRun { get; private set; }

    public bool IsPaused { get; private set; }

    public float SlowMotionFactor => _slowMotionFactor;

    public TraceLog Trace { get; } = new();

    /// <summary>Phases 5 and 6: contacts and hit resolution.</summary>
    public CombatResolver Resolver => _resolver ??= new CombatResolver(Trace, Rules ?? new CombatRules());

    public IReadOnlyList<CombatActor> Actors => _actors;
    internal IReadOnlyList<CombatActor> ActorsAddedAtBoundary => _newActors;

    public IReadOnlyList<PlayerContext> Players => _players;

    /// <summary>Milliseconds spent in the last <see cref="RunOneTick"/> (simulation cost, not rendering).</summary>
    public double LastTickMilliseconds { get; private set; }

    /// <summary>Structural boundary after phase 7. Argument: the tick index that ran.</summary>
    public event Action<int>? TickCompleted;

    /// <summary>Raised after an arena reset completes.</summary>
    public event Action? ResetCompleted;
    public event Action<CombatActor>? ActorRegistered;

    public override void _Ready()
    {
        ProcessPhysicsPriority = 0;
        Engine.PhysicsTicksPerSecond = Kh2Units.TicksPerSecond;
    }

    public override void _ExitTree()
    {
        // Slow motion changes the engine's physics rate; never leak it to other scenes or tests.
        Engine.PhysicsTicksPerSecond = Kh2Units.TicksPerSecond;
        foreach ((CombatActor enemy, Action handler) in _enemyExitHandlers)
        {
            enemy.TreeExiting -= handler;
        }

        _enemyExitHandlers.Clear();
    }

    /// <summary>
    /// Registers a wired actor. Actors receive stable, never-reused IDs in registration order,
    /// which is also the stable processing order.
    /// </summary>
    public ActorId RegisterActor(CombatActor actor)
    {
        if (_runningTick || _actors.Contains(actor))
        {
            throw new InvalidOperationException("Register a new actor at a world boundary.");
        }

        var id = new ActorId(_nextActorNumber++);
        _actors.Add(actor);
        _newActors.Add(actor);
        actor.InitializeForWorld(id, Trace);
        actor.AttackBufferTicks = Resolver.Rules.AttackBufferTicks;
        actor.Aerial = Resolver.Rules.Aerial;
        actor.ContextualAction = Resolver.Rules.Action;
        if (actor.Abilities != null)
        {
            // An attack that ends clears its marks in every ledger (KH2 hit record rule).
            actor.Abilities.ExecutionEnded += OnExecutionEnded;
        }
        if (actor.Team == ActorTeam.Enemy)
        {
            // A scene can leave the tree with its spawner while the world remains active.
            Action exiting = () => UnregisterEnemy(actor);
            _enemyExitHandlers.Add(actor, exiting);
            actor.TreeExiting += exiting;
        }

        Trace.Add(WorldTick, id, TraceCategory.World, $"registered {actor.DisplayName} ({actor.Team})");
        ActorRegistered?.Invoke(actor);
        return id;
    }

    private void OnExecutionEnded(AbilityExecution execution) =>
        Resolver.OnExecutionEnded(execution.Owner, execution.Id, _actors);

    /// <summary>Retires an enemy at a structural boundary and frees its scene after detaching it.</summary>
    public bool RemoveEnemy(CombatActor actor)
    {
        if (_runningTick)
        {
            throw new InvalidOperationException("Remove enemies at a world boundary.");
        }

        if (!UnregisterEnemy(actor))
        {
            return false;
        }

        actor.GetParent()?.RemoveChild(actor);
        actor.QueueFree();
        return true;
    }

    private bool UnregisterEnemy(CombatActor actor)
    {
        if (!_enemyExitHandlers.Remove(actor, out Action? exiting))
        {
            return false;
        }

        actor.TreeExiting -= exiting;
        // Let ASC execution cleanup run with its ledger callback still connected.
        actor.Defeat(WorldTick, "removed from world");
        if (actor.Abilities != null)
        {
            actor.Abilities.ExecutionEnded -= OnExecutionEnded;
        }

        _actors.Remove(actor);
        _newActors.Remove(actor);
        Resolver.ForgetActor(actor);
        foreach (CombatActor other in _actors)
        {
            other.Targeting?.ForgetActor(actor.Id, WorldTick);
        }

        Trace.Add(WorldTick, actor.Id, TraceCategory.World, $"removed {actor.DisplayName}");
        return true;
    }

    public void RegisterPlayer(PlayerContext context)
    {
        _players.Add(context);
        context.Initialize();
    }

    /// <summary>Lab: replace the combat switches. Applies from the next tick.</summary>
    public void SetRules(CombatRules rules)
    {
        Rules = rules;
        Resolver.Rules = rules;
        foreach (CombatActor actor in _actors)
        {
            actor.AttackBufferTicks = rules.AttackBufferTicks;
            actor.Aerial = rules.Aerial;
            actor.ContextualAction = rules.Action;
        }

        Trace.Add(WorldTick, ActorId.None, TraceCategory.Lab, $"combat rules: hitstop {(rules.HitstopEnabled ? "on" : "off")}, targets {(rules.TargetsCannotDie ? "cannot die" : "can die")}, buffer {rules.AttackBufferTicks} ticks");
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
            // The reset frame runs no tick: teleported bodies must reach the physics server's
            // broadphase (next physics step) before anyone moves, otherwise a body teleported
            // onto another's stale position is pushed out of it (found with Jolt in 0.2.0).
            _resetRequested = false;
            ResetArenaNow();
            return;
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
        _runningTick = true;
        _newActors.Clear();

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
            actor.Brain?.Gather(actors);
            actor.UpdateTargeting(tick, actors);
        }

        // 2. Arbitrate actions: ASC handles forced transitions, then voluntary requests.
        foreach (CombatActor actor in actors)
        {
            actor.ArbitrateActions(tick, actors);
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

        // 5. Gather contacts: live hit volumes after movement (no damage yet).
        Resolver.GatherContacts(tick, actors);

        // 6. Resolve combat: ledger, damage, contact confirmation, reaction and hitstop requests.
        Resolver.Resolve(tick);

        // 7. End tick: completion and cleanup, defeat, actor clocks, ledgers, presentation, cameras.
        foreach (CombatActor actor in actors)
        {
            actor.EndTick(tick);
        }

        Resolver.TickLedgers(actors);

        foreach (PlayerContext player in _players)
        {
            player.UpdatePresentation(tick, actors);
        }

        WorldTick++;
        TotalTicksRun++;
        LastTickMilliseconds = (Time.GetTicksUsec() - startMicroseconds) / 1000.0;
        _runningTick = false;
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
        Resolver.ResetRuntimeState();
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
