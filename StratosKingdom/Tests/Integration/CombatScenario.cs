using System.Security.Cryptography;
using System.Text;
using System.Threading.Tasks;
using Godot;
using StratosKingdom.Characters;
using StratosKingdom.Combat;
using StratosKingdom.Debug;
using StratosKingdom.InputSystem;
using StratosKingdom.Presentation;
using StratosKingdom.Tests.Framework;

namespace StratosKingdom.Tests.Integration;

/// <summary>
/// T24 / T26 combat fixture: the 120-unit layout, a mashed attack button through two combos,
/// then a run and a jump. Per tick it hashes the player's and the near dummy's state (position,
/// action, local tick, HP) plus every resolved hit, so event ticks and selections must match at
/// every render rate (Tools/run_render_rate_check.sh) and on repeated runs.
/// </summary>
public static class CombatScenario
{
    public const int Ticks = 260;

    public static ScriptedPad Script(int tick) => new()
    {
        Attack = (tick < 70 || tick is >= 100 and < 170) && tick % 6 < 2,
        Stick = tick is >= 200 and < 230 ? new Vector2(0.6f, -0.8f) : Vector2.Zero,
        Jump = tick is >= 235 and < 250,
    };

    public static async Task<string> RunAndDigest(IntegrationHarness harness, TestContext context, bool? feedbackEnabled = null)
    {
        LabInstance lab = await CombatIntegrationTests.LoadWithLayout(harness, CombatLab.Fixture120LayoutIndex, Script);
        if (feedbackEnabled is { } enabled)
        {
            lab.Lab.Feedback!.Settings.CopyFrom(CombatFeedbackSettings.ForPreset(CombatFeedbackSettings.Preset.Exaggerated));
            lab.Lab.Feedback!.Settings.Enabled = enabled;
            lab.Lab.Feedback.ApplySettings();
            harness.SetScript(lab, tick => Script(tick) with
            {
                LockOn = tick is 1 or 191,
                Stick = tick == 9 ? new Vector2(0.45f, -0.8f) : Script(tick).Stick,
            }, worldSpaceStick: false);
        }

        var builder = new StringBuilder();
        CombatActor dummy = lab.Dummy(0);
        void Sample(int tick)
        {
            Vector3 p = lab.Player.GlobalPosition;
            Vector3 d = dummy.GlobalPosition;
            var player = lab.Player.Abilities!.ActiveExecution;
            var target = dummy.Abilities!.ActiveExecution;
            builder.Append($"{tick}:{p.X:0.0000},{p.Y:0.0000},{p.Z:0.0000}:{lab.Player.FacingYaw:0.0000}:{player?.Ability.Id}@{player?.LocalTick}");
            builder.Append($"|{d.X:0.0000},{d.Y:0.0000},{d.Z:0.0000}:{target?.Ability.Id}@{target?.LocalTick}:{dummy.Abilities.Attributes.Hp}\n");
            if (feedbackEnabled.HasValue)
            {
                builder.Append($"view {lab.Context.CameraRig!.LogicalViewForward} target {lab.Player.Targeting!.PrimaryTarget} frozen {lab.Player.FrozenTicksTotal}\n");
            }
        }

        void Hit(HitResult result) => builder.Append($"hit {result}\n");
        lab.World.TickCompleted += Sample;
        lab.World.Resolver.HitResolved += Hit;
        await harness.RunTicks(lab.World, Ticks);
        lab.World.TickCompleted -= Sample;
        lab.World.Resolver.HitResolved -= Hit;
        context.Note($"combat scenario end: dummy hp {dummy.Abilities!.Attributes.Hp}, effective hits {lab.World.Resolver.TotalEffectiveHits}");
        await harness.Unload(lab);

        byte[] hash = SHA256.HashData(Encoding.UTF8.GetBytes(builder.ToString()));
        return System.Convert.ToHexString(hash)[..16];
    }
}
