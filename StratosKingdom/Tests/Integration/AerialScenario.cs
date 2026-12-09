using System.Security.Cryptography;
using System.Text;
using System.Threading.Tasks;
using Godot;
using StratosKingdom.Characters;
using StratosKingdom.Combat;
using StratosKingdom.Debug;
using StratosKingdom.InputSystem;
using StratosKingdom.Tests.Framework;

namespace StratosKingdom.Tests.Integration;

/// <summary>
/// T24 aerial fixture (Milestone 4): on the launch layout with Upper Slash equipped, a ground
/// swing, Upper Slash, the jump attack after the launched dummy, the air combo and its finisher,
/// the landing, then a whiffed jump combo. Per tick it hashes the player's and the dummy's state
/// (position, action, local tick, gravity policy, combo count) and every resolved hit, so the
/// render-rate check covers the air path too.
/// </summary>
public static class AerialScenario
{
    public const int Ticks = 300;

    public static ScriptedPad Script(int tick) => new()
    {
        Attack = tick < 4 || (tick is >= 40 and < 140 && tick % 6 < 2) || (tick is >= 232 and < 290 && tick % 6 < 2),
        Action = tick is >= 20 and < 24,
        Jump = tick is >= 220 and < 236,
    };

    public static async Task<string> RunAndDigest(IntegrationHarness harness, TestContext context)
    {
        LabInstance lab = harness.LoadLab();
        var loadout = new AbilityLoadout();
        loadout.SetEquipped(AbilityLoadout.UpperSlash, true);
        lab.Player.Combo!.SetLoadout(loadout);
        lab.Lab.ApplyLayout(CombatLab.LaunchLayoutIndex);
        await harness.RunFrames(2);
        harness.SetScript(lab, Script);

        var builder = new StringBuilder();
        CombatActor dummy = lab.Dummy(0);
        void Sample(int tick)
        {
            Vector3 p = lab.Player.GlobalPosition;
            Vector3 d = dummy.GlobalPosition;
            var player = lab.Player.Abilities!.ActiveExecution;
            var target = dummy.Abilities!.ActiveExecution;
            builder.Append($"{tick}:{p.X:0.0000},{p.Y:0.0000},{p.Z:0.0000}:{player?.Ability.Id}@{player?.LocalTick}:{lab.Player.Movement!.Gravity}:{lab.Player.Combo!.State.Count}");
            builder.Append($"|{d.X:0.0000},{d.Y:0.0000},{d.Z:0.0000}:{target?.Ability.Id}@{target?.LocalTick}:{dummy.Abilities.Attributes.Hp}\n");
        }

        void Hit(HitResult result) => builder.Append($"hit {result}\n");
        lab.World.TickCompleted += Sample;
        lab.World.Resolver.HitResolved += Hit;
        await harness.RunTicks(lab.World, Ticks);
        lab.World.TickCompleted -= Sample;
        lab.World.Resolver.HitResolved -= Hit;
        context.Note($"aerial scenario end: dummy hp {dummy.Abilities!.Attributes.Hp}, effective hits {lab.World.Resolver.TotalEffectiveHits}");
        await harness.Unload(lab);

        byte[] hash = SHA256.HashData(Encoding.UTF8.GetBytes(builder.ToString()));
        return System.Convert.ToHexString(hash)[..16];
    }
}
