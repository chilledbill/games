using System.Collections.Generic;
using Godot;
using StratosKingdom.Abilities;
using StratosKingdom.Characters;
using StratosKingdom.Combat;
using StratosKingdom.Enemies;

namespace StratosKingdom.Presentation;

/// <summary>
/// Visual-only consumer of an actor's simulation state: ground shadow, idle sword hover, a
/// slight sword lean while moving, and procedural sword motion during attacks. Sampled once per
/// simulation tick (phase 7); Godot physics interpolation smooths it between ticks. Nothing here
/// can affect gameplay.
///
/// Attack sword motion (Master v2.1 §7, presentation track): the blade points from a fixed hand
/// point toward the attack's logical hit path, winding up toward the path's start before the
/// live window and easing back to rest after it. It reads the same timeline the resolver uses,
/// so what you see lines up with the hits, but the visual never decides a hit.
/// </summary>
public partial class ActorPresenter : Node
{
    private Vector3 _weaponRestPosition;
    private Vector3 _weaponRestRotation;
    private SwordTrail? _trail;
    private ExecutionId _lastWhoosh;
    private Vector3 _impactRestPosition;
    private Vector3 _impactRestRotation;
    private bool _bodyPosed;
    private bool _glowActive;
    private readonly List<(MeshInstance3D Mesh, Material? Original)> _bladeMeshes = new();
    private readonly StandardMaterial3D _finisherGlow = new()
    {
        AlbedoColor = new Color(1.0f, 0.75f, 0.2f, 0.55f),
        EmissionEnabled = true,
        Emission = new Color(1.0f, 0.7f, 0.15f),
        EmissionEnergyMultiplier = 2.0f,
        Transparency = BaseMaterial3D.TransparencyEnum.Alpha,
        ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded,
    };
    private Vector3 _impactLocalDirection;
    private CombatFeedbackSettings? _impactSettings;
    private bool _impactFinisher;
    private int _impactAge;
    private bool _flashActive;
    private readonly List<(MeshInstance3D Mesh, Material? Original)> _flashMeshes = new();
    private readonly StandardMaterial3D _flashMaterial = new()
    {
        AlbedoColor = Colors.White,
        Transparency = BaseMaterial3D.TransparencyEnum.Alpha,
        ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded,
    };

    [Export]
    public Node3D? VisualRoot { get; set; }

    [Export]
    public Node3D? WeaponPivot { get; set; }

    [Export]
    public Node3D? AttackTelegraph { get; set; }

    [Export]
    public MeshInstance3D? GroundShadow { get; set; }

    /// <summary>Mesh-only subtree. Excludes shadows, reticles and collision geometry.</summary>
    [Export]
    public Node3D? ImpactModel { get; set; }

    [Export] public Vector3 BladeBase { get; set; } = new(0.0f, 0.095f, 0.0f);
    [Export] public Vector3 BladeTip { get; set; } = new(0.0f, 0.945f, 0.0f);

    /// <summary>Sword hover amplitude, meters (cosmetic).</summary>
    [Export]
    public float WeaponHoverAmplitude { get; set; } = 0.04f;

    /// <summary>Sword hover period, ticks (cosmetic).</summary>
    [Export]
    public float WeaponHoverPeriodTicks { get; set; } = 96.0f;

    /// <summary>Lean of the sword per m/s of horizontal speed, degrees (cosmetic).</summary>
    [Export]
    public float WeaponLeanDegreesPerMeterPerSecond { get; set; } = 4.0f;

    public void Initialize(CombatActor actor)
    {
        if (WeaponPivot != null)
        {
            _weaponRestPosition = WeaponPivot.Position;
            _weaponRestRotation = WeaponPivot.Rotation;
            foreach (Node child in WeaponPivot.FindChildren("*", nameof(MeshInstance3D), true, false))
            {
                var mesh = (MeshInstance3D)child;
                _bladeMeshes.Add((mesh, mesh.MaterialOverlay));
            }
        }

        if (ImpactModel != null)
        {
            _impactRestPosition = ImpactModel.Position;
            _impactRestRotation = ImpactModel.Rotation;
            foreach (Node child in ImpactModel.FindChildren("*", nameof(MeshInstance3D), true, false))
            {
                var mesh = (MeshInstance3D)child;
                _flashMeshes.Add((mesh, mesh.MaterialOverlay));
            }
        }
    }

