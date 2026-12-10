using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Linq;
using System.Threading.Tasks;
using Godot;
using StratosKingdom.Tests.Integration;
using StratosKingdom.Tests.Unit;

namespace StratosKingdom.Tests.Framework;

/// <summary>
/// Dependency-free test runner executed inside Godot headless (GAS-Lite §8: "a Godot .NET
/// headless test scene with explicit exit status"). Runs pure unit tests first, then
/// integration tests that load the real Combat Lab and step real physics.
///
/// Command (see README): <c>godot --headless --path . --fixed-fps 60 res://Tests/TestRunner.tscn</c>
/// User arguments after <c>--</c>:
///   <c>--filter=TEXT</c>   run only tests whose id or name contains TEXT
///   <c>--unit-only</c>     skip integration tests
///   <c>--digest</c>        only run the render-rate digest scenario and print its hash (T24)
/// Exit code: 0 when every executed test passed, 1 otherwise.
/// </summary>
public partial class TestRunner : Node
{
    private readonly List<(string Id, string Name, bool Passed, double Milliseconds, TestContext Context, string? Error)> _results = new();

    public override async void _Ready()
    {
        string[] args = OS.GetCmdlineUserArgs();
        string? filter = args.FirstOrDefault(arg => arg.StartsWith("--filter="))?.Substring("--filter=".Length);
        bool unitOnly = args.Contains("--unit-only");
        bool digestOnly = args.Contains("--digest");

        int exitCode;
        try
        {
            exitCode = digestOnly ? await RunDigestOnly() : await RunAll(filter, unitOnly);
        }
        catch (Exception exception)
        {
            GD.PrintErr($"[TestRunner] crashed: {exception}");
            exitCode = 2;
        }

        // Release every managed wrapper (thousands of short-lived query objects from the
        // integration runs) before the engine shuts down; otherwise Godot .NET can abort at exit
        // with "script_bindings is not empty" even though all tests passed.
        await ToSignal(GetTree(), SceneTree.SignalName.ProcessFrame);
        System.GC.Collect();
        System.GC.WaitForPendingFinalizers();
        System.GC.Collect();
        await ToSignal(GetTree(), SceneTree.SignalName.ProcessFrame);
        GetTree().Quit(exitCode);
    }

    private async Task<int> RunAll(string? filter, bool unitOnly)
    {
        GD.Print($"StratosKingdom tests | {Engine.GetVersionInfo()["string"]} | .NET {System.Environment.Version} | physics {Engine.PhysicsTicksPerSecond} Hz");
        var stopwatch = Stopwatch.StartNew();

        foreach (UnitTestCase test in UnitTests.All().Where(test => Matches(filter, test.Id, test.Name)))
        {
            RunUnit(test);
        }

        if (!unitOnly)
        {
            var harness = new IntegrationHarness(this);
            IEnumerable<IntegrationTestCase> integration = IntegrationTests.All()
                .Concat(CombatIntegrationTests.All()).Concat(EnemySpawnerTests.All()).Concat(EnemyBehaviorTests.All()).Concat(Milestone3IntegrationTests.All()).Concat(ReadabilityIntegrationTests.All()).Concat(AerialIntegrationTests.All()).Concat(UpperSlashInputTests.All()).Concat(DefenseTests.All());
            foreach (IntegrationTestCase test in integration.Where(test => Matches(filter, test.Id, test.Name)))
            {
                await RunIntegration(harness, test);
            }
        }

        int passed = _results.Count(result => result.Passed);
        int failed = _results.Count - passed;
        int checks = _results.Sum(result => result.Context.CheckCount);
        GD.Print(string.Empty);
        GD.Print($"RESULT: {passed} passed, {failed} failed, {_results.Count} tests, {checks} checks, {stopwatch.Elapsed.TotalSeconds:0.00} s");
        return failed == 0 ? 0 : 1;
    }

    private async Task<int> RunDigestOnly()
    {
        var harness = new IntegrationHarness(this);
        var context = new TestContext();
        // Movement scenario (Milestone 1), combat scenario (Milestone 2) and aerial scenario
        // (Milestone 4), joined. The first two parts are unchanged since 0.2.x, so a changed prefix
        // means ground behavior changed.
        string movement = await RenderRateScenario.RunAndDigest(harness, context);
        string combat = await CombatScenario.RunAndDigest(harness, context);
        string aerial = await AerialScenario.RunAndDigest(harness, context);
        string defense = await RenderRateScenario.RunAndDigest(harness, context, lab =>
        {
            harness.SetScript(lab, tick => new InputSystem.ScriptedPad
            {
                Action = tick < 2 || tick is >= 32 and < 47 || tick == 91,
                Stick = tick is >= 32 and < 55 ? Vector2.Right : Vector2.Zero,
                Jump = tick is >= 80 and < 88,
            });
            return null;
        });
        string digest = $"{movement}-{combat}-{aerial}-{defense}";
        GD.Print($"DIGEST {digest} fixed_fps={Engine.GetFramesPerSecond():0} physics={Engine.PhysicsTicksPerSecond}");
        foreach (string note in context.Notes)
        {
            GD.Print($"  note: {note}");
        }

        foreach (string failure in context.Failures)
        {
            GD.PrintErr($"  FAIL: {failure}");
        }

        return context.Failures.Count == 0 ? 0 : 1;
    }

    private void RunUnit(UnitTestCase test)
    {
        var context = new TestContext();
        var stopwatch = Stopwatch.StartNew();
        string? error = null;
        try
        {
            test.Body(context);
        }
        catch (TestAbortedException)
        {
        }
        catch (Exception exception)
        {
            error = exception.ToString();
        }

        context.FreeTracked();
        Record(test.Id, test.Name, context, stopwatch.Elapsed.TotalMilliseconds, error);
    }

    private async Task RunIntegration(IntegrationHarness harness, IntegrationTestCase test)
    {
        var context = new TestContext();
        var stopwatch = Stopwatch.StartNew();
        string? error = null;
        try
        {
            await test.Body(harness, context);
        }
        catch (TestAbortedException)
        {
        }
        catch (Exception exception)
        {
            error = exception.ToString();
        }

        // Clean up anything a failed test left behind.
        foreach (Node child in GetChildren())
        {
            child.QueueFree();
        }

        await harness.RunFrames(1);
        Engine.PhysicsTicksPerSecond = 60;
        Record(test.Id, test.Name, context, stopwatch.Elapsed.TotalMilliseconds, error);
    }

    private void Record(string id, string name, TestContext context, double milliseconds, string? error)
    {
        bool passed = context.Failures.Count == 0 && error == null && context.CheckCount > 0;
        _results.Add((id, name, passed, milliseconds, context, error));
        GD.Print($"[{(passed ? "PASS" : "FAIL")}] {id} {name} ({context.CheckCount} checks, {milliseconds:0} ms)");
        foreach (string note in context.Notes)
        {
            GD.Print($"       note: {note}");
        }

        foreach (string failure in context.Failures)
        {
            GD.PrintErr($"       FAIL: {failure}");
        }

        if (context.CheckCount == 0 && error == null)
        {
            GD.PrintErr("       FAIL: test made no checks");
        }

        if (error != null)
        {
            GD.PrintErr($"       ERROR: {error}");
        }
    }

    private static bool Matches(string? filter, string id, string name)
    {
        return string.IsNullOrEmpty(filter)
            || id.Contains(filter, StringComparison.OrdinalIgnoreCase)
            || name.Contains(filter, StringComparison.OrdinalIgnoreCase);
    }
}
