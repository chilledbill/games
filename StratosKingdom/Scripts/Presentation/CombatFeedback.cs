using System;
using System.Collections.Generic;
using Godot;
using StratosKingdom.Combat;
using StratosKingdom.Core;

namespace StratosKingdom.Presentation;

/// <summary>Scene-local playback of combat cues. Observes the world and owns no gameplay state.</summary>
public partial class CombatFeedback : Node3D
{
    private const int MaxBursts = 8;
    private const int AudioVoices = 6;
    private readonly List<Burst> _bursts = new();
    private readonly List<FeedbackVoice> _voices = new();
    private readonly ImmediateMesh _sparkMesh = new();
    private MeshInstance3D _sparks = null!;
    private AudioStreamWav? _guardRing;
    private AudioStreamWav? _whoosh;
    private AudioStreamWav? _finisherWhoosh;
    private AudioStreamWav? _impact;
    private AudioStreamWav? _finisherImpact;
    private int _nextVoice;
    private CombatWorld? _world;

    [Export] public CombatFeedbackSettings? Defaults { get; set; }
    [Export] public CombatFeedbackSettings? PlayerHitDefaults { get; set; }

    /// <summary>Per-scene copy of the authored defaults. Call ApplySettings after edits to clear disabled effects.</summary>
    public CombatFeedbackSettings Settings { get; } = new();
    public CombatFeedbackSettings PlayerHits { get; } = new();

    public override void _Ready()
    {
        if (Defaults != null)
        {
            Settings.CopyFrom(Defaults);
        }
        PlayerHits.CopyFrom(PlayerHitDefaults ?? new CombatFeedbackSettings());
        _sparks = new MeshInstance3D
        {
            Name = "HitSparks",
            TopLevel = true,
            Mesh = _sparkMesh,
            MaterialOverride = SwordTrail.CreateRibbonMaterial(),
            CastShadow = GeometryInstance3D.ShadowCastingSetting.Off,
            Visible = false,
        };
        AddChild(_sparks);
        _sparks.GlobalTransform = Transform3D.Identity;

        SetProcess(false);
        // The headless renderer has no audio output or mixing, including in fast regression runs.
        if (DisplayServer.GetName() == "headless")
        {
            return;
        }

        _guardRing = CombatFeedbackAudio.Create(true, false, guard: true);
        _whoosh = CombatFeedbackAudio.Create(impact: false, finisher: false);
        _finisherWhoosh = CombatFeedbackAudio.Create(impact: false, finisher: true);
        _impact = CombatFeedbackAudio.Create(impact: true, finisher: false);
        _finisherImpact = CombatFeedbackAudio.Create(impact: true, finisher: true);
        for (int index = 0; index < AudioVoices; index++)
        {
            var voice = new AudioStreamPlayer3D { MaxDistance = 18.0f, UnitSize = 5.0f };
            AddChild(voice);
            _voices.Add(new FeedbackVoice(voice));
        }

    }

    /// <summary>Connect after the scene has registered its actors and player contexts.</summary>
    public void ConnectWorld(CombatWorld world)
    {
        DisconnectWorld();
        _world = world;
        world.Resolver.HitResolved += OnHitResolved;
        world.TickCompleted += OnTickCompleted;
        world.ResetCompleted += ResetPlayback;
    }

    public override void _ExitTree() => DisconnectWorld();

    private void DisconnectWorld()
    {
        if (_world == null)
        {
            return;
        }

        _world.Resolver.HitResolved -= OnHitResolved;
        _world.TickCompleted -= OnTickCompleted;
        _world.ResetCompleted -= ResetPlayback;
        _world = null;
    }

    public void ApplySettings()
    {
        if (_world == null)
        {
            return;
        }

        foreach (var actor in _world.Actors)
        {
            CombatFeedbackSettings impact = ImpactSettings(actor.Team);
            if (!Settings.Enabled || !Settings.SwordTrails || Settings.MasterIntensity <= 0.0f
                || Settings.TrailWidth <= 0.0f || Settings.TrailOpacity <= 0.0f || Settings.TrailBrightness <= 0.0f)
            {
                actor.Presenter?.ClearTrail();
            }

            if (!Settings.Enabled || !impact.Enabled || impact.MasterIntensity <= 0.0f)
            {
                actor.Presenter?.ClearImpact();
            }
            else if (!impact.EnemyFlashes || impact.FlashIntensity <= 0.0f || impact.FlashTicks == 0)
            {
                actor.Presenter?.ClearFlash();
            }
        }

        _bursts.RemoveAll(burst => !SparksEnabled(burst.Settings));
        if (_bursts.Count == 0)
        {
            ClearSparks();
        }

        if (!Settings.Enabled)
        {
            ClearCameras();
        }
        else
        {
            foreach (PlayerContext player in _world.Players)
            {
                player.CameraRig?.ClearMutedImpactImpulse();
            }
        }

        foreach (FeedbackVoice voice in _voices)
        {
            if (voice.Settings is not { } settings)
            {
                continue;
            }

            float volume = settings.Volume(voice.Impact, voice.Finisher);
            if (!Settings.Enabled || !settings.Enabled || volume <= 0.0f)
            {
                voice.Player.Stop();
            }
            else
            {
                voice.Player.VolumeDb = Mathf.LinearToDb(volume);
            }
        }
    }

