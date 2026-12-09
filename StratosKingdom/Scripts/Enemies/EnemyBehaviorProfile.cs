using System;
using Godot;

namespace StratosKingdom.Enemies;

public enum EnemyBehavior { Pursuer, Circling, Attacker }

/// <summary>Reusable, PROVISIONAL defaults for a sparring enemy.</summary>
[GlobalClass]
public partial class EnemyBehaviorProfile : Resource
{
    [Export] public EnemyBehavior Behavior { get; set; }
    [Export] public float Speed { get; set; } = 1.6f;
    [Export] public float PreferredDistance { get; set; } = 1.4f;
    [Export] public float AttackRange { get; set; } = 1.55f;
    [Export] public int WindupTicks { get; set; } = 48;
    [Export] public int RecoveryTicks { get; set; } = 52;
    [Export] public int CooldownTicks { get; set; } = 62;
    [Export] public int Damage { get; set; } = 5;
    [Export] public bool Aggressive { get; set; } = true;

    public EnemyBehaviorTuning Defaults => new EnemyBehaviorTuning(Speed, PreferredDistance, AttackRange,
        WindupTicks, RecoveryTicks, CooldownTicks, Damage, Aggressive).Normalize();
}

public sealed record EnemyBehaviorTuning(float Speed, float PreferredDistance, float AttackRange,
    int WindupTicks, int RecoveryTicks, int CooldownTicks, int Damage, bool Aggressive)
{
    public const float MaxSpeed = 30.0f;
    public const float MinDistance = 0.25f;
    public const float MaxDistance = 30.0f;
    public const float MaxAttackRange = 20.0f;
    public const int MaxPhaseTicks = 1200;
    public const int MaxCooldownTicks = 3600;
    public const int MaxDamage = 9999;

    public EnemyBehaviorTuning Normalize() => this with
    {
        Speed = float.IsFinite(Speed) ? Math.Clamp(Speed, 0.0f, MaxSpeed) : 1.6f,
        PreferredDistance = float.IsFinite(PreferredDistance) ? Math.Clamp(PreferredDistance, MinDistance, MaxDistance) : 1.4f,
        AttackRange = float.IsFinite(AttackRange) ? Math.Clamp(AttackRange, MinDistance, MaxAttackRange) : 1.55f,
        WindupTicks = Math.Clamp(WindupTicks, 0, MaxPhaseTicks),
        RecoveryTicks = Math.Clamp(RecoveryTicks, 0, MaxPhaseTicks),
        CooldownTicks = Math.Clamp(CooldownTicks, 0, MaxCooldownTicks),
        Damage = Math.Clamp(Damage, 0, MaxDamage),
    };
}
