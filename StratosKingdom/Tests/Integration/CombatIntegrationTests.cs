using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Godot;
using StratosKingdom.Abilities;
using StratosKingdom.Characters;
using StratosKingdom.Combat;
using StratosKingdom.Core;
using StratosKingdom.Debug;
using StratosKingdom.InputSystem;
using StratosKingdom.Presentation;
using StratosKingdom.Tests.Framework;

namespace StratosKingdom.Tests.Integration;

/// <summary>Records attack starts/ends of one actor and every resolved hit in the world.</summary>
public sealed class CombatRecorder : IDisposable
{
    private readonly LabInstance _lab;

    public CombatRecorder(LabInstance lab)
    {
        _lab = lab;
        lab.Player.Abilities!.ExecutionStarted += OnStarted;
        lab.Player.Abilities.ExecutionEnded += OnEnded;
        lab.World.Resolver.HitResolved += OnHit;
    }

    public List<(int WorldTick, string AbilityId, AbilityExecution Execution)> Started { get; } = new();

    public List<AbilityExecution> Ended { get; } = new();

    public List<HitResult> Hits { get; } = new();

    public IEnumerable<string> AttackIds => Started.Where(s => s.Execution.Melee != null).Select(s => s.AbilityId);

    public void Dispose()
    {
        _lab.Player.Abilities!.ExecutionStarted -= OnStarted;
        _lab.Player.Abilities.ExecutionEnded -= OnEnded;
        _lab.World.Resolver.HitResolved -= OnHit;
    }

    private void OnStarted(AbilityExecution execution) => Started.Add((_lab.World.WorldTick, execution.Ability.Id.ToString(), execution));

    private void OnEnded(AbilityExecution execution) => Ended.Add(execution);

    private void OnHit(HitResult result) => Hits.Add(result);
}

/// <summary>
/// Milestone 2 tests in the real Combat Lab with real physics: connected chains on the
/// reported fixtures (T04/T05), whiff alternation (T06), buffering (T12), multiple hurt
/// volumes (T13), root motion into a wall (T14), target defeat mid-swing (T15), hitstop with a
/// buffered press (T20), repeatability (T24/T26).
/// </summary>
public static class CombatIntegrationTests
{
    public static IEnumerable<IntegrationTestCase> All()
    {
        yield return new IntegrationTestCase("T04-b", "120 u fixture, mashing: 151 -> 153 -> 155 all connect, 3 hits, no duplicates", Fixture120);
        yield return new IntegrationTestCase("T05-b", "250 u fixture, mashing: 153 -> 151 -> 155 all connect", Fixture250);
        yield return new IntegrationTestCase("T06-b", "No target in reach, mashing: 151 <-> 153, count stays 1, never the finisher", WhiffAlternationInLab);
        yield return new IntegrationTestCase("T12-i", "Early press waits for the chain window; one press = one swing; short buffer expires", BufferTiming);
        yield return new IntegrationTestCase("T13-b", "One swing overlapping head and body registers once", MultipleHurtVolumes);
        yield return new IntegrationTestCase("T14-b", "Root motion into a wall is truncated; no hit through the wall", RootMotionIntoWall);
        yield return new IntegrationTestCase("T15-b", "Target defeated mid-swing: swing finishes cleanly, no stale target, next swing has none", TargetDefeatedMidSwing);
        yield return new IntegrationTestCase("T20-a", "Hitstop: both freeze 3 ticks, one hit event, buffered press survives and lands late", HitstopWithBufferedPress);
        yield return new IntegrationTestCase("T20-b", "Hitstop scale preserves authored normal/finisher difference and works with cosmetics off", ScaledHitstop);
        yield return new IntegrationTestCase("T26-b", "Reset after combat restores HP, ledgers, combo state and buffer", ResetAfterCombat);
        yield return new IntegrationTestCase("T24-b", "Combat scenario digest is identical on repeated runs", RepeatableCombatScenario);
        yield return new IntegrationTestCase("T24-c", "Cosmetic feedback leaves camera-relative combat simulation identical", FeedbackDoesNotChangeCombat);
        yield return new IntegrationTestCase("FX-01", "Effective contact flashes and recoils the mesh, renders sparks and offsets the camera", ConfirmedHitFeedback);
        yield return new IntegrationTestCase("FX-02", "A whiff shows a blade trail without any impact spark, flash or camera kick", WhiffFeedback);
        yield return new IntegrationTestCase("FX-03", "Feedback panel clicks never queue a sword swing", FeedbackPanelInput);
        yield return new IntegrationTestCase("FX-04", "Live controls, presets and restore defaults update the running lab", FeedbackTuningControls);
        yield return new IntegrationTestCase("FX-05", "Portable feedback profile round-trips and validates imported values", FeedbackProfileRoundTrip);
        yield return new IntegrationTestCase("FX-06", "Player hit uses ASC flinch and independent incoming feedback", PlayerHitFeedback);
        yield return new IntegrationTestCase("T20-c", "Normal and finisher hitstop overrides apply independently to confirmed hits", HitstopOverrides);
    }

