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
        public PlayerHitProfile? PlayerHits { get; init; }
    }

    private sealed class PlayerHitProfile
    {
        public bool Enabled { get; init; } = true;
        public bool HitSparks { get; init; } = true;
        public bool Flash { get; init; } = true;
        public Dictionary<string, float>? Sliders { get; init; }
    }

    internal static void Save(string path, CombatFeedbackSettings settings, CombatRules rules, CombatFeedbackSettings? playerHits = null)
    {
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
            Sliders = ReadSliders(settings),
            PlayerHits = playerHits == null ? null : new PlayerHitProfile
            {
                Enabled = playerHits.Enabled,
                HitSparks = playerHits.HitSparks,
                Flash = playerHits.EnemyFlashes,
                Sliders = ReadSliders(playerHits),
            },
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

    internal static (CombatFeedbackSettings Settings, CombatRules Rules, CombatFeedbackSettings PlayerHits) Load(
        string path, CombatFeedbackSettings defaults, CombatRules currentRules, CombatFeedbackSettings? playerDefaults = null)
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
        ApplySliders(settings, profile.Sliders);

        var playerHits = new CombatFeedbackSettings();
        if (playerDefaults != null)
        {
            playerHits.CopyFrom(playerDefaults);
        }
        // Profiles written before separate player feedback keep the authored player defaults.
        if (profile.PlayerHits is { } player)
        {
            playerHits.Enabled = player.Enabled;
            playerHits.HitSparks = player.HitSparks;
            playerHits.EnemyFlashes = player.Flash;
            if (player.Sliders != null)
            {
                ApplySliders(playerHits, player.Sliders);
            }
        }

        CombatRules rules = currentRules.CopyWith(hitstop: profile.HitstopEnabled,
            hitstopScale: Mathf.Clamp(profile.AuthoredHitstopScale, 0.0f, 2.0f),
            hitstopOverrides: new CombatRules.HitstopDurations(
                ClampTicks(profile.NormalHitstopTicks), ClampTicks(profile.FinisherHitstopTicks)));
        return (settings, rules, playerHits);
    }

    private static Dictionary<string, float> ReadSliders(CombatFeedbackSettings settings)
    {
        var values = new Dictionary<string, float>();
        foreach (CombatFeedbackSettings.Slider slider in CombatFeedbackSettings.Sliders)
        {
            values.Add(slider.Key, slider.Read(settings));
        }

        return values;
    }

    private static void ApplySliders(CombatFeedbackSettings settings, Dictionary<string, float> values)
    {
        foreach (CombatFeedbackSettings.Slider slider in CombatFeedbackSettings.Sliders)
        {
            if (values.TryGetValue(slider.Key, out float value))
            {
                if (!float.IsFinite(value))
                {
                    throw new InvalidDataException($"Invalid value for {slider.Label}.");
                }

                slider.Apply(settings, value);
            }
        }
    }

    private static int? ClampTicks(int? ticks) =>
        ticks is { } value ? Mathf.Clamp(value, 0, CombatRules.MaxLabHitstopTicks) : null;
}