    private void OnTickCompleted(int tick)
    {
        foreach (var actor in _world!.Actors)
        {
            if (actor.Presenter is not { } presenter)
            {
                continue;
            }

            presenter.AdvanceImpact();
            if (presenter.SampleSwing(actor, Settings, out bool finisher) && Settings.Enabled)
            {
                Play(finisher ? _finisherWhoosh : _whoosh, presenter.WeaponPivot!.GlobalPosition,
                    Settings, impact: false, finisher);
            }
        }
    }

    private void OnHitResolved(HitResult hit)
    {
        if (Settings.Enabled && hit.Outcome == HitOutcome.Guarded)
        {
            var profile = ImpactSettings(_world!.FindActor(hit.Defender)!.Team);
            if (profile.Enabled)
            {
                Play(_guardRing, hit.ContactPosition, profile, impact: true, finisher: false);
                if (SparksEnabled(profile)) AddBurst(hit, profile);
            }
            return;
        }
        if (!Settings.Enabled || hit.Outcome != HitOutcome.Effective)
        {
            return;
        }

        bool finisher = hit.IsFinisher;
        var defender = _world!.FindActor(hit.Defender);
        CombatFeedbackSettings settings = defender != null ? ImpactSettings(defender.Team) : Settings;
        if (!settings.Enabled)
        {
            return;
        }

        if (finisher && hit.IsAerial)
        {
            // Aerial finishers read bigger: the same cues with one more gain step (cosmetic only).
            var aerial = (CombatFeedbackSettings)settings.Duplicate();
            aerial.FinisherMultiplier = settings.FinisherMultiplier * settings.AerialFinisherMultiplier;
            settings = aerial;
        }

        defender?.Presenter?.StartImpact(hit.ImpactDirection, finisher, settings);
        foreach (PlayerContext player in _world.Players)
        {
            if (player.Pawn?.Id == hit.Attack.Attacker || player.Pawn?.Id == hit.Defender)
            {
                player.CameraRig?.AddImpactImpulse(hit.ImpactDirection, settings, finisher);
            }
        }

        Play(finisher ? _finisherImpact : _impact, hit.ContactPosition, settings, impact: true, finisher);
        if (SparksEnabled(settings))
        {
            AddBurst(hit, settings);
        }
    }

    private CombatFeedbackSettings ImpactSettings(ActorTeam team) => team == ActorTeam.Player ? PlayerHits : Settings;

    private bool SparksEnabled(CombatFeedbackSettings settings) => Settings.Enabled && settings.Enabled && settings.HitSparks
        && settings.MasterIntensity > 0.0f && settings.SparkCount > 0 && settings.SparkSize > 0.0f && settings.SparkBrightness > 0.0f;

    private void AddBurst(HitResult hit, CombatFeedbackSettings settings)
    {
        if (_bursts.Count == MaxBursts)
        {
            _bursts.RemoveAt(0);
        }

        // PROVISIONAL. Reflect the fan off the contact surface so the streaks stay visible.
        var random = new Random(unchecked(hit.WorldTick * 397 ^ hit.Defender.Value));
        var velocities = new Vector3[hit.IsFinisher ? CombatFeedbackSettings.MaxFinisherSparks : CombatFeedbackSettings.MaxNormalSparks];
        Vector3 side = hit.ImpactDirection.Cross(Vector3.Up);
        Vector3 spray = hit.ImpactDirection.Dot(hit.ContactNormal) < 0.0f
            ? hit.ImpactDirection.Bounce(hit.ContactNormal)
            : hit.ImpactDirection;
        for (int index = 0; index < velocities.Length; index++)
        {
            Vector3 direction = spray * (0.35f + random.NextSingle() * 0.45f) + hit.ContactNormal * 0.5f
                + Vector3.Up * (0.12f + random.NextSingle() * 0.7f)
                + side * (random.NextSingle() * 2.0f - 1.0f);
            velocities[index] = direction.Normalized() * (2.0f + random.NextSingle() * 3.0f)
                * (hit.IsFinisher ? 1.45f : 1.0f);
        }

        _bursts.Add(new Burst(hit.ContactPosition, hit.IsFinisher, velocities, settings, hit.Outcome == HitOutcome.Guarded));
        SetProcess(true);
    }

