using Godot;
using System;

namespace StratosKingdom.Presentation;

/// <summary>Reusable presentation defaults. All values are PROVISIONAL.</summary>
[GlobalClass]
public partial class CombatFeedbackSettings : Resource
{
    [Export] public bool Enabled { get; set; } = true;
    [Export] public bool SwordTrails { get; set; } = true;
    [Export] public bool HitSparks { get; set; } = true;
    [Export] public bool EnemyFlashes { get; set; } = true;
    [Export] public float MasterIntensity { get; set; } = 1.0f;
    [Export] public float CameraShakeStrength { get; set; } = 1.0f;
    [Export] public float CameraShakeSeconds { get; set; } = 0.12f;
    [Export] public float SparkSize { get; set; } = 1.0f;
    [Export] public int SparkCount { get; set; } = 7;
    [Export] public float SparkSpeed { get; set; } = 1.0f;
    [Export] public float SparkBrightness { get; set; } = 1.0f;
    [Export] public float SparkLifetime { get; set; } = 0.15f;
    [Export] public float TrailWidth { get; set; } = 1.0f;
    [Export] public float TrailBrightness { get; set; } = 1.0f;
    [Export] public float TrailOpacity { get; set; } = 0.61f;
    [Export] public float TrailLifetime { get; set; } = 0.115f;
    [Export] public float FlashIntensity { get; set; } = 1.0f;
    [Export] public int FlashTicks { get; set; } = 3;
    [Export] public float RecoilStrength { get; set; } = 1.0f;
    [Export] public int RecoilTicks { get; set; } = 6;
    [Export] public float WhooshVolume { get; set; } = 0.65f;
    [Export] public float ImpactVolume { get; set; } = 0.65f;
    [Export] public float FinisherMultiplier { get; set; } = 1.0f;

    /// <summary>Extra gain on top of the finisher multiplier when the finisher is swung in the air (PROVISIONAL, Milestone 4).</summary>
    [Export] public float AerialFinisherMultiplier { get; set; } = 1.35f;

    internal const float MaxVisualScale = 10.0f;
    internal const int MaxNormalSparks = 96;
    internal const int MaxFinisherSparks = 160;
    private const float MaxAudioGain = 3.0f;

    internal float VisualScale(float strength, bool finisher) =>
        Mathf.Clamp(strength * MasterIntensity * (finisher ? FinisherMultiplier : 1.0f), 0.0f, MaxVisualScale);

    // Volume sliders remain full-range even when the visual multipliers are exaggerated.
    internal float Volume(bool impact, bool finisher) => impact
        ? Mathf.Clamp(ImpactVolume, 0.0f, MaxAudioGain) * Mathf.Clamp(MasterIntensity * (finisher ? FinisherMultiplier : 1.0f), 0.0f, 1.0f)
        : Mathf.Clamp(WhooshVolume, 0.0f, MaxAudioGain);

    // The controls and the JSON reader share limits and steps. Changing a label leaves saved keys intact.
    internal sealed record Slider(string Group, string Key, string Label, string Unit,
        float Min, float Max, float Step, Func<CombatFeedbackSettings, float> Read, Action<CombatFeedbackSettings, float> Write,
        string Help)
    {
        public void Apply(CombatFeedbackSettings settings, float value) =>
            Write(settings, Mathf.Clamp(Mathf.Snapped(value, Step), Min, Max));
    }