    /// <summary>A press every 6 ticks (2 held, 4 released) until <paramref name="untilTick"/>.</summary>
    public static ScriptedPad Mash(int tick, int untilTick) => new() { Attack = tick < untilTick && tick % 6 < 2 };

    /// <summary>Loads the lab, applies a dummy layout (reset), then installs the script from tick 0.</summary>
    public static async Task<LabInstance> LoadWithLayout(IntegrationHarness h, int layout, Func<int, ScriptedPad> script)
    {
        LabInstance lab = h.LoadLab();
        lab.Lab.ApplyLayout(layout);
        await h.RunFrames(2);
        h.SetScript(lab, script);
        return lab;
    }

    private static async Task Fixture120(IntegrationHarness h, TestContext t)
    {
        LabInstance lab = await LoadWithLayout(h, CombatLab.Fixture120LayoutIndex, tick => Mash(tick, 70));
        using var recorder = new CombatRecorder(lab);
        await h.RunTicks(lab.World, 150);
        CheckConnectedChain(t, lab, recorder, "ground_slash_a,ground_slash_b,ground_finisher");
        t.True(lab.Player.AttackBuffer.LastOutcome?.Result.StartsWith("dropped") ?? false,
            $"presses during the finisher are dropped (no window ahead): {lab.Player.AttackBuffer.LastOutcome}");
        await h.Unload(lab);
    }

    private static async Task Fixture250(IntegrationHarness h, TestContext t)
    {
        LabInstance lab = await LoadWithLayout(h, CombatLab.Fixture250LayoutIndex, tick => Mash(tick, 70));
        using var recorder = new CombatRecorder(lab);
        await h.RunTicks(lab.World, 150);
        CheckConnectedChain(t, lab, recorder, "ground_slash_b,ground_slash_a,ground_finisher");
        await h.Unload(lab);
    }

    private static void CheckConnectedChain(TestContext t, LabInstance lab, CombatRecorder recorder, string expected)
    {
        string sequence = string.Join(",", recorder.AttackIds);
        t.Equal(expected, sequence, "attack sequence");
        List<AbilityExecution> attacks = recorder.Started.Where(s => s.Execution.Melee != null).Select(s => s.Execution).ToList();
        t.True(attacks.All(attack => attack.Melee!.Connected), $"every swing connected ({string.Join(", ", attacks.Select(a => $"{a.Ability.Id}:{a.Melee!.EffectiveHits}"))})");
        List<HitResult> effective = recorder.Hits.Where(hit => hit.Outcome == HitOutcome.Effective).ToList();
        t.Equal(3, effective.Count, "three effective hits");
        t.True(effective.GroupBy(hit => hit.Attack).All(group => group.Count() == 1), "no live attack hit twice");
        CombatActor dummy = lab.Dummy(0);
        t.Equal(70, dummy.Abilities!.Attributes.Hp, "dummy HP 100 - 3 x 10");
        List<string> reactions = effective.Select(hit => hit.Reaction.ToString()).ToList();
        t.Equal("Flinch,Flinch,Launch", string.Join(",", reactions), "reactions");
        string ticks = string.Join(" ", recorder.Started.Where(s => s.Execution.Melee != null).Select(s => $"{s.AbilityId}@{s.WorldTick}"));
        string hits = string.Join(" ", effective.Select(hit => $"t{hit.WorldTick}"));
        t.Note($"starts {ticks}; hits {hits}; dummy ends at {dummy.GlobalPosition} hp {dummy.Abilities.Attributes.Hp}");
    }

    private static async Task WhiffAlternationInLab(IntegrationHarness h, TestContext t)
    {
        // Every dummy far behind the player, who swings (and steps) toward -Z.
        LabInstance lab = h.LoadLab();
        lab.Dummy(0).SpawnTransform = new Transform3D(Basis.Identity, new Vector3(0, 0, 6));
        lab.Dummy(1).SpawnTransform = new Transform3D(Basis.Identity, new Vector3(6, 0, 6));
        lab.Dummy(2).SpawnTransform = new Transform3D(Basis.Identity, new Vector3(-6, 0, 6));
        lab.World.RequestReset();
        await h.RunFrames(2);
        h.SetScript(lab, tick => Mash(tick, 200));
        using var recorder = new CombatRecorder(lab);
        int maxCount = 0;
        void Watch(int tick) => maxCount = Math.Max(maxCount, lab.Player.Combo!.State.Count);
        lab.World.TickCompleted += Watch;
        await h.RunTicks(lab.World, 220);
        lab.World.TickCompleted -= Watch;
        List<string> ids = recorder.AttackIds.ToList();
        t.True(ids.Count >= 6, $"several swings ({ids.Count})");
        bool alternates = ids.Select((id, index) => id == (index % 2 == 0 ? "ground_slash_a" : "ground_slash_b")).All(ok => ok);
        t.True(alternates, $"151 <-> 153 alternation: {string.Join(",", ids)}");
        t.False(ids.Contains("ground_finisher"), "no finisher from whiffs");
        t.Equal(1, maxCount, "combo count stays 1");
        t.Equal(0, recorder.Hits.Count, "nothing hit");
        await h.Unload(lab);
    }

