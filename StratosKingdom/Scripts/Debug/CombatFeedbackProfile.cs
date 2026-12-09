using System;
using System.Collections.Generic;
using System.IO;
using System.Text.Json;
using Godot;
using StratosKingdom.Combat;
using StratosKingdom.Presentation;

namespace StratosKingdom.Debug;

/// <summary>A portable Lab profile. Only explicit feedback and hitstop keys can be applied.</summary>
internal static class CombatFeedbackProfile
{
    internal static string DefaultPath => ProjectSettings.GlobalizePath("user://combat_feedback.json");
    private static readonly JsonSerializerOptions JsonFormat = new() { WriteIndented = true };
    private const int SchemaVersion = 1;
    private const int MaximumBytes = 65536;

    private sealed class Profile
    {
        public int Version { get; init; }
        public bool Enabled { get; init; } = true;
        public bool SwordTrails { get; init; } = true;
        public bool HitSparks { get; init; } = true;
        public bool EnemyFlashes { get; init; } = true;
        public bool HitstopEnabled { get; init; }
        public float AuthoredHitstopScale { get; init; } = 1.0f;
        public int? NormalHitstopTicks { get; init; }
        public int? FinisherHitstopTicks { get; init; }
        public Dictionary<string, float>? Sliders { get; init; }
    }

    internal static void Save(string path, CombatFeedbackSettings settings, CombatRules rules)
    {
        var sliders = new Dictionary<string, float>();
        foreach (CombatFeedbackSettings.Slider slider in CombatFeedbackSettings.Sliders)
        {
            sliders.Add(slider.Key, slider.Read(settings));
        }

        var profile = new Profile
        {
            Version = SchemaVersion,
            Enabled = settings.Enabled,
            SwordTrails = settings.SwordTrails,
            HitSparks = settings.HitSparks,
            EnemyFlashes = settings.EnemyFlashes,
            HitstopEnabled = rules.HitstopEnabled,
            AuthoredHitstopScale = rules.HitstopScale,
            NormalHitstopTicks = rules.HitstopOverrides.NormalTicks,
            FinisherHitstopTicks = rules.HitstopOverrides.FinisherTicks,
            Sliders = sliders,
        };

        string temporary = path + "." + Guid.NewGuid().ToString("N") + ".tmp";
        try
        {
            File.WriteAllText(temporary, JsonSerializer.Serialize(profile, JsonFormat));
            File.Move(temporary, path, overwrite: true);
        }
        finally
        {
            File.Delete(temporary);
        }
    }

    internal static (CombatFeedbackSettings Settings, CombatRules Rules) Load(
        string path, CombatFeedbackSettings defaults, CombatRules currentRules)
    {
        using FileStream input = File.OpenRead(path);
        if (input.Length > MaximumBytes)
        {
            throw new InvalidDataException("The profile is larger than 64 KB.");
        }

        Profile? profile = JsonSerializer.Deserialize<Profile>(input);
        if (profile?.Version != SchemaVersion || profile.Sliders == null)
        {
            throw new InvalidDataException("This is not a supported combat feedback profile.");
        }

        var settings = new CombatFeedbackSettings();
        settings.CopyFrom(defaults);
        settings.Enabled = profile.Enabled;
        settings.SwordTrails = profile.SwordTrails;
        settings.HitSparks = profile.HitSparks;
        settings.EnemyFlashes = profile.EnemyFlashes;
        foreach (CombatFeedbackSettings.Slider slider in CombatFeedbackSettings.Sliders)
        {
            if (profile.Sliders.TryGetValue(slider.Key, out float value))
            {
                if (!float.IsFinite(value))
                {
                    throw new InvalidDataException($"Invalid value for {slider.Label}.");
                }

                slider.Apply(settings, value);
            }
        }

        CombatRules rules = currentRules.CopyWith(hitstop: profile.HitstopEnabled,
            hitstopScale: Mathf.Clamp(profile.AuthoredHitstopScale, 0.0f, 2.0f),
            hitstopOverrides: new CombatRules.HitstopDurations(
                ClampTicks(profile.NormalHitstopTicks), ClampTicks(profile.FinisherHitstopTicks)));
        return (settings, rules);
    }

    private static int? ClampTicks(int? ticks) =>
        ticks is { } value ? Mathf.Clamp(value, 0, CombatRules.MaxLabHitstopTicks) : null;
}