    internal static readonly Slider[] Sliders =
    [
        new("Impact", nameof(MasterIntensity), "Master impact intensity", "×", 0, 10, .01f, s => s.MasterIntensity, (s, v) => s.MasterIntensity = v, "Multiplier across impact visuals. Combined visual gain caps at 10×."),
        new("Impact", nameof(FinisherMultiplier), "Finisher impact multiplier", "×", 0, 10, .01f, s => s.FinisherMultiplier, (s, v) => s.FinisherMultiplier = v, "Additional visual gain for finisher cues."),
        new("Impact", nameof(AerialFinisherMultiplier), "Aerial finisher multiplier", "×", 0, 10, .01f, s => s.AerialFinisherMultiplier, (s, v) => s.AerialFinisherMultiplier = v, "Further gain for finishers swung in the air (sparks, flash, recoil, camera, impact sound)."),
        new("Camera shake", nameof(CameraShakeStrength), "Strength", "×", 0, 10, .01f, s => s.CameraShakeStrength, (s, v) => s.CameraShakeStrength = v, "Scale of the rendered camera's hit offset."),
        new("Camera shake", nameof(CameraShakeSeconds), "Duration", "s", .02f, 3, .005f, s => s.CameraShakeSeconds, (s, v) => s.CameraShakeSeconds = v, "Normal-hit shake decay in seconds. Finishers last longer."),
        new("Hit sparks", nameof(SparkSize), "Size", "×", 0, 10, .01f, s => s.SparkSize, (s, v) => s.SparkSize = v, "Scale of the spark streak length and width."),
        new("Hit sparks", nameof(SparkCount), "Count (normal hit)", "sparks", 0, MaxNormalSparks, 1, s => s.SparkCount, (s, v) => s.SparkCount = (int)v, "Base spark count before impact gain. Each burst has a rendering cap."),
        new("Hit sparks", nameof(SparkSpeed), "Speed", "×", 0, 10, .01f, s => s.SparkSpeed, (s, v) => s.SparkSpeed = v, "How quickly sparks travel away from the hit."),
        new("Hit sparks", nameof(SparkBrightness), "Brightness", "×", 0, 10, .01f, s => s.SparkBrightness, (s, v) => s.SparkBrightness = v, "Spark brightness and visibility during the fade."),
        new("Hit sparks", nameof(SparkLifetime), "Lifetime", "s", .03f, 3, .005f, s => s.SparkLifetime, (s, v) => s.SparkLifetime = v, "Seconds before a normal spark burst fades out."),
        new("Sword trails", nameof(TrailWidth), "Width", "×", 0, 10, .01f, s => s.TrailWidth, (s, v) => s.TrailWidth = v, "Width of the ribbon relative to the blade length."),
        new("Sword trails", nameof(TrailBrightness), "Brightness", "×", 0, 10, .01f, s => s.TrailBrightness, (s, v) => s.TrailBrightness = v, "Trail brightness before display saturation."),
        new("Sword trails", nameof(TrailOpacity), "Opacity gain", "×", 0, 10, .01f, s => s.TrailOpacity, (s, v) => s.TrailOpacity = v, "Pre-clamp alpha. Values above 1 keep the ribbon opaque deeper into its fade."),
        new("Sword trails", nameof(TrailLifetime), "Lifetime", "s", .03f, 3, .005f, s => s.TrailLifetime, (s, v) => s.TrailLifetime = v, "How long a ribbon sample remains visible."),
        new("Enemy flash", nameof(FlashIntensity), "Intensity", "×", 0, 10, .01f, s => s.FlashIntensity, (s, v) => s.FlashIntensity = v, "Gain of the white mesh overlay from a landed hit."),
        new("Enemy flash", nameof(FlashTicks), "Duration", "ticks", 0, 180, 1, s => s.FlashTicks, (s, v) => s.FlashTicks = (int)v, "Normal-hit flash length, in 60 Hz simulation ticks."),
        new("Visual recoil", nameof(RecoilStrength), "Strength", "×", 0, 10, .01f, s => s.RecoilStrength, (s, v) => s.RecoilStrength = v, "Scale of the mesh-only offset after impact."),
        new("Visual recoil", nameof(RecoilTicks), "Duration", "ticks", 0, 360, 1, s => s.RecoilTicks, (s, v) => s.RecoilTicks = (int)v, "Normal-hit recoil return time in 60 Hz simulation ticks."),
        new("Audio", nameof(WhooshVolume), "Whoosh gain", "×", 0, MaxAudioGain, .01f, s => s.WhooshVolume, (s, v) => s.WhooshVolume = v, "Linear volume for swing sounds. Values above 1 amplify the source."),
        new("Audio", nameof(ImpactVolume), "Impact gain", "×", 0, MaxAudioGain, .01f, s => s.ImpactVolume, (s, v) => s.ImpactVolume = v, "Linear volume for confirmed-hit sounds."),
    ];

    internal void CopyFrom(CombatFeedbackSettings source)
    {
        Enabled = source.Enabled;
        HitSparks = source.HitSparks;
        SwordTrails = source.SwordTrails;
        EnemyFlashes = source.EnemyFlashes;
        foreach (Slider slider in Sliders)
        {
            slider.Apply(this, slider.Read(source));
        }
    }

    internal enum Preset { Subtle, Strong, Exaggerated }

    internal static CombatFeedbackSettings ForPreset(Preset preset) => preset switch
    {
        Preset.Subtle => new CombatFeedbackSettings(),
        Preset.Strong => new CombatFeedbackSettings
        {
            MasterIntensity = 1.35f, CameraShakeSeconds = .16f, SparkSize = 1.3f,
            SparkCount = 12, SparkLifetime = .22f, TrailOpacity = .78f, TrailLifetime = .16f,
            FlashTicks = 5, RecoilStrength = 1.25f, RecoilTicks = 9, ImpactVolume = .75f,
            FinisherMultiplier = 1.25f,
        },
        Preset.Exaggerated => new CombatFeedbackSettings
        {
            MasterIntensity = 3.0f, CameraShakeStrength = 1.5f, CameraShakeSeconds = .35f,
            SparkSize = 1.5f, SparkCount = 30, SparkSpeed = 1.5f, SparkLifetime = .42f,
            TrailWidth = 1.4f, TrailOpacity = .95f, TrailLifetime = .34f, FlashTicks = 10,
            RecoilTicks = 20, WhooshVolume = .85f, ImpactVolume = .9f, FinisherMultiplier = 1.6f,
        },
        _ => throw new ArgumentOutOfRangeException(nameof(preset)),
    };
}
