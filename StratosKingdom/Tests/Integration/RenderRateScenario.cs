using System.Security.Cryptography;
using System.Text;
using System.Threading.Tasks;
using Godot;
using StratosKingdom.InputSystem;
using StratosKingdom.Tests.Framework;

namespace StratosKingdom.Tests.Integration;

/// <summary>
/// T24 / T26 fixture: a fixed scripted input sequence (run, turn, jump, lock-on, switch, land)
/// whose per-tick trace is hashed. The same build must produce the same digest at any render
/// rate (run with different <c>--fixed-fps</c>) and on repeated runs in one process.
/// Positions are rounded to 0.1 mm so the digest tolerates float noise but not behavior changes.
/// </summary>
public static class RenderRateScenario
{
    public const int Ticks = 240;

    public static ScriptedPad Script(int tick)
    {
        // Run right, curve toward the dummies, jump, lock on, switch target, land and walk.
        Vector2 stick = tick switch
        {
            < 40 => new Vector2(1, 0),
            < 70 => new Vector2(0.7f, -0.7f),
            < 120 => new Vector2(0, -1),
            < 160 => new Vector2(-0.35f, 0),
            _ => Vector2.Zero,
        };
        return new ScriptedPad
        {
            Stick = stick,
            Jump = tick is >= 75 and < 95 || tick is >= 180 and < 184,
            LockOn = tick is 100 or 101,
            SwitchRight = tick == 130,
        };
    }

    public static async Task<string> RunAndDigest(IntegrationHarness harness, TestContext context, System.Func<LabInstance, System.IDisposable?>? setup = null)
    {
        LabInstance lab = harness.LoadLab(Script);
        System.IDisposable? attached = setup?.Invoke(lab);
        var builder = new StringBuilder();
        using var recorder = new TickRecorder(lab.World, lab.Player);
        await harness.RunTicks(lab.World, Ticks);
        foreach (TickSample sample in recorder.Samples)
        {
            Vector3 p = sample.Position;
            builder.Append($"{sample.WorldTick}:{p.X:0.0000},{p.Y:0.0000},{p.Z:0.0000}:{sample.FacingYaw:0.0000}:{sample.Grounded}:{sample.Action}@{sample.ActionTick}:{sample.SoftTarget}/{sample.HardLock}\n");
        }

        context.True(recorder.Samples.Count == Ticks, $"recorded {recorder.Samples.Count} ticks");
        TickSample last = recorder.Samples[^1];
        context.Note($"scenario end: pos {last.Position} grounded {last.Grounded} lock {last.HardLock}");
        attached?.Dispose();
        await harness.Unload(lab);

        byte[] hash = SHA256.HashData(Encoding.UTF8.GetBytes(builder.ToString()));
        return System.Convert.ToHexString(hash)[..16];
    }
}