    public override void _Process(double delta)
    {
        _sparkMesh.ClearSurfaces();
        _bursts.RemoveAll(burst => burst.Age >= Duration(burst));
        if (_bursts.Count == 0)
        {
            _sparks.Hide();
            SetProcess(false);
            return;
        }

        bool drewStreaks = false;
        foreach (Burst burst in _bursts)
        {
            CombatFeedbackSettings settings = burst.Settings;
            float t = Mathf.Clamp(burst.Age / Duration(burst), 0.0f, 1.0f);
            float size = settings.VisualScale(settings.SparkSize, burst.Finisher);
            float brightness = settings.VisualScale(settings.SparkBrightness, burst.Finisher);
            float speedScale = settings.VisualScale(settings.SparkSpeed, burst.Finisher);
            Color tailColor = new(burst.Finisher ? new Color(1.0f, 0.48f, 0.12f) : new Color(1.0f, 0.76f, 0.34f), 0.0f);
            Color tipColor = burst.Guarded ? new Color(0.35f, 0.9f, 1f) : new Color(1f, 0.88f, 0.56f);
            tipColor.A = Mathf.Clamp((1.0f - t) * brightness, 0.0f, 1.0f);
            int count = Mathf.Min(burst.Velocities.Length, Mathf.RoundToInt(settings.SparkCount
                * (burst.Finisher ? 12.0f / 7.0f : 1.0f) * settings.VisualScale(1.0f, burst.Finisher)));
            if (count > 0 && !drewStreaks)
            {
                _sparkMesh.SurfaceBegin(Mesh.PrimitiveType.Triangles);
                drewStreaks = true;
            }

            for (int index = 0; index < count; index++)
            {
                Vector3 speed = burst.Velocities[index];
                // Start with a short visible streak even on the first rendered frame.
                Vector3 head = burst.Position + speed * speedScale * (burst.Age + 0.025f)
                    + Vector3.Down * burst.Age * burst.Age * 3.0f;
                Vector3 tail = head - speed.Normalized() * (burst.Finisher ? 0.24f : 0.16f) * (1.0f - t) * size;
                Vector3 width = speed.Cross(Vector3.Up).Normalized() * (burst.Finisher ? 0.026f : 0.016f) * size;
                AddStreak(head, tail, width, tipColor, tailColor);
                AddStreak(head, tail, speed.Normalized().Cross(width), tipColor, tailColor);
            }

            burst.Age += (float)delta;
        }

        if (drewStreaks)
        {
            _sparkMesh.SurfaceEnd();
        }

        _sparks.Visible = drewStreaks;
    }

    private static float Duration(Burst burst) => burst.Settings.SparkLifetime * (burst.Finisher ? 1.4f : 1.0f);

    private void AddStreak(Vector3 head, Vector3 tail, Vector3 width, Color tipColor, Color tailColor)
    {
        _sparkMesh.SurfaceSetColor(tipColor);
        _sparkMesh.SurfaceAddVertex(head - width);
        _sparkMesh.SurfaceAddVertex(head + width);
        _sparkMesh.SurfaceSetColor(tailColor);
        _sparkMesh.SurfaceAddVertex(tail);
    }

    private void Play(AudioStream? stream, Vector3 position, CombatFeedbackSettings settings, bool impact, bool finisher)
    {
        float volume = settings.Volume(impact, finisher);
        if (stream == null || volume <= 0.0f || _voices.Count == 0)
        {
            return;
        }

        FeedbackVoice voice = _voices[_nextVoice];
        _nextVoice = (_nextVoice + 1) % _voices.Count;
        voice.Settings = settings;
        voice.Impact = impact;
        voice.Finisher = finisher;
        voice.Player.Stop();
        voice.Player.GlobalPosition = position;
        voice.Player.Stream = stream;
        voice.Player.VolumeDb = Mathf.LinearToDb(volume);
        voice.Player.Play();
    }

    private void ResetPlayback()
    {
        ClearSparks();
        ClearCameras();
        foreach (var actor in _world!.Actors)
        {
            actor.Presenter?.ResetFeedback();
        }

        foreach (FeedbackVoice voice in _voices)
        {
            voice.Player.Stop();
        }
    }

    private void ClearCameras()
    {
        foreach (PlayerContext player in _world!.Players)
        {
            player.CameraRig?.ClearImpactImpulse();
        }
    }

    private void ClearSparks()
    {
        _bursts.Clear();
        _sparkMesh.ClearSurfaces();
        _sparks.Hide();
        SetProcess(false);
    }

    private sealed class Burst(Vector3 position, bool finisher, Vector3[] velocities, CombatFeedbackSettings settings, bool guarded)
    {
        public bool Guarded { get; } = guarded;
        public Vector3 Position { get; } = position;
        public bool Finisher { get; } = finisher;
        public Vector3[] Velocities { get; } = velocities;
        public CombatFeedbackSettings Settings { get; } = settings;
        public float Age { get; set; }
    }

    private sealed class FeedbackVoice(AudioStreamPlayer3D player)
    {
        public AudioStreamPlayer3D Player { get; } = player;
        public CombatFeedbackSettings? Settings { get; set; }
        public bool Impact { get; set; }
        public bool Finisher { get; set; }
    }
}
