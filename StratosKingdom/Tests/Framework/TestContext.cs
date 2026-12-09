using System;
using System.Collections.Generic;
using System.Threading.Tasks;

namespace StratosKingdom.Tests.Framework;

/// <summary>Thrown to stop a test after a failed required check.</summary>
public sealed class TestAbortedException : Exception
{
    public TestAbortedException(string message)
        : base(message)
    {
    }
}

/// <summary>
/// Minimal assertion helper for the dependency-free test runner. Every check records a
/// failure message instead of throwing, so one test can report several problems; use
/// <see cref="Require"/> when continuing would be meaningless.
/// </summary>
public sealed class TestContext
{
    private readonly List<string> _failures = new();
    private readonly List<string> _notes = new();
    private readonly List<Godot.Node> _tracked = new();

    public IReadOnlyList<string> Failures => _failures;

    public IReadOnlyList<string> Notes => _notes;

    public int CheckCount { get; private set; }

    public void True(bool condition, string message)
    {
        CheckCount++;
        if (!condition)
        {
            _failures.Add(message);
        }
    }

    public void False(bool condition, string message) => True(!condition, message);

    public void Equal<T>(T expected, T actual, string message)
    {
        True(EqualityComparer<T>.Default.Equals(expected, actual), $"{message}: expected {expected}, got {actual}");
    }

    public void Near(double expected, double actual, double tolerance, string message)
    {
        True(Math.Abs(expected - actual) <= tolerance, $"{message}: expected {expected:0.#####} ± {tolerance:0.#####}, got {actual:0.#####}");
    }

    /// <summary>A failed requirement stops the test immediately.</summary>
    public void Require(bool condition, string message)
    {
        True(condition, message);
        if (!condition)
        {
            throw new TestAbortedException(message);
        }
    }

    /// <summary>Nodes created outside the scene tree; freed by the runner after the test.</summary>
    public T Track<T>(T node)
        where T : Godot.Node
    {
        _tracked.Add(node);
        return node;
    }

    public void FreeTracked()
    {
        foreach (Godot.Node node in _tracked)
        {
            if (Godot.GodotObject.IsInstanceValid(node))
            {
                node.Free();
            }
        }

        _tracked.Clear();
    }

    /// <summary>Measured values worth recording in DEVELOPMENT_STATUS.md (printed with the result).</summary>
    public void Note(string message)
    {
        _notes.Add(message);
    }
}

/// <summary>A pure test: no scene tree, no physics.</summary>
public sealed record UnitTestCase(string Id, string Name, Action<TestContext> Body);

/// <summary>A test that loads scenes and runs real physics frames.</summary>
public sealed record IntegrationTestCase(string Id, string Name, Func<IntegrationHarness, TestContext, Task> Body);
