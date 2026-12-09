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
    private readonly List<AudioStreamPlayer3D> _voices = new();
    private readonly ImmediateMesh _sparkMesh = new();
    private MeshInstance3D _sparks = null!;
    private AudioStreamWav? _whoosh;
    private AudioStreamWav? _finisherWhoosh;
    private AudioStreamWav? _impact;
    private AudioStreamWav? _finisherImpact;
    private int _nextVoice;
    private CombatWorld? _world;

    [Export] public CombatFeedbackSettings? Defaults { get; set; }

    /// <summary>Per-scene copy of the authored defaults. Call ApplySettings after edits to clear disabled effects.</summary>
    public CombatFeedbackSettings Settings { get; } = new();

    public override void _Ready()
    {
        if (Defaults != null)
        {
            Settings.CopyFrom(Defaults);
        }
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

        _whoosh = CombatFeedbackAudio.Create(impact: false, finisher: false);
        _finisherWhoosh = CombatFeedbackAudio.Create(impact: false, finisher: true);
        _impact = CombatFeedbackAudio.Create(impact: true, finisher: false);
        _finisherImpact = CombatFeedbackAudio.Create(impact: true, finisher: true);
        for (int index = 0; index < AudioVoices; index++)
        {
            var voice = new AudioStreamPlayer3D { MaxDistance = 18.0f, UnitSize = 5.0f };
            AddChild(voice);
            _voices.Add(voice);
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
            if (!Settings.Enabled || !Settings.SwordTrails || Settings.MasterIntensity <= 0.0f
                || Settings.TrailWidth <= 0.0f || Settings.TrailOpacity <= 0.0f || Settings.TrailBrightness <= 0.0f)
            {
                actor.Presenter?.ClearTrail();
            }

            if (!Settings.Enabled || Settings.MasterIntensity <= 0.0f)
            {
                actor.Presenter?.ClearImpact();
            }
            else if (!Settings.EnemyFlashes || Settings.FlashIntensity <= 0.0f || Settings.FlashTicks == 0)
            {
                actor.Presenter?.ClearFlash();
            }
        }

        if (!SparksEnabled)
        {
            ClearSparks();
        }

        if (!Settings.Enabled || Settings.VisualScale(Settings.CameraShakeStrength, false) <= 0.0f)
        {
            ClearCameras();
        }

        foreach (AudioStreamPlayer3D voice in _voices)
        {
            float volume = Settings.Volume(voice.Stream == _impact || voice.Stream == _finisherImpact,
                voice.Stream == _finisherImpact);
            if (!Settings.Enabled || volume <= 0.0f)
            {
                voice.Stop();
            }
            else
            {
                voice.VolumeDb = Mathf.LinearToDb(volume);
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
                Play(finisher ? _finisherWhoosh : _whoosh, presenter.WeaponPivot!.GlobalPosition, Settings.Volume(false, finisher));
            }
        }
    }

    private void OnHitResolved(HitResult hit)
    {
        if (!Settings.Enabled || hit.Outcome != HitOutcome.Effective)
        {
            return;
        }

        bool finisher = hit.IsFinisher;
        _world!.FindActor(hit.Defender)?.Presenter?.StartImpact(hit.ImpactDirection, finisher, Settings);
        foreach (PlayerContext player in _world.Players)
        {
            if (player.Pawn?.Id == hit.Attack.Attacker || player.Pawn?.Id == hit.Defender)
            {
                player.CameraRig?.AddImpactImpulse(hit.ImpactDirection, Settings, finisher);
            }
        }

        Play(finisher ? _finisherImpact : _impact, hit.ContactPosition, Settings.Volume(true, finisher));
        if (SparksEnabled)
        {
            AddBurst(hit);
        }
    }

    private bool SparksEnabled => Settings.Enabled && Settings.HitSparks && Settings.MasterIntensity > 0.0f
        && Settings.SparkCount > 0 && Settings.SparkSize > 0.0f && Settings.SparkBrightness > 0.0f;

    private void AddBurst(HitResult hit)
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

        _bursts.Add(new Burst(hit.ContactPosition, hit.IsFinisher, velocities));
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
            float t = Mathf.Clamp(burst.Age / Duration(burst), 0.0f, 1.0f);
            float size = Settings.VisualScale(Settings.SparkSize, burst.Finisher);
            float brightness = Settings.VisualScale(Settings.SparkBrightness, burst.Finisher);
            float speedScale = Settings.VisualScale(Settings.SparkSpeed, burst.Finisher);
            Color tailColor = new(burst.Finisher ? new Color(1.0f, 0.48f, 0.12f) : new Color(1.0f, 0.76f, 0.34f), 0.0f);
            Color tipColor = new(1.0f, 0.88f, 0.56f, Mathf.Clamp((1.0f - t) * brightness, 0.0f, 1.0f));
            int count = Mathf.Min(burst.Velocities.Length, Mathf.RoundToInt(Settings.SparkCount
                * (burst.Finisher ? 12.0f / 7.0f : 1.0f) * Settings.VisualScale(1.0f, burst.Finisher)));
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

    private float Duration(Burst burst) => Settings.SparkLifetime * (burst.Finisher ? 1.4f : 1.0f);

    private void AddStreak(Vector3 head, Vector3 tail, Vector3 width, Color tipColor, Color tailColor)
    {
        _sparkMesh.SurfaceSetColor(tipColor);
        _sparkMesh.SurfaceAddVertex(head - width);
        _sparkMesh.SurfaceAddVertex(head + width);
        _sparkMesh.SurfaceSetColor(tailColor);
        _sparkMesh.SurfaceAddVertex(tail);
    }

    private void Play(AudioStream? stream, Vector3 position, float volume)
    {
        if (stream == null || volume <= 0.0f || _voices.Count == 0)
        {
            return;
        }

        AudioStreamPlayer3D voice = _voices[_nextVoice];
        _nextVoice = (_nextVoice + 1) % _voices.Count;
        voice.Stop();
        voice.GlobalPosition = position;
        voice.Stream = stream;
        voice.VolumeDb = Mathf.LinearToDb(volume);
        voice.Play();
    }

    private void ResetPlayback()
    {
        ClearSparks();
        ClearCameras();
        foreach (var actor in _world!.Actors)
        {
            actor.Presenter?.ResetFeedback();
        }

        foreach (AudioStreamPlayer3D voice in _voices)
        {
            voice.Stop();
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

    private sealed class Burst(Vector3 position, bool finisher, Vector3[] velocities)
    {
        public Vector3 Position { get; } = position;
        public bool Finisher { get; } = finisher;
        public Vector3[] Velocities { get; } = velocities;
        public float Age { get; set; }
    }
}
