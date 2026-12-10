using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Godot;
using StratosKingdom.Abilities;
using StratosKingdom.Combat;
using StratosKingdom.Characters;
using StratosKingdom.Enemies;
using StratosKingdom.InputSystem;
using StratosKingdom.Tests.Framework;

namespace StratosKingdom.Tests.Integration;

public static class DefenseTests
{
    public static IEnumerable<IntegrationTestCase> All()
    {
        yield return new("T17-M5", "Guard boundaries, direction, piercing, recoil and single buffered counter", GuardContacts);
        yield return new("T18-M5", "Ground loadout priority and held roll into Quick Run", GroundRoutes);
        yield return new("T19-M5", "Air dodge budget, launch recovery and interruption cleanup", AirRoutes);
        yield return new("T19-CLEAN", "Defeat and reset clear execution-owned immunity and both buffers", Cleanup);
        yield return new("M5-LAB", "Live tuning, snapshot isolation, equipment and save/load", PanelRoundTrip);
        yield return new("T19-EVADE", "Dodge immunity boundaries and wall collision", DodgeContacts);
    }

    private static async Task GuardContacts(IntegrationHarness h, TestContext t)
    {
        foreach (var (layout, guardTick, pierces, blocks) in new[] {
            (18, 1, false, false), (18, 2, false, true), (18, 13, false, true), (18, 14, false, false),
            (19, 4, false, false), (20, 4, false, false), (18, 4, true, false) })
        {
            var lab = await CombatIntegrationTests.LoadWithLayout(h, layout, _ => default);
            var enemy = lab.Dummy(0);
            var swing = enemy.Abilities!.GetGrantedDefinition(EnemyBrain.Swing)!;
            swing.Melee!.Hits[0].PiercesGuard = pierces; // this swing belongs to this fixture's brain
            var asc = lab.Player.Abilities!;
            bool pressedCounter = false;
            h.SetScript(lab, _ =>
            {
                bool attack = !pressedCounter && asc.ActiveExecution?.Ability.Id == "guard_recoil";
                pressedCounter |= attack;
                return new ScriptedPad { Action = enemy.Abilities.ActiveExecution?.LocalTick == 48 - guardTick, Attack = attack };
            });
            using var recorder = new CombatRecorder(lab);
            await h.RunTicks(lab.World, 150);
            var incoming = lab.World.Resolver.RecentResults.First(r => r.Defender == lab.Player.Id);
            t.Equal(blocks ? HitOutcome.Guarded : HitOutcome.Effective, incoming.Outcome, $"layout {layout}, guard tick {guardTick}, piercing {pierces}");
            t.Equal(blocks ? 0 : 5, incoming.Damage, "damage outcome");
            t.Equal(blocks ? 1 : 0, recorder.AttackIds.Count(id => id == "counterguard"), "buffered counter starts once only after a block");
            t.False(asc.CanActivate("counterguard", AbilityRequestKind.Voluntary).Allowed, "counter unavailable after recoil");
            await h.Unload(lab);
        }
    }

    private static async Task GroundRoutes(IntegrationHarness h, TestContext t)
    {
        var lab = h.LoadLab();
        var player = lab.Player;
        var loadout = player.Combo!.Loadout;
        for (int mask = 0; mask < 8; mask++)
        {
            bool guard = (mask & 1) != 0, roll = (mask & 2) != 0, dash = (mask & 4) != 0;
            loadout.SetEquipped("guard", guard);
            loadout.SetEquipped("dodge_roll", roll);
            loadout.SetEquipped("quick_run", dash);
            foreach (bool moving in new[] { false, true })
            {
                player.SetCommand(new InputFrame { MoveWorld = moving ? Vector2.Right : Vector2.Zero });
                string? expected = !moving && guard ? "guard" : roll ? "dodge_roll" : dash ? "quick_run" : guard ? "guard" : null;
                t.Equal(expected ?? "-", PlayerActionRouter.SelectDefense(player) ?? "-", $"loadout {mask}, moving {moving}");
            }
        }
        using var recorder = new CombatRecorder(lab);
        h.SetScript(lab, k => new ScriptedPad { Stick = Vector2.Right, Action = k < 15, Attack = k == 12 });
        await h.RunTicks(lab.World, 30);
        var ids = recorder.Started.Select(s => s.Execution.Ability.Id.ToString()).ToArray();
        t.True(ids.SequenceEqual(new[] { "dodge_roll", "quick_run" }), string.Join(",", ids));
        t.True(player.Abilities!.ActiveExecution == null, "release and recovery return control");
        await h.Unload(lab);
    }

    private static async Task AirRoutes(IntegrationHarness h, TestContext t)
    {
        var lab = h.LoadLab(k => new ScriptedPad { Jump = k < 8 || k is >= 110 and < 118, Action = k is 10 or 34 or 120 });
        using var recorder = new CombatRecorder(lab);
        await h.RunTicks(lab.World, 155);
        t.Equal(2, recorder.Started.Count(s => s.Execution.Ability.Id == "aerial_dodge"), "two jumps, one dodge per jump");
        await h.Unload(lab);

        lab = await CombatIntegrationTests.LoadWithLayout(h, 22, _ => default);
        var asc = lab.Player.Abilities!;
        h.SetScript(lab, _ => new ScriptedPad { Jump = asc.ActiveExecution is { Ability.Behavior: AbilityBehaviorKind.HitLaunch, LocalTick: 5 } });
        using var launched = new CombatRecorder(lab);
        await h.RunTicks(lab.World, 160);
        var recovery = launched.Started.First(s => s.Execution.Ability.Id == "aerial_recovery");
        var reaction = launched.Started.First(s => s.Execution.Ability.Id == "hit_launch");
        t.Equal(1, reaction.Execution.CleanupCount, "launch cleaned once");
        t.False(asc.CanActivate("aerial_recovery", AbilityRequestKind.Voluntary).Allowed, "outside launched state");
        t.Equal(1, recovery.Execution.CleanupCount, "recovery completed once");
        await h.Unload(lab);
    }