    /// <summary>Called after the actual sword pose is sampled. Returns one whoosh cue per swing.</summary>
    public bool SampleSwing(CombatActor actor, CombatFeedbackSettings settings, out bool finisher)
    {
        finisher = false;
        if (WeaponPivot == null || actor.IsFrozenThisTick || actor.IsDefeated
            || actor.Abilities?.ActiveExecution is not { Melee: { Attack.Hits.Count: > 0 } melee } execution)
        {
            _trail?.EndSampling();
            return false;
        }

        // The pose uses the post-advance local tick, so sample the end of wind-up as well.
        int start = melee.Attack.Hits[0].StartTick;
        int end = melee.Attack.Hits[^1].EndTickExclusive;
        int tick = execution.LocalTick;
        finisher = melee.IsFinisher;
        if (settings.Enabled && settings.SwordTrails && settings.TrailWidth > 0.0f
            && settings.TrailOpacity > 0.0f && settings.VisualScale(settings.TrailBrightness, finisher) > 0.0f
            && tick >= start - 2 && tick <= end + 2)
        {
            if (_trail == null)
            {
                _trail = new SwordTrail { Name = "SwordTrail", Settings = settings };
                AddChild(_trail);
            }

            _trail.Sample(WeaponPivot, BladeBase, BladeTip, execution.Id, finisher);
        }
        else
        {
            _trail?.EndSampling();
        }

        if (tick < start - 1 || tick >= end || _lastWhoosh == execution.Id)
        {
            return false;
        }

        _lastWhoosh = execution.Id;
        return true;
    }

    public void StartImpact(Vector3 direction, bool finisher, CombatFeedbackSettings settings)
    {
        if (ImpactModel == null)
        {
            return;
        }

        // PROVISIONAL. This offset is independent of gameplay knockback and hitstop.
        _impactLocalDirection = ImpactModel.GetParentNode3D().GlobalBasis.Inverse() * direction;
        _impactSettings = settings;
        _impactFinisher = finisher;
        _impactAge = 0;
    }

    public void AdvanceImpact()
    {
        if (_impactSettings is not { } settings || ImpactModel == null)
        {
            return;
        }

        int recoilDuration = Mathf.RoundToInt(settings.RecoilTicks * (_impactFinisher ? 1.5f : 1.0f));
        float recoilWeight = _impactAge < recoilDuration ? 1.0f - _impactAge / (float)recoilDuration : 0.0f;
        float recoil = (_impactFinisher ? 0.15f : 0.085f) * settings.VisualScale(settings.RecoilStrength, _impactFinisher);
        ImpactModel.Position = _impactRestPosition + _impactLocalDirection * recoil * recoilWeight * recoilWeight;

        int flashDuration = settings.EnemyFlashes && settings.FlashTicks > 0
            ? settings.FlashTicks + (_impactFinisher ? 1 : 0) : 0;
        if (_impactAge < flashDuration)
        {
            // Fade on world ticks. Higher intensity stays near white longer after alpha saturates.
            float strength = settings.VisualScale(settings.FlashIntensity, _impactFinisher)
                * (1.0f - _impactAge / (float)flashDuration);
            _flashMaterial.AlbedoColor = new Color(Colors.White, Mathf.Clamp(strength, 0.0f, 1.0f));
            SetFlash(strength > 0.0f);
        }
        else
        {
            SetFlash(false);
        }

        if (_impactAge++ >= Mathf.Max(recoilDuration, flashDuration))
        {
            _impactSettings = null;
        }
    }

    public void ClearTrail() => _trail?.Clear();

    public void ClearFlash() => SetFlash(false);