    private static async Task BufferTiming(IntegrationHarness h, TestContext t)
    {
        // Press at 0, then once more at tick 3 (long before the chain window at local 19).
        LabInstance lab = await LoadWithLayout(h, CombatLab.Fixture120LayoutIndex, tick => new ScriptedPad { Attack = tick is 0 or 3 });
        using var recorder = new CombatRecorder(lab);
        await h.RunTicks(lab.World, 120);
        var starts = recorder.Started.Where(s => s.Execution.Melee != null).ToList();
        t.Equal(2, starts.Count, "two presses, exactly two swings (no double consume, no skip)");
        if (starts.Count == 2)
        {
            t.Equal(19, starts[1].WorldTick - starts[0].WorldTick, "buffered press starts the next swing on the chain window's first tick (local 19)");
        }

        // A 5-tick buffer: a press at local 2 expires long before the window.
        lab.World.SetRules(lab.World.Resolver.Rules.CopyWith(bufferTicks: 5));
        lab.World.RequestReset();
        await h.RunFrames(2);
        h.SetScript(lab, tick => new ScriptedPad { Attack = tick is 0 or 2 });
        using var second = new CombatRecorder(lab);
        await h.RunTicks(lab.World, 80);
        t.Equal(1, second.AttackIds.Count(), "expired press starts nothing");
        t.Equal("expired", lab.Player.AttackBuffer.LastOutcome?.Result, "the buffer reports the expiry");
        await h.Unload(lab);
    }

    private static async Task MultipleHurtVolumes(IntegrationHarness h, TestContext t)
    {
        LabInstance lab = await LoadWithLayout(h, CombatLab.Fixture120LayoutIndex, tick => new ScriptedPad { Attack = tick == 0 });
        using var recorder = new CombatRecorder(lab);
        CombatActor dummy = lab.Dummy(0);
        var overlapped = new HashSet<string>();
        var shapes = new List<HurtShape>();
        void Watch(int tick)
        {
            if (lab.Player.Abilities!.ActiveExecution?.Melee is not { } melee || melee.LastSampleWorldTick != tick)
            {
                return;
            }

            shapes.Clear();
            dummy.Hurtbox!.CollectShapes(shapes);
            foreach (Vector3 sample in melee.LastSamples[0])
            {
                foreach (HurtShape shape in shapes)
                {
                    if (HitShapeMath.Overlaps(sample, melee.Attack.Hits[0].Radius, shape))
                    {
                        overlapped.Add(shape.Name);
                    }
                }
            }
        }

        lab.World.TickCompleted += Watch;
        await h.RunTicks(lab.World, 40);
        lab.World.TickCompleted -= Watch;
        t.Equal(2, dummy.Hurtbox!.Volumes.Count, "dummy has two hurt volumes (body, head)");
        t.True(overlapped.Count == 2, $"the swing overlapped both volumes during its window ({string.Join(",", overlapped)})");
        t.Equal(1, recorder.Hits.Count(hit => hit.Outcome == HitOutcome.Effective), "registered once");
        t.Equal(90, dummy.Abilities!.Attributes.Hp, "damage applied once");
        await h.Unload(lab);
    }