    private static async Task Cleanup(IntegrationHarness h, TestContext t)
    {
        var lab = h.LoadLab(k => new ScriptedPad { Action = k == 0, Stick = Vector2.Right });
        await h.RunTicks(lab.World, 3);
        var player = lab.Player;
        var roll = player.Abilities!.ActiveExecution!;
        t.Equal("dodge_roll", roll.Ability.Id.ToString(), "roll running");
        t.True(roll.Ability.IsWindowOpen(ActionWindowKind.Invulnerable, roll.LocalTick), "immunity active");
        player.Defeat(lab.World.WorldTick, "T19");
        t.Equal(AbilityEndReason.Death, roll.EndReason, "ASC ended dodge on defeat");
        player.ResetToSpawn(lab.World.WorldTick);
        t.Equal(1, roll.CleanupCount, "reset did not clean twice");
        t.True(player.Abilities.ActiveExecution == null && !player.Abilities.AerialDodgeAvailable, "reset clears defense");
        t.True(!player.AttackBuffer.HasCommand && !player.ActionBuffer.HasCommand, "no pending commands");
        await h.Unload(lab);
    }

    private static async Task PanelRoundTrip(IntegrationHarness h, TestContext t)
    {
        string path = $"user://test-defense-{System.Guid.NewGuid():N}.cfg";
        var lab = h.LoadLab(k => new ScriptedPad { Action = k == 0 });
        await h.RunTicks(lab.World, 3);
        var asc = lab.Player.Abilities!;
        var current = asc.ActiveExecution!;
        Debug.DefensePanel Open(bool load)
        {
            var panel = new Debug.DefensePanel();
            lab.Lab.AddChild(panel);
            panel.Initialize(lab.Player, lab.Lab.ApplyLayout, load, path);
            panel.Show();
            return panel;
        }
        try
        {
            var first = Open(false);
            var ticks = (SpinBox)first.FindChildren("*", "SpinBox", true, false)[0];
            ticks.Value = 41;
            t.Equal(24, current.Ability.DurationTicks, "running guard kept snapshot");
            t.Equal(41, asc.GetGrantedDefinition("guard")!.DurationTicks, "future guard sees edit");
            var toggle = (CheckButton)first.FindChildren("*", "CheckButton", true, false)[0];
            toggle.ButtonPressed = false;
            var save = first.FindChildren("*", "Button", true, false).OfType<Button>().Single(b => b.Text == "Save defense settings");
            save.EmitSignal(Button.SignalName.Pressed);
            t.True(Godot.FileAccess.FileExists(path), "settings file written");
            asc.ReplaceGrantedDefinition(GD.Load<AbilityDefinition>("res://Data/Abilities/guard.tres"));
            lab.Player.Combo!.Loadout.SetEquipped("guard", true);
            first.Hide();
            Open(true);
            t.Equal(41, asc.GetGrantedDefinition("guard")!.DurationTicks, "reloaded duration");
            t.False(lab.Player.Combo.Loadout.IsEquipped("guard"), "reloaded equipment");
        }
        finally
        {
            if (Godot.FileAccess.FileExists(path)) DirAccess.RemoveAbsolute(ProjectSettings.GlobalizePath(path));
            await h.Unload(lab);
        }
    }

    private static async Task DodgeContacts(IntegrationHarness h, TestContext t)
    {
        foreach (int tick in new[] { 0, 9, 10 })
        {
            var lab = await CombatIntegrationTests.LoadWithLayout(h, 18, _ => default);
            lab.Player.Combo!.Loadout.SetEquipped("guard", false);
            var asc = lab.Player.Abilities!;
            var roll = (AbilityDefinition)asc.GetGrantedDefinition("dodge_roll")!.Duplicate();
            roll.DistanceMeters = 0; // keep the hurtbox inside the swing to isolate immunity
            asc.ReplaceGrantedDefinition(roll);
            h.SetScript(lab, _ => new ScriptedPad { Action = lab.Dummy(0).Abilities!.ActiveExecution?.LocalTick == 48 - tick });
            await h.RunTicks(lab.World, 135);
            var contact = lab.World.Resolver.RecentResults.First(r => r.Defender == lab.Player.Id);
            t.Equal(tick < 10 ? HitOutcome.Invulnerable : HitOutcome.Effective, contact.Outcome, $"roll tick {tick}");
            await h.Unload(lab);
        }

        var wall = h.LoadLab();
        wall.Player.Movement!.TeleportTo(new Transform3D(Basis.Identity, new Vector3(0,0,6)));
        h.SetScript(wall, k => new ScriptedPad { Stick = Vector2.Down, Action = k == 0 });
        await h.RunTicks(wall.World, 32);
        t.True(wall.Player.GlobalPosition.Z is > 7.3f and < 7.43f, $"wall stopped roll at {wall.Player.GlobalPosition.Z}");
        await h.Unload(wall);
    }
}
