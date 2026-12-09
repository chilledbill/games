using System;
using System.Collections.Generic;
using Godot;
using StratosKingdom.Abilities;
using StratosKingdom.Characters;
using StratosKingdom.Core;

namespace StratosKingdom.Enemies;

/// <summary>One authored roster, independent of UI. Placement and cleanup run after phase 7.</summary>
public partial class EnemySpawner : Node3D
{
    private const int RetryTicks = 15;
    private const int RandomAttempts = 12;
    private const int PlacementBudgetPerTick = 8;
    private readonly SpawnPlacement _placement = new();
    private readonly List<LiveEnemy> _live = new();
    private readonly List<SpawnSlot> _pending = new();
    private readonly Queue<SpawnCommand> _commands = new();
    private readonly HashSet<int> _enteredSlots = new();
    private CombatWorld? _world;
    private CombatActor? _anchor;
    private EnemySpawnSettings? _active;
    private EnemySpawnSettings? _requestedTuning;
    private Random _random = new(0);
    private int _nextManualSlot;
    private long? _nextWaveTick;
    private long? _waveCompletedAt;

    [Export] public Godot.Collections.Array<EnemySpawnType> Catalog { get; set; } = new();

    public int LiveCount => _live.Count;
    public int PendingCount => _pending.Count;
    public int WaveNumber { get; private set; }
    public bool PlacementEnabled { get; set; } = true;
    public string Status { get; private set; } = "Ready";

    public void ConnectWorld(CombatWorld world, CombatActor anchor)
    {
        if (_world != null)
        {
            throw new InvalidOperationException("Connect each spawner once.");
        }

        _world = world;
        _anchor = anchor;
        world.TickCompleted += OnTickCompleted;
        world.ResetCompleted += OnArenaReset;
    }

    public override void _ExitTree()
    {
        if (_world != null)
        {
            _world.TickCompleted -= OnTickCompleted;
            _world.ResetCompleted -= OnArenaReset;
        }
    }

    /// <summary>Manual adds a batch. Other modes start their selected encounter.</summary>
    public void RequestSpawn(EnemySpawnSettings settings) => _commands.Enqueue(new(CommandKind.Spawn, settings.Normalize()));
    public void RequestRestart(EnemySpawnSettings settings) => _commands.Enqueue(new(CommandKind.Restart, settings.Normalize()));
    public void RequestClear() => _commands.Enqueue(new(CommandKind.Clear, null));
    public void RequestTuning(EnemySpawnSettings settings) => _requestedTuning = settings.Normalize();

    /// <summary>For an explicit scene/fixture transition at a CombatWorld structural boundary.</summary>
    public void ClearAtBoundary()
    {
        _commands.Clear();
        _requestedTuning = null;
        StopEncounter();
    }

    private void StopEncounter()
    {
        foreach (LiveEnemy enemy in _live)
        {
            _world!.RemoveEnemy(enemy.Actor);
        }

        _live.Clear();
        _pending.Clear();
        _enteredSlots.Clear();
        _active = null;
        _nextWaveTick = null;
        _waveCompletedAt = null;
        _nextManualSlot = 0;
        WaveNumber = 0;
        Status = "Cleared";
    }

    private void OnArenaReset()
    {
        EnemySpawnSettings? previous = _active;
        ClearAtBoundary();
        if (previous != null)
        {
            StartEncounter(previous, _world!.TotalTicksRun + 1);
        }
    }

    private void OnTickCompleted(int tick)
    {
        long now = _world!.TotalTicksRun;
        while (_commands.TryDequeue(out SpawnCommand command))
        {
            if (command.Kind == CommandKind.Clear)
            {
                StopEncounter();
            }
            else if (command.Settings is { Mode: EncounterMode.Manual } manual
                && command.Kind == CommandKind.Spawn && _active?.Mode == EncounterMode.Manual)
            {
                if (_active.Seed != manual.Seed)
                {
                    _random = new Random(manual.Seed);
                }

                _active = manual;
                QueueManualBatch(manual, now + 1);
            }
            else
            {
                // Give the physics server a step between removing bodies and validating their replacements.
                StartEncounter(command.Settings!, now + 1);
            }
        }

        EnemySpawnSettings? tuning = _requestedTuning;
        _requestedTuning = null;
        if (_active == null)
        {
            return;
        }

        RemoveDefeated(now);
        if (tuning != null && tuning != _active)
        {
            Retune(tuning, now);
        }

        if (!PlacementEnabled)
        {
            Status = "Waiting for the player to walk in";
            return;
        }

        AdvanceWave(now, _active);
        PlaceDueEnemies(now, _active.Capacity);
    }

