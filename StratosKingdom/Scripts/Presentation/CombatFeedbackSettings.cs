using Godot;

namespace StratosKingdom.Presentation;

/// <summary>Reusable presentation defaults. All values are PROVISIONAL.</summary>
[GlobalClass]
public partial class CombatFeedbackSettings : Resource
{
    [Export] public bool Enabled { get; set; } = true;
    [Export] public bool SwordTrails { get; set; } = true;
    [Export] public bool HitSparks { get; set; } = true;
    [Export] public bool EnemyFlashes { get; set; } = true;
    [Export(PropertyHint.Range, "0,1,0.05")] public float CameraShake { get; set; } = 0.55f;
    [Export(PropertyHint.Range, "0,1,0.05")] public float SoundVolume { get; set; } = 0.65f;
}
