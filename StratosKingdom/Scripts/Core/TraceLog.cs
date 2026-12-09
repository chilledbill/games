using System.Collections.Generic;

namespace StratosKingdom.Core;

public enum TraceCategory
{
    World,
    Input,
    Request,
    Rejection,
    Activation,
    Cancel,
    Completion,
    Tag,
    Movement,
    Targeting,
    Camera,
    Lab,
    Combat,
}

/// <summary>One meaningful state change. Not written every tick (GAS-Lite §6).</summary>
public readonly record struct TraceEntry(int WorldTick, ActorId Actor, TraceCategory Category, string Message)
{
    public override string ToString() => $"tick={WorldTick} actor={Actor} {Category}: {Message}";
}

/// <summary>
/// Bounded ring buffer of trace events for the Combat Lab overlay and diagnostic export.
/// Owned by <see cref="CombatWorld"/>; components receive it through explicit setup.
/// </summary>
public sealed class TraceLog
{
    private readonly TraceEntry[] _entries;
    private int _nextIndex;
    private int _count;

    public TraceLog(int capacity = 2048)
    {
        _entries = new TraceEntry[capacity];
    }

    public int Count => _count;

    /// <summary>Echo every entry to the Godot output (useful in headless test runs).</summary>
    public bool EchoToConsole { get; set; }

    public void Add(int worldTick, ActorId actor, TraceCategory category, string message)
    {
        var entry = new TraceEntry(worldTick, actor, category, message);
        _entries[_nextIndex] = entry;
        _nextIndex = (_nextIndex + 1) % _entries.Length;
        if (_count < _entries.Length)
        {
            _count++;
        }

        if (EchoToConsole)
        {
            Godot.GD.Print(entry.ToString());
        }
    }

    /// <summary>Returns up to <paramref name="maximum"/> most recent entries, oldest first.</summary>
    public List<TraceEntry> Recent(int maximum)
    {
        int take = System.Math.Min(maximum, _count);
        var result = new List<TraceEntry>(take);
        for (int i = take; i > 0; i--)
        {
            int index = (_nextIndex - i + _entries.Length) % _entries.Length;
            result.Add(_entries[index]);
        }

        return result;
    }

    public void Clear()
    {
        _nextIndex = 0;
        _count = 0;
    }
}