    private static async Task RootMotionIntoWall(IntegrationHarness h, TestContext t)
    {
        LabInstance lab = h.LoadLab();
        // Inner wall spans z 7.75..8.25; the player stands just in front, a dummy right behind it.
        lab.Player.SpawnTransform = new Transform3D(new Basis(Vector3.Up, Mathf.Pi), new Vector3(0, 0, 7.0f));
        lab.Dummy(0).SpawnTransform = new Transform3D(Basis.Identity, new Vector3(0, 0, 8.75f));
        lab.Dummy(1).SpawnTransform = new Transform3D(Basis.Identity, new Vector3(-8, 0, -8));
        lab.Dummy(2).SpawnTransform = new Transform3D(Basis.Identity, new Vector3(8, 0, -8));
        lab.World.RequestReset();
        await h.RunFrames(2);
        h.SetScript(lab, tick => new ScriptedPad { Attack = tick == 0, Stick = tick == 0 ? new Vector2(0, 1) : Vector2.Zero });
        using var recorder = new CombatRecorder(lab);
        float maxZ = 0;
        void Watch(int tick) => maxZ = Mathf.Max(maxZ, lab.Player.GlobalPosition.Z);
        lab.World.TickCompleted += Watch;
        await h.RunTicks(lab.World, 40);
        lab.World.TickCompleted -= Watch;

        t.Equal("ground_slash_a", recorder.AttackIds.FirstOrDefault() ?? "none", "the swing started (no target: fallback row)");
        t.True(maxZ <= 7.75f - 0.35f + 0.02f, $"stopped at the wall (max z {maxZ:0.000}, wall face 7.75, capsule r 0.35)");
        t.True(maxZ > 7.3f, $"it did move forward until the wall ({maxZ:0.000})");
        t.Equal(0, recorder.Hits.Count(hit => hit.Outcome == HitOutcome.Effective), "no hit through the wall");
        t.True(recorder.Hits.Any(hit => hit.Outcome == HitOutcome.BlockedByWorld), "the overlapping contact was refused as blocked by the wall");
        t.Equal(100, lab.Dummy(0).Abilities!.Attributes.Hp, "dummy behind the wall untouched");
        await h.Unload(lab);
    }

    private static async Task TargetDefeatedMidSwing(IntegrationHarness h, TestContext t)
    {
        LabInstance lab = await LoadWithLayout(h, CombatLab.Fixture120LayoutIndex, tick => new ScriptedPad { Attack = tick is 0 or 50 });
        using var recorder = new CombatRecorder(lab);
        CombatActor dummy = lab.Dummy(0);
        void Watch(int tick)
        {
            if (lab.Player.Abilities!.ActiveExecution is { Melee: not null, LocalTick: 4 } && !dummy.IsDefeated)
            {
                dummy.Defeat(tick, "test: defeated mid-swing");
            }
        }

        lab.World.TickCompleted += Watch;
        await h.RunTicks(lab.World, 90);
        lab.World.TickCompleted -= Watch;
        var attacks = recorder.Started.Where(s => s.Execution.Melee != null).Select(s => s.Execution).ToList();
        t.Require(attacks.Count == 2, $"two swings ({attacks.Count})");
        t.Equal(dummy.Id, attacks[0].Melee!.Target, "the first swing had chosen the dummy");
        t.Equal(AbilityEndReason.TimelineFinished, attacks[0].EndReason, "first swing played to its end");
        t.Equal(0, recorder.Hits.Count, "no hit on a defeated target");
        t.False(attacks[1].Melee!.Target == dummy.Id, "the next swing does not aim at the defeated dummy");
        t.False(lab.Player.Targeting!.SoftTarget == dummy.Id, "soft target dropped it");
        await h.Unload(lab);
    }

    private static async Task HitstopWithBufferedPress(IntegrationHarness h, TestContext t)
    {
        LabInstance lab = await LoadWithLayout(h, CombatLab.Fixture120LayoutIndex, tick => new ScriptedPad { Attack = tick is 0 or 10 });
        lab.World.SetRules(lab.World.Resolver.Rules.CopyWith(hitstop: true));
        using var recorder = new CombatRecorder(lab);
        int pressedWhileFrozen = -1;
        var localTicks = new List<(int World, int Local, bool Frozen)>();
        void Watch(int tick)
        {
            if (lab.Player.IsFrozenThisTick && lab.Player.CurrentInput.Attack.Pressed)
            {
                pressedWhileFrozen = tick;
            }

            if (recorder.Started.Count > 0 && recorder.Started[0].Execution.IsActive)
            {
                localTicks.Add((tick, recorder.Started[0].Execution.LocalTick, lab.Player.IsFrozenThisTick));
            }
        }

        lab.World.TickCompleted += Watch;
        await h.RunTicks(lab.World, 80);
        lab.World.TickCompleted -= Watch;

        var starts = recorder.Started.Where(s => s.Execution.Melee != null).ToList();
        t.Require(starts.Count == 2, $"two swings ({starts.Count})");
        int firstHitTick = recorder.Hits.First(hit => hit.Outcome == HitOutcome.Effective).WorldTick;
        int effectiveHits = recorder.Hits.Count(hit => hit.Outcome == HitOutcome.Effective);
        t.Equal(3 * effectiveHits, lab.Player.FrozenTicksTotal, $"attacker frozen 3 ticks per normal hit ({effectiveHits} hits)");
        t.Equal(3 * effectiveHits, lab.Dummy(0).FrozenTicksTotal, "defender frozen the same ticks");
        t.Equal(1, recorder.Hits.Count(hit => hit.Attack.Execution == starts[0].Execution.Id && hit.Outcome == HitOutcome.Effective), "one hit event for the first swing, not repeated during the freeze");
        t.True(localTicks.Where(sample => sample.Frozen).Select(sample => sample.Local).Distinct().Count() == 1, "the swing's local clock does not move while frozen");
        t.Equal(19 + 3, starts[1].WorldTick - starts[0].WorldTick, "chain window opens 3 ticks later in world time");
        t.Note($"first hit t{firstHitTick}; frozen t{firstHitTick + 1}..t{firstHitTick + 3}; second press {(pressedWhileFrozen >= 0 ? $"captured while frozen at t{pressedWhileFrozen}" : "not during the freeze")}");
        t.True(pressedWhileFrozen >= 0, "the second press happened during the freeze (fixture timing)");
        await h.Unload(lab);
    }