    public void ClearImpact()
    {
        ClearFlash();
        _impactSettings = null;
        if (ImpactModel != null)
        {
            ImpactModel.Position = _impactRestPosition;
            ImpactModel.ResetPhysicsInterpolation();
        }
    }

    public void ResetFeedback()
    {
        _lastWhoosh = default;
        RestBody();
        SetFinisherGlow(false, 0.0f);
        ClearTrail();
        ClearImpact();
    }

    private void SetFlash(bool active)
    {
        if (_flashActive == active)
        {
            return;
        }

        _flashActive = active;
        foreach ((MeshInstance3D mesh, Material? original) in _flashMeshes)
        {
            mesh.MaterialOverlay = active ? _flashMaterial : original;
        }
    }

    /// <summary>Where the sword is held during attacks (actor-local, meters; cosmetic).</summary>
    [Export]
    public Vector3 AttackHandPoint { get; set; } = new(0.25f, 1.15f, -0.2f);

    public void OnSimulationTick(CombatActor actor, int worldTick)
    {
        UpdateGroundShadow(actor);
        if (AttackTelegraph != null)
        {
            AttackTelegraph.Visible = actor.Brain?.State == EnemyState.Windup;
        }

        AbilityExecution? execution = actor.Abilities?.ActiveExecution;
        if (execution?.Melee is { Attack.Hits.Count: > 0 } melee && !actor.IsDefeated)
        {
            UpdateWeaponAttack(execution, melee);
            return;
        }

        RestBody();
        SetFinisherGlow(false, 0.0f);
        UpdateWeaponHover(actor, worldTick);
        if (execution?.Ability.Category == AbilityCategory.Defense && ImpactModel != null)
        {
            float phase = (execution.LocalTick + 1f) / execution.Ability.DurationTicks;
            ImpactModel.Rotation = _impactRestRotation + (execution.Ability.Id.ToString() switch
            {
                "guard" => new Vector3(0.12f, -0.4f, 0),
                "guard_recoil" => new Vector3(-0.55f * (1-phase), 0.35f, 0),
                "dodge_roll" => new Vector3(-Mathf.Tau * phase, 0, 0),
                "quick_run" => new Vector3(-0.55f, 0, 0),
                "aerial_dodge" => new Vector3(0, 0, Mathf.Tau * phase),
                "aerial_recovery" => new Vector3(Mathf.Tau * phase, 0, 0),
                _ => Vector3.Zero
            });
            if (WeaponPivot != null && (execution.Ability.Id == "guard" || execution.Ability.Id == "guard_recoil"))
                WeaponPivot.Rotation = _weaponRestRotation + new Vector3(-0.4f, 0, -1.1f);
        }
    }