    private void Retune(EnemySpawnSettings settings, long now)
    {
        EnemySpawnSettings previous = _active!;
        _active = settings;
        if (previous.Seed != settings.Seed)
        {
            _random = new Random(settings.Seed);
        }

        if (previous.Health != settings.Health)
        {
            foreach (LiveEnemy enemy in _live)
            {
                enemy.Actor.Abilities!.Attributes.RetuneMaxHp(settings.Health == 0 ? enemy.AuthoredHealth : settings.Health);
            }
        }

        if (previous.Mode != settings.Mode)
        {
            _pending.Clear();
            _nextWaveTick = null;
            _waveCompletedAt = null;
            WaveNumber = settings.Mode == EncounterMode.EndlessWaves ? 1 : 0;
        }

        int count = CountFor(settings);
        if (settings.Mode != EncounterMode.Manual)
        {
            _pending.RemoveAll(slot => slot.Index >= count);
            for (int index = 0; index < count; index++)
            {
                bool occupied = _live.Exists(enemy => enemy.Slot.Index == index) || _pending.Exists(slot => slot.Index == index);
                if (!occupied && (settings.Mode == EncounterMode.Respawn || !_enteredSlots.Contains(index)))
                {
                    _pending.Add(new SpawnSlot(settings, SelectType(settings.EnemyType, index), index, count, now + 1));
                }
            }
        }

        for (int index = 0; index < _pending.Count; index++)
        {
            SpawnSlot slot = _pending[index];
            long due = slot.DefeatedAt is long defeated ? defeated + Math.Max(1, settings.DelayTicks) : slot.Due;
            _pending[index] = slot with
            {
                Settings = settings, Type = SelectType(settings.EnemyType, slot.Index),
                Slots = settings.Mode == EncounterMode.Manual ? settings.Capacity : count, Due = due,
            };
        }

        if (_waveCompletedAt is long completed && settings.Mode == EncounterMode.EndlessWaves)
        {
            _nextWaveTick = completed + Math.Max(1, settings.DelayTicks);
        }
    }

    private void StartEncounter(EnemySpawnSettings settings, long firstTick)
    {
        StopEncounter();
        if (Catalog.Count == 0)
        {
            Status = "No enemy types configured";
            return;
        }

        _active = settings;
        _random = new Random(settings.Seed);
        if (settings.Mode == EncounterMode.Manual)
        {
            QueueManualBatch(settings, firstTick);
        }
        else
        {
            QueueWave(settings, firstTick);
        }
    }

    private void QueueManualBatch(EnemySpawnSettings settings, long due)
    {
        int count = Math.Min(settings.Count, settings.Capacity - _live.Count - _pending.Count);
        for (int index = 0; index < count; index++)
        {
            int slot = _nextManualSlot++;
            _pending.Add(new SpawnSlot(settings, SelectType(settings.EnemyType, slot),
                slot % settings.Capacity, settings.Capacity, due));
        }

        Status = count > 0 ? "Manual batch queued" : "At capacity";
    }

    private void QueueWave(EnemySpawnSettings settings, long due)
    {
        if (settings.Mode == EncounterMode.EndlessWaves)
        {
            WaveNumber++;
        }
        _enteredSlots.Clear();
        int count = CountFor(settings);
        for (int index = 0; index < count; index++)
        {
            _pending.Add(new SpawnSlot(settings, SelectType(settings.EnemyType, index), index, count, due));
        }

        Status = settings.Mode == EncounterMode.EndlessWaves ? $"Wave {WaveNumber} queued" : "Encounter queued";
    }

    private static int CountFor(EnemySpawnSettings settings) =>
        settings.Mode == EncounterMode.Respawn ? Math.Min(settings.Count, settings.Capacity) : settings.Count;

    private EnemySpawnType SelectType(string key, int index)
    {
        if (key != EnemySpawnSettings.Mixed)
        {
            foreach (EnemySpawnType type in Catalog)
            {
                if (type.Key == key)
                {
                    return type;
                }
            }
        }

        return Catalog[index % Catalog.Count];
    }

    private void RemoveDefeated(long now)
    {
        for (int index = 0; index < _live.Count;)
        {
            LiveEnemy enemy = _live[index];
            // Another system may already have retired this actor at the structural boundary.
            bool registered = _world!.FindActor(enemy.Id) == enemy.Actor;
            if (registered && !enemy.Actor.IsDefeated)
            {
                index++;
                continue;
            }

            if (registered)
            {
                _world.RemoveEnemy(enemy.Actor);
            }

            _live.RemoveAt(index);
            if (_active is { Mode: EncounterMode.Respawn } settings && enemy.Slot.Index < CountFor(settings)
                && !_pending.Exists(slot => slot.Index == enemy.Slot.Index))
            {
                _pending.Add(enemy.Slot with { Settings = settings, Type = SelectType(settings.EnemyType, enemy.Slot.Index),
                    Slots = CountFor(settings), DefeatedAt = now, Due = now + Math.Max(1, settings.DelayTicks) });
                Status = "Waiting to respawn";
            }
        }
    }

    private void PlaceDueEnemies(long now, int capacity)
    {
        int attempts = 0;
        for (int index = 0; index < _pending.Count && _live.Count < capacity && attempts < PlacementBudgetPerTick;)
        {
            SpawnSlot slot = _pending[index];
            if (slot.Due > now)
            {
                index++;
                continue;
            }

            attempts++;
            if (TrySpawn(slot))
            {
                _enteredSlots.Add(slot.Index);
                _pending.RemoveAt(index);
            }
            else
            {
                _pending[index++] = slot with { Due = now + RetryTicks, DefeatedAt = null };
            }
        }
    }