    private static async Task ResetAfterCombat(IntegrationHarness h, TestContext t)
    {
        LabInstance lab = await LoadWithLayout(h, CombatLab.Fixture120LayoutIndex, tick => Mash(tick, 60));
        CombatActor dummy = lab.Dummy(0);
        await h.RunTicks(lab.World, 45);
        t.True(dummy.Abilities!.Attributes.Hp < 100, "dummy took damage before the reset");
        // The player has lunged into the dummy's spawn spot: reset must still put both back exactly.
        lab.World.RequestReset();
        h.SetScript(lab, _ => default);
        await h.RunFrames(3);
        t.Equal(100, dummy.Abilities.Attributes.Hp, "HP restored");
        t.Equal(0, dummy.Ledger.MarkCount, "ledger cleared");
        t.Equal(0, lab.Player.Combo!.State.Count, "combo state cleared");
        t.False(lab.Player.AttackBuffer.HasCommand, "buffer cleared");
        t.Equal(0, lab.World.Resolver.RecentResults.Count, "recent hit results cleared");
        t.True(dummy.Abilities.ActiveExecution == null, "dummy reaction ended");
        t.Near(-1.2, dummy.GlobalPosition.Z, 0.001, "dummy back at its spawn (not pushed out of the player's old position)");
        t.Near(0.0, lab.Player.GlobalPosition.Z, 0.001, "player back at its spawn");
        await h.Unload(lab);
    }

    private static async Task ScaledHitstop(IntegrationHarness h, TestContext t)
    {
        foreach (float scale in new[] { 0.0f, 2.0f })
        {
            LabInstance lab = await LoadWithLayout(h, CombatLab.Fixture120LayoutIndex, tick => Mash(tick, 70));
            lab.Lab.Feedback!.Settings.Enabled = false;
            lab.Lab.Feedback.ApplySettings();
            lab.World.SetRules(lab.World.Resolver.Rules.CopyWith(hitstop: true, hitstopScale: scale));
            using var recorder = new CombatRecorder(lab);
            await h.RunTicks(lab.World, 110);
            var hits = recorder.Hits.Where(hit => hit.Outcome == HitOutcome.Effective).ToArray();
            t.Equal(3, hits.Length, $"three connected attacks at {scale}x");
            t.Equal(1, hits.Count(hit => hit.IsFinisher), "one finisher");
            t.Equal((int)(11 * scale), lab.Player.FrozenTicksTotal, "attacker freezes for (3 + 3 + 5) × scale");
            t.Equal(lab.Player.FrozenTicksTotal, lab.Dummy(0).FrozenTicksTotal, "same for defender");
            t.Equal(0, lab.Dummy(1).FrozenTicksTotal, "uninvolved actor never freezes");
            await h.Unload(lab);
        }
    }

    private static async Task FeedbackDoesNotChangeCombat(IntegrationHarness h, TestContext t)
    {
        string withFeedback = await CombatScenario.RunAndDigest(h, t, feedbackEnabled: true);
        string withoutFeedback = await CombatScenario.RunAndDigest(h, t, feedbackEnabled: false);
        t.Equal(withoutFeedback, withFeedback, "same hit ticks, actions, HP, positions, targeting and logical camera yaw");
    }