    /// <summary>
    /// Sword and body for one attack tick. The blade follows the real hit path while it is live, so
    /// what you see lines up with the hits; the wind-up, follow-through and body lean come from the
    /// attack's <see cref="SwordMotionKind"/> (<see cref="SwordPoseLibrary"/>). Finishers lean further
    /// and the blade glows gold.
    /// </summary>
    private void UpdateWeaponAttack(AbilityExecution execution, MeleeAttackState melee)
    {
        if (WeaponPivot == null)
        {
            return;
        }

        HitSnapshot first = melee.Attack.Hits[0];
        HitSnapshot last = melee.Attack.Hits[^1];
        SwordPose pose = SwordPoseLibrary.Get(melee.Attack.SwordMotion);
        int tick = execution.LocalTick;
        Vector3 restTip = _weaponRestPosition + new Basis(Vector3.Forward, -0.26f) * Vector3.Up;
        Vector3 tip;
        SwordPhase phase;
        float t;
        if (tick < first.StartTick)
        {
            phase = SwordPhase.Windup;
            t = first.StartTick <= 0 ? 1.0f : tick / (float)first.StartTick;
            tip = SwordPoseLibrary.WindupTip(pose, restTip, first.LocalCenter(first.StartTick), t);
        }
        else if (tick < last.EndTickExclusive)
        {
            phase = SwordPhase.Strike;
            t = (tick - first.StartTick + 1) / (float)Mathf.Max(1, last.EndTickExclusive - first.StartTick);
            HitSnapshot live = first;
            foreach (HitSnapshot hit in melee.Attack.Hits)
            {
                if (tick >= hit.StartTick)
                {
                    live = hit;
                }
            }

            tip = live.LocalCenter(tick);
        }
        else
        {
            phase = SwordPhase.Recovery;
            int recovery = Mathf.Max(1, execution.Ability.DurationTicks - last.EndTickExclusive);
            t = (tick - last.EndTickExclusive) / (float)recovery;
            tip = SwordPoseLibrary.RecoveryTip(pose, last.LocalCenter(last.EndTickExclusive - 1), restTip, t);
        }

        Vector3 direction = (tip - AttackHandPoint).Normalized();
        if (direction.LengthSquared() < 1e-6f)
        {
            direction = Vector3.Up;
        }

        Vector3 reference = Mathf.Abs(direction.Dot(Vector3.Forward)) > 0.95f ? Vector3.Right : Vector3.Forward;
        Vector3 x = direction.Cross(reference).Normalized();
        Vector3 z = x.Cross(direction);
        WeaponPivot.Basis = new Basis(x, direction, z);
        WeaponPivot.Position = AttackHandPoint;

        // Body pose on the model's rotation only; CombatFeedback's hit recoil owns its position.
        if (ImpactModel != null)
        {
            ImpactModel.Rotation = _impactRestRotation + SwordPoseLibrary.BodyRotation(pose, phase, t, melee.IsFinisher);
            _bodyPosed = true;
        }

        float glow = phase switch
        {
            SwordPhase.Windup => 0.35f + 0.65f * t,
            SwordPhase.Strike => 1.0f,
            _ => 1.0f - t,
        };
        SetFinisherGlow(melee.IsFinisher, glow);
    }

    private void RestBody()
    {
        if (!_bodyPosed || ImpactModel == null)
        {
            return;
        }

        ImpactModel.Rotation = _impactRestRotation;
        _bodyPosed = false;
    }

    private void SetFinisherGlow(bool active, float strength)
    {
        if (active)
        {
            _finisherGlow.AlbedoColor = new Color(1.0f, 0.75f, 0.2f, 0.6f * Mathf.Clamp(strength, 0.0f, 1.0f));
        }

        if (_glowActive == active)
        {
            return;
        }

        _glowActive = active;
        foreach ((MeshInstance3D mesh, Material? original) in _bladeMeshes)
        {
            mesh.MaterialOverlay = active ? _finisherGlow : original;
        }
    }

    private void UpdateGroundShadow(CombatActor actor)
    {
        if (GroundShadow == null)
        {
            return;
        }

        // The shadow stays on the floor below the feet: this is how jump height reads on screen.
        float height = actor.Movement?.LastHeightAboveGround ?? 0.0f;
        GroundShadow.Position = new Vector3(0.0f, -height + 0.02f, 0.0f);
        float scale = Mathf.Lerp(1.0f, 0.55f, Mathf.Clamp(height / 3.0f, 0.0f, 1.0f));
        GroundShadow.Scale = new Vector3(scale, 1.0f, scale);
        GroundShadow.Visible = height < 20.0f;
    }

    private void UpdateWeaponHover(CombatActor actor, int worldTick)
    {
        if (WeaponPivot == null)
        {
            return;
        }

        float phase = Mathf.Tau * worldTick / Mathf.Max(1.0f, WeaponHoverPeriodTicks);
        WeaponPivot.Position = _weaponRestPosition + new Vector3(0.0f, Mathf.Sin(phase) * WeaponHoverAmplitude, 0.0f);

        float speed = actor.Movement != null
            ? actor.Movement.Model.HorizontalVelocity.Length() * Core.Kh2Units.TicksPerSecond
            : 0.0f;
        float lean = Mathf.DegToRad(WeaponLeanDegreesPerMeterPerSecond * speed);
        WeaponPivot.Basis = Basis.FromEuler(_weaponRestRotation + new Vector3(lean, 0.0f, 0.0f));
    }
}