    private void AdvanceWave(long now, EnemySpawnSettings settings)
    {
        if (_live.Count != 0 || _pending.Count != 0)
        {
            _nextWaveTick = null;
            _waveCompletedAt = null;
            return;
        }

        if (settings.Mode == EncounterMode.Fixed)
        {
            Status = "Encounter complete";
        }
        else if (settings.Mode == EncounterMode.EndlessWaves)
        {
            _waveCompletedAt ??= now;
            _nextWaveTick ??= now + Math.Max(1, settings.DelayTicks);
            if (now >= _nextWaveTick)
            {
                _nextWaveTick = null;
                _waveCompletedAt = null;
                QueueWave(settings, now);
            }
            else
            {
                Status = $"Wave {WaveNumber} complete";
            }
        }
    }

    private bool TrySpawn(SpawnSlot slot)
    {
        if (_anchor == null || _anchor.IsDefeated || slot.Type.Scene == null)
        {
            Status = _anchor?.IsDefeated == true ? "Waiting for player" : "Missing enemy scene or spawn anchor";
            return false;
        }

        CombatActor? instance = slot.Type.InstantiateActor();
        if (instance is not CombatActor { Team: ActorTeam.Enemy, Abilities: { } abilities } actor
            || SpawnPlacement.ReadBodyShape(actor) is not { } body)
        {
            instance?.Free();
            Status = $"Invalid scene for {slot.Type.Label}";
            return false;
        }

        if (!FindPosition(slot, body, out Transform3D spawn))
        {
            actor.Free();
            Status = "Spawn blocked. Retrying";
            return false;
        }

        int authoredHealth = abilities.StartingAttributes?.MaxHp ?? 100;
        if (slot.Settings.Health > 0)
        {
            var profile = abilities.StartingAttributes == null ? new AttributeProfile()
                : (AttributeProfile)abilities.StartingAttributes.Duplicate();
            profile.MaxHp = slot.Settings.Health;
            abilities.StartingAttributes = profile;
        }

        actor.Transform = GlobalTransform.AffineInverse() * spawn;
        AddChild(actor);
        ActorId id = _world!.RegisterActor(actor);
        _live.Add(new LiveEnemy(actor, id, slot, authoredHealth));
        Status = $"Spawned {slot.Type.Label}";
        return true;
    }

    private bool FindPosition(SpawnSlot slot, in SpawnPlacement.BodyShape body, out Transform3D spawn)
    {
        CombatActor anchor = _anchor!;
        EnemySpawnSettings settings = slot.Settings;
        float centerAngle = anchor.FacingYaw + Mathf.DegToRad(settings.AngleDegrees);
        for (int attempt = 0; attempt < (settings.Randomized ? RandomAttempts : 1); attempt++)
        {
            float angle = settings.Randomized ? centerAngle + (_random.NextSingle() - 0.5f) * Mathf.Tau / 3.0f
                : centerAngle + Mathf.Tau * slot.Index / slot.Slots;
            float distance = settings.Randomized ? settings.Distance * (0.8f + 0.4f * _random.NextSingle()) : settings.Distance;
            Vector3 sample = anchor.GlobalPosition + AngleMath.FromPlanar(AngleMath.DirectionFromYaw(angle) * distance);
            if (_placement.TryFind(anchor, body, sample, out spawn) && !OverlapsRecentlySpawned(spawn, body))
            {
                return true;
            }
        }

        spawn = default;
        return false;
    }

    // Bodies added together at phase 7 can be newer than the physics broadphase's query results.
    private bool OverlapsRecentlySpawned(Transform3D spawn, in SpawnPlacement.BodyShape shape)
    {
        Aabb bounds = spawn * shape.LocalBounds;
        foreach (CombatActor actor in _world!.ActorsAddedAtBoundary)
        {
            if (SpawnPlacement.ReadBodyShape(actor) is not { } body)
            {
                continue;
            }

            Aabb other = actor.GlobalTransform * body.LocalBounds;
            if (bounds.Position.Y < other.End.Y && other.Position.Y < bounds.End.Y
                && AngleMath.PlanarDistance(spawn.Origin, actor.GlobalPosition) < shape.Radius + body.Radius + 0.04f)
            {
                return true;
            }
        }

        return false;
    }

    private enum CommandKind { Spawn, Restart, Clear }
    private readonly record struct SpawnCommand(CommandKind Kind, EnemySpawnSettings? Settings);
    private sealed record SpawnSlot(EnemySpawnSettings Settings, EnemySpawnType Type, int Index, int Slots,
        long Due, long? DefeatedAt = null);
    private sealed record LiveEnemy(CombatActor Actor, ActorId Id, SpawnSlot Slot, int AuthoredHealth);
}