    private static async Task ConfirmedHitFeedback(IntegrationHarness h, TestContext t)
    {
        LabInstance lab = await LoadWithLayout(h, CombatLab.Fixture120LayoutIndex, tick => new ScriptedPad { Attack = tick == 0 });
        CombatActor dummy = lab.Dummy(0);
        Node3D model = dummy.Presenter!.ImpactModel!;
        MeshInstance3D body = model.GetNode<MeshInstance3D>("Body");
        MeshInstance3D sparks = lab.Lab.Feedback!.GetNode<MeshInstance3D>("HitSparks");
        Camera3D camera = lab.Context.CameraRig!.Camera!;
        HurtShape shapeAtHit = default;
        void SampleHurtShape(HitResult result)
        {
            shapeAtHit = dummy.Hurtbox!.Volumes.Single(volume => volume.Name.ToString() == result.HurtVolume).ToShape();
        }

        lab.World.Resolver.HitResolved += SampleHurtShape;
        await h.RunTicks(lab.World, 10);
        lab.World.Resolver.HitResolved -= SampleHurtShape;
        HitResult hit = lab.World.Resolver.RecentResults.Single(result => result.Outcome == HitOutcome.Effective);
        Vector3 offset = hit.ContactPosition - shapeAtHit.Center;
        float radial = new Vector2(offset.X, offset.Z).Length();
        float height = Mathf.Abs(offset.Y);
        bool onSurface = shapeAtHit.Kind == HurtShapeKind.Sphere
            ? Mathf.Abs(offset.Length() - shapeAtHit.Radius) < 0.001f
            : (radial <= shapeAtHit.Radius + 0.001f && Mathf.Abs(height - shapeAtHit.HalfHeight) < 0.001f)
                || (height <= shapeAtHit.HalfHeight + 0.001f && Mathf.Abs(radial - shapeAtHit.Radius) < 0.001f);
        t.True(onSurface, "spark origin is on the winning hurt surface at the time of contact");
        t.Near(1.0, hit.ContactNormal.Length(), 0.001, "contact normal is normalized");
        t.True(hit.ImpactDirection.Dot(Vector3.Forward) > 0.99f, "impact direction matches the forward strike");
        t.True(body.MaterialOverlay is StandardMaterial3D { AlbedoColor: var color } && color == Colors.White, "white flash");
        t.True((model.GlobalPosition - dummy.GlobalPosition).Dot(hit.ImpactDirection) > 0.01f, "model recoils independently of its body");
        t.True(sparks.Visible, "spark burst is drawing");
        t.True(Mathf.Abs(camera.HOffset) + Mathf.Abs(camera.VOffset) > 0.001f, "rendered view receives an impulse");
        lab.Lab.Feedback.Settings.Enabled = false;
        lab.Lab.Feedback.ApplySettings();
        t.True(body.MaterialOverlay == null && model.Position == Vector3.Zero, "master toggle restores the mesh");
        t.False(sparks.Visible, "master toggle clears the burst");
        t.True(camera.HOffset == 0.0f && camera.VOffset == 0.0f, "master toggle clears the render offset");
        await h.Unload(lab);
    }

    private static async Task WhiffFeedback(IntegrationHarness h, TestContext t)
    {
        LabInstance lab = await LoadWithLayout(h, 3, tick => new ScriptedPad { Attack = tick == 0 });
        await h.RunTicks(lab.World, 10);
        var trail = lab.Player.Presenter!.GetNodeOrNull<SwordTrail>("SwordTrail");
        t.True(trail?.Visible == true, "blade trail draws on a whiff");
        t.Equal(0, lab.World.Resolver.RecentResults.Count, "whiff has no contact");
        t.False(lab.Lab.Feedback!.GetNode<MeshInstance3D>("HitSparks").Visible, "no impact sparks");
        t.True(lab.Dummy(0).Presenter!.ImpactModel!.GetNode<MeshInstance3D>("Body").MaterialOverlay == null, "no flash");
        Camera3D camera = lab.Context.CameraRig!.Camera!;
        t.True(camera.HOffset == 0.0f && camera.VOffset == 0.0f, "no impact impulse");
        await h.Unload(lab);
    }

    private static async Task FeedbackPanelInput(IntegrationHarness h, TestContext t)
    {
        LabInstance lab = h.LoadLab();
        var input = lab.Context.DeviceInput!;
        lab.Lab._UnhandledInput(new InputEventKey { Pressed = true, PhysicalKeycode = Key.Key7 });
        var panel = lab.Lab.DebugUi!.GetChildren().OfType<CombatFeedbackPanel>().Single();
        t.True(panel.Visible, "7 opens the settings");
        Vector2 cursor = panel.GetGlobalRect().GetCenter();
        input._Input(new InputEventMouseButton { Pressed = true, ButtonIndex = MouseButton.Left, Position = cursor });
        input._Input(new InputEventMouseButton { ButtonIndex = MouseButton.Left, Position = cursor });
        t.False(input.CaptureFrame(0).Attack.Pressed, "panel click does not reach combat");
        lab.Lab._UnhandledInput(new InputEventKey { Pressed = true, PhysicalKeycode = Key.Key7 });
        input._Input(new InputEventMouseButton { Pressed = true, ButtonIndex = MouseButton.Left, Position = cursor });
        t.True(input.CaptureFrame(1).Attack.Pressed, "the same click can attack while the panel is closed");
        await h.Unload(lab);
    }

    private static async Task RepeatableCombatScenario(IntegrationHarness h, TestContext t)
    {
        string first = await CombatScenario.RunAndDigest(h, t);
        string second = await CombatScenario.RunAndDigest(h, t);
        t.Equal(first, second, "same combat digest on a second run in the same build");
        t.Note($"combat digest {first}");
    }

    private static async Task FeedbackTuningControls(IntegrationHarness h, TestContext t)
    {
        LabInstance lab = h.LoadLab();
        var panel = lab.Lab.DebugUi!.GetChildren().OfType<CombatFeedbackPanel>().Single();
        CombatFeedbackSettings settings = lab.Lab.Feedback!.Settings;
        var master = (HSlider)panel.FindChild("MasterIntensity", owned: false)!;
        var number = master.GetParent().GetChildren().OfType<SpinBox>().Single();
        number.Value = 10.0;
        t.Near(10.0, settings.MasterIntensity, 0.001, "direct entry reaches 10× in the running settings");
        master.GetParent().GetChildren().OfType<Button>().Single().EmitSignal(BaseButton.SignalName.Pressed);
        t.Near(lab.Lab.Feedback.Defaults!.MasterIntensity, settings.MasterIntensity, 0.001, "individual reset uses project default");
        ((HSlider)panel.FindChild("NormalHitstopTicks", owned: false)!).Value = 2.0;
        ((HSlider)panel.FindChild("FinisherHitstopTicks", owned: false)!).Value = 11.0;
        lab.Lab.ToggleRules(hitstop: true);
        Button ButtonWithText(string text) => panel.FindChildren("*", nameof(Button), true, false)
            .OfType<Button>().Single(button => button.Text == text);

        ButtonWithText("Subtle").EmitSignal(BaseButton.SignalName.Pressed);
        int subtleCount = settings.SparkCount;
        ButtonWithText("Strong").EmitSignal(BaseButton.SignalName.Pressed);
        int strongCount = settings.SparkCount;
        ButtonWithText("Exaggerated").EmitSignal(BaseButton.SignalName.Pressed);
        t.True(subtleCount < strongCount && strongCount < settings.SparkCount, "three presets progressively increase spark count");
        t.True(lab.World.Resolver.Rules.HitstopEnabled, "visual presets preserve hitstop switch");
        t.Equal(new CombatRules.HitstopDurations(2, 11), lab.World.Resolver.Rules.HitstopOverrides, "visual presets preserve hitstop durations");
        ButtonWithText("Restore Defaults").EmitSignal(BaseButton.SignalName.Pressed);
        t.Near(lab.Lab.Feedback.Defaults!.MasterIntensity, settings.MasterIntensity, 0.001, "defaults restore authored presentation");
        t.False(lab.World.Resolver.Rules.HitstopEnabled, "defaults restore hitstop switch");
        t.Equal(default(CombatRules.HitstopDurations), lab.World.Resolver.Rules.HitstopOverrides, "defaults remove lab overrides");
        await h.Unload(lab);
    }

    private static Task FeedbackProfileRoundTrip(IntegrationHarness h, TestContext t)
    {
        string path = System.IO.Path.Combine(System.IO.Path.GetTempPath(), $"stratos-feedback-{Guid.NewGuid():N}.json");
        var settings = new CombatFeedbackSettings { SparkCount = 35, TrailLifetime = .575f, WhooshVolume = 0.15f, ImpactVolume = .85f, HitSparks = false };
        var rules = new CombatRules().CopyWith(hitstop: true, hitstopOverrides: new CombatRules.HitstopDurations(0, 19));
        try
        {
            var playerTuning = new CombatFeedbackSettings { RecoilStrength = 2.15f, ImpactVolume = 0.28f, Enabled = false };
            CombatFeedbackProfile.Save(path, settings, rules, playerTuning);
            var (loaded, restored, playerHits) = CombatFeedbackProfile.Load(path, new CombatFeedbackSettings(),
                new CombatRules().CopyWith(cannotDie: true, bufferTicks: 27));
            foreach (CombatFeedbackSettings.Slider slider in CombatFeedbackSettings.Sliders)
            {
                t.Near(slider.Read(settings), slider.Read(loaded), 0.001, $"round-tripped {slider.Key}");
            }

            t.False(loaded.HitSparks, "toggle survives export and import");
            t.True(restored.HitstopEnabled && restored.TargetsCannotDie, "import applies hitstop and preserves other rules");
            t.Equal(27, restored.AttackBufferTicks, "attack buffer is unchanged");
            t.Equal(rules.HitstopOverrides, restored.HitstopOverrides, "custom durations including 0 are preserved");
            t.Near(2.15, playerHits.RecoilStrength, 0.001, "player recoil is saved separately");
            t.Near(0.28, playerHits.ImpactVolume, 0.001, "player sound is saved separately");
            t.False(playerHits.Enabled, "player-hit toggle is preserved");

            System.IO.File.WriteAllText(path, """{"Version":1,"Sliders":{"SparkCount":1000},"NormalHitstopTicks":-20}""");
            (loaded, restored, playerHits) = CombatFeedbackProfile.Load(path, new CombatFeedbackSettings(), rules,
                new CombatFeedbackSettings { RecoilTicks = 19 });
            t.Equal(CombatFeedbackSettings.MaxNormalSparks, loaded.SparkCount, "import clamps spark count");
            t.Equal(0, restored.HitstopOverrides.NormalTicks ?? -1, "import clamps negative hitstop");
            t.Near(0.115, loaded.TrailLifetime, 0.001, "missing fields use project defaults");
            t.Equal(19, playerHits.RecoilTicks, "older profiles keep authored player defaults");
        }
        finally
        {
            System.IO.File.Delete(path);
        }

        return Task.CompletedTask;
    }

    private static async Task PlayerHitFeedback(IntegrationHarness h, TestContext t)
    {
        LabInstance lab = await LoadWithLayout(h, CombatLab.FirstEnemyBehaviorLayout + 2, _ => default);
        var feedback = lab.Lab.Feedback!;
        feedback.Settings.MasterIntensity = 0.0f;
        feedback.PlayerHits.FlashTicks = 20;
        feedback.PlayerHits.RecoilTicks = 20;
        feedback.ApplySettings();
        await h.RunTicks(lab.World, 145);

        t.Equal(95, lab.Player.Abilities!.Attributes.Hp, "enemy swing dealt its authored damage");
        t.Equal(AbilityCategory.HitReaction, lab.Player.Abilities.ActiveExecution?.Ability.Category,
            "player is flinching through the ASC");
        Node3D model = lab.Player.Presenter!.ImpactModel!;
        var body = model.GetNode<MeshInstance3D>("PlaceholderCapsule");
        t.True(body.MaterialOverlay != null, "player flash still draws with enemy gain at zero");
        t.True(model.Position.Length() > 0.001f, "player mesh recoils separately from the body");
        t.True(feedback.GetNode<MeshInstance3D>("HitSparks").Visible, "incoming hit draws sparks");
        Camera3D camera = lab.Context.CameraRig!.Camera!;
        t.True(Mathf.Abs(camera.HOffset) + Mathf.Abs(camera.VOffset) > 0.001f, "incoming hit shakes the render camera");

        feedback.PlayerHits.Enabled = false;
        feedback.ApplySettings();
        t.True(body.MaterialOverlay == null && model.Position == Vector3.Zero, "player toggle clears the active mesh cues");
        t.False(feedback.GetNode<MeshInstance3D>("HitSparks").Visible, "player toggle clears incoming sparks");
        t.Near(0.0, Mathf.Abs(camera.HOffset) + Mathf.Abs(camera.VOffset), 0.001, "player toggle clears the active camera impulse");
        t.Equal(AbilityCategory.HitReaction, lab.Player.Abilities.ActiveExecution?.Ability.Category,
            "cosmetic toggle leaves the real flinch running");

        lab.Lab._UnhandledInput(new InputEventKey { Pressed = true, PhysicalKeycode = Key.Key7 });
        var panel = lab.Lab.DebugUi!.GetChildren().OfType<CombatFeedbackPanel>().Single();
        var selector = (OptionButton)panel.FindChild("ImpactProfileSelector", owned: false)!;
        selector.Select(1);
        selector.EmitSignal(OptionButton.SignalName.ItemSelected, 1L);
        var gain = (HSlider)panel.FindChild("PlayerHitMasterIntensity", owned: false)!;
        t.True(gain.IsVisibleInTree(), "incoming controls are visible in the player profile");
        gain.Value = 3.5;
        t.Near(3.5, feedback.PlayerHits.MasterIntensity, 0.001, "incoming slider adjusts the player profile");
        t.Near(0.0, feedback.Settings.MasterIntensity, 0.001, "outgoing gain is unchanged");
        await h.Unload(lab);
    }

    private static async Task HitstopOverrides(IntegrationHarness h, TestContext t)
    {
        LabInstance lab = await LoadWithLayout(h, CombatLab.Fixture120LayoutIndex, tick => Mash(tick, 85));
        lab.World.SetRules(lab.World.Resolver.Rules.CopyWith(hitstop: true,
            hitstopOverrides: new CombatRules.HitstopDurations(0, 11)));
        using var recorder = new CombatRecorder(lab);
        await h.RunTicks(lab.World, 120);
        HitResult[] hits = recorder.Hits.Where(hit => hit.Outcome == HitOutcome.Effective).ToArray();
        t.Equal(3, hits.Length, "three connected hits");
        t.Equal(1, hits.Count(hit => hit.IsFinisher), "one finisher");
        t.Equal(11, lab.Player.FrozenTicksTotal, "zero normal hitstop and eleven finisher ticks");
        t.Equal(11, lab.Dummy(0).FrozenTicksTotal, "defender receives identical hitstop");
        await h.Unload(lab);
    }
}
