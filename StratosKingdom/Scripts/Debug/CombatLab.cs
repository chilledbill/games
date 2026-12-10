using System.Collections.Generic;
using System.Linq;
using Godot;
using StratosKingdom.Abilities;
using StratosKingdom.Camera;
using StratosKingdom.Characters;
using StratosKingdom.Combat;
using StratosKingdom.Core;
using StratosKingdom.Enemies;
using StratosKingdom.InputSystem;
using StratosKingdom.Presentation;
using StratosKingdom.Targeting;

namespace StratosKingdom.Debug;

/// <summary>
/// The Combat Lab scene controller: explicit scene wiring (registers actors and the player
/// context with the <see cref="CombatWorld"/>) plus the Milestone 1 lab tools.
///
/// Keyboard: F1 overlay, F2 range drawing, F3 dummy layout, F4 reload tuning data from disk,
/// F5 reset, F6 pause, F7 single tick, F8 diagnostic export, F9 slow motion, F10 frame-rate cap,
/// F11 camera auto-swing, F12 Input Monitor, Delete defeat the current target.
/// Combat (Milestone 2, number row): 1 hitbox/hurtbox drawing, 2 Combo Master, 3 hitstop,
/// 4 targets cannot die, 5 restore HP/MP, 6 feedback comparison, 7 feedback settings, 8 encounter settings, 9 enemy behavior, 0 combo abilities and isolation test (Milestone 3), G aerial combat and Upper Slash timing (Milestone 4).
/// H toggles the ability readout (name, phase, combo step, reason, recent results; on by default).
/// Controller (lab only): Back/View reset, Start/Menu pause, D-pad right step,
/// D-pad up slow motion, D-pad down defeat the current target.
/// </summary>
public partial class CombatLab : Node3D
{
    private static readonly float[] SlowMotionSteps = { 1.0f, 0.5f, 0.25f, 0.1f };

    /// <summary>(label, vsync, max fps). Max fps 0 = uncapped.</summary>
    private static readonly (string Label, bool Vsync, int MaxFps)[] FrameRateModes =
    {
        ("vsync", true, 0),
        ("uncapped", false, 0),
        ("cap 30", false, 30),
        ("cap 60", false, 60),
        ("cap 120", false, 120),
        ("cap 144", false, 144),
        ("cap 240", false, 240),
    };

    private readonly List<CombatActor> _dummies = new();
    private int _layoutIndex;
    private int _slowMotionIndex;
    private int _frameRateIndex;
    private string _lastExportPath = string.Empty;
    private CombatFeedbackPanel? _feedbackPanel;
    private EnemySpawnerPanel? _spawnerPanel;
    private AbilityLoadoutPanel? _loadoutPanel;
    private AbilityReadout? _abilityReadout;
    private DefensePanel? _defensePanel;
    private AerialTuningPanel? _aerialPanel;
    private EnemyBehaviorPanel? _enemyPanel;
    private bool _usingEncounter;
    private bool _waitingForWalkIn;
    private bool _rebuildFixtures;
    private string? _authoredRulesPath;

    public bool LoadSavedFeedback { get; set; } = true;
    public bool LoadSavedSpawner { get; set; } = true;
    public bool LoadSavedBehavior { get; set; } = true;
    public bool LoadSavedAerial { get; set; } = true;
    public bool WalkInEnabled { get; set; } = true;

    [Export]
    public CombatWorld? World { get; set; }

    [Export]
    public PlayerContext? PlayerOne { get; set; }

    [Export]
    public Node3D? DummiesRoot { get; set; }

    [Export]
    public DebugOverlay? Overlay { get; set; }

    [Export]
    public RangeVisualizer? Ranges { get; set; }

    /// <summary>Player 1's Input Monitor (F12). Split-screen: one monitor per PlayerContext.</summary>
    [Export]
    public InputMonitor? InputMonitor { get; set; }

    /// <summary>Hit and hurt volume drawing (key 1).</summary>
    [Export]
    public HitboxVisualizer? Hitboxes { get; set; }

    [Export] public CombatFeedback? Feedback { get; set; }
    [Export] public CanvasLayer? DebugUi { get; set; }
    [Export] public EnemySpawner? Spawner { get; set; }
    [Export] public PackedScene? FixtureDummyScene { get; set; }

    public IReadOnlyList<CombatActor> Dummies => _dummies;

    public static IReadOnlyList<DummyLayout> Layouts { get; } = new[]
    {
        new DummyLayout("default trio", new[] { new Vector3(0, 0, -3), new Vector3(2.5f, 0, -5), new Vector3(-3, 0, -6) }),
        new DummyLayout("distance ladder 1.2 / 2.5 / 6 m", new[] { new Vector3(0, 0, -1.2f), new Vector3(1.0f, 0, -2.3f), new Vector3(-1.5f, 0, -5.8f) }),
        new DummyLayout("surround 2 m", new[] { new Vector3(0, 0, -2), new Vector3(1.732f, 0, 1), new Vector3(-1.732f, 0, 1) }),
        new DummyLayout("far spread (lock range 12 m)", new[] { new Vector3(0, 0, -8), new Vector3(11, 0, -2), new Vector3(-6, 0, 9) }),
        new DummyLayout("occluded behind wall", new[] { new Vector3(0, 0, 9.5f), new Vector3(2.5f, 0, -2), new Vector3(-2.5f, 0, -2) }),
        new DummyLayout("combo fixture 120 u (T04)", new[] { new Vector3(0, 0, -1.2f), new Vector3(8, 0, 8), new Vector3(-8, 0, 8) }),
        new DummyLayout("combo fixture 250 u (T05)", new[] { new Vector3(0, 0, -2.5f), new Vector3(8, 0, 8), new Vector3(-8, 0, 8) }),
        new DummyLayout("M3 close 0.9 m (Slapshot)", new[] { new Vector3(0, 0, -0.9f), new Vector3(8, 0, 8), new Vector3(-8, 0, 8) }),
        new DummyLayout("M3 far 5 m (Slide Dash, lock on)", new[] { new Vector3(0, 0, -5.0f), new Vector3(8, 0, 8), new Vector3(-8, 0, 8) }),
        new DummyLayout("M3 crowd: front 1.2 m + one beside (crowd finisher)", new[] { new Vector3(0, 0, -1.2f), new Vector3(1.3f, 0, 0.2f), new Vector3(-8, 0, 8) }),
        new DummyLayout("M4 elevated: hovering 1.6 m up ahead + 2.6 m up (jump attack)", new[] { new Vector3(0, 1.6f, -1.6f), new Vector3(2.2f, 2.6f, -2.6f), new Vector3(-8, 0, 8) }),
        new DummyLayout("M4 launch: one ground dummy 1.2 m (Upper Slash, then jump)", new[] { new Vector3(0, 0, -1.2f), new Vector3(8, 0, 8), new Vector3(-8, 0, 8) }),
        new DummyLayout("M4 heights: 0 / 1 / 2 / 3 m in a row", new[] { new Vector3(-2.4f, 0, -2), new Vector3(-0.8f, 1, -2), new Vector3(0.8f, 2, -2), new Vector3(2.4f, 3, -2) }),
        new DummyLayout("M4 airborne group: three hovering near 2 m", new[] { new Vector3(0, 2.0f, -1.8f), new Vector3(1.4f, 2.2f, -2.4f), new Vector3(-1.4f, 1.8f, -2.4f) }),
        new DummyLayout("one passive pursuer", new[] { new Vector3(0, 0, -4) }, new[] { "pursuer" }),
        new DummyLayout("one circling enemy", new[] { new Vector3(0, 0, -4) }, new[] { "circling" }),
        new DummyLayout("one basic attacker", new[] { new Vector3(0, 0, -4) }, new[] { "attacker" }),
        new DummyLayout("three moving enemies", new[] { new Vector3(-2.5f, 0, -4), new Vector3(2.5f, 0, -4), new Vector3(0, 0, -5.5f) },
            new[] { "pursuer", "circling", "attacker" }),
        new DummyLayout("Guard practice: front", new[] { new Vector3(0, 0, -2) }, new[] { "attacker" }),
        new DummyLayout("Guard practice: side", new[] { new Vector3(2, 0, 0) }, new[] { "attacker" }),
        new DummyLayout("Guard practice: rear", new[] { new Vector3(0, 0, 2) }, new[] { "attacker" }),
        new DummyLayout("Guard practice: three attackers", new[] { new Vector3(0,0,-2), new Vector3(2,0,0), new Vector3(0,0,2) },
            new[] { "attacker", "attacker", "attacker" }),
        new DummyLayout("Aerial Recovery: launcher", new[] { new Vector3(0,0,-2) }, new[] { "attacker" }, Launches: true),
        new DummyLayout("automatic waves of three attackers", System.Array.Empty<Vector3>(), AutomaticWaves: true),
    };

    public const int Fixture120LayoutIndex = 5;
    public const int Fixture250LayoutIndex = 6;
    public const int CloseLayoutIndex = 7;
    public const int FarLayoutIndex = 8;
    public const int CrowdLayoutIndex = 9;
    public const int ElevatedLayoutIndex = 10;
    public const int LaunchLayoutIndex = 11;
    public const int HeightsLayoutIndex = 12;
    public const int AirGroupLayoutIndex = 13;
    public const int FirstEnemyBehaviorLayout = 14;

    public static readonly int[] Milestone3LayoutIndices = { CloseLayoutIndex, FarLayoutIndex, CrowdLayoutIndex };

    public static readonly int[] Milestone4LayoutIndices = { ElevatedLayoutIndex, LaunchLayoutIndex, HeightsLayoutIndex, AirGroupLayoutIndex };

    /// <summary>Layout positions above this height make a hovering Lab flyer (MovementController.HoverHeight).</summary>
    private const float HoverThreshold = 0.05f;
    private const float WalkInStartZ = 6.0f;
    private const float WalkInTriggerZ = 0.1f;

    public override void _Ready()
    {
        if (World == null || PlayerOne?.Pawn == null)
        {
            GD.PushError("[CombatLab] World or PlayerOne/Pawn is not assigned in the scene.");
            return;
        }

        // Explicit registration: the player pawn first (stable ID A1), then dummies in scene order.
        World.RegisterActor(PlayerOne.Pawn);
        if (WalkInEnabled)
        {
            _layoutIndex = Layouts.Count - 1;
            CombatActor player = PlayerOne.Pawn;
            player.SpawnTransform = new Transform3D(player.SpawnTransform.Basis, new Vector3(0, 0, WalkInStartZ));
            player.Movement?.TeleportTo(player.SpawnTransform);
            ArmWalkIn();
        }
        else
        {
            BuildFixtures();
        }

        World.RegisterPlayer(PlayerOne);
        _authoredRulesPath = World.Rules?.ResourcePath;
        Feedback?.ConnectWorld(World);
        if (Feedback != null && DebugUi != null)
        {
            _feedbackPanel = new CombatFeedbackPanel();
            DebugUi.AddChild(_feedbackPanel);
            _feedbackPanel.Initialize(Feedback, World, UpdateLabStatus, LoadSavedFeedback);
        }

        if (Spawner != null && DebugUi != null)
        {
            // Fixture changes run first so the spawner sees the current arena at its boundary.
            World.TickCompleted += UpdateEncounter;
            World.ResetCompleted += RestoreFixtures;
            Spawner.ConnectWorld(World, PlayerOne.Pawn);
            _spawnerPanel = new EnemySpawnerPanel();
            DebugUi.AddChild(_spawnerPanel);
            _spawnerPanel.Initialize(Spawner, () => _usingEncounter = true, LoadSavedSpawner);
            _enemyPanel = new EnemyBehaviorPanel();
            DebugUi.AddChild(_enemyPanel);
            _enemyPanel.Initialize(World, Spawner.Catalog, ApplyLayout, LoadSavedBehavior);
        }

        if (PlayerOne.Pawn.Combo != null && DebugUi != null)
        {
            _loadoutPanel = new AbilityLoadoutPanel();
            DebugUi.AddChild(_loadoutPanel);
            _loadoutPanel.Initialize(PlayerOne.Pawn.Combo, ApplyLayout, UpdateLabStatus, PlayerOne.Pawn.Abilities);
        }

        if (DebugUi != null)
        {
            // Aerial combat panel (key G, Milestone 4): fixtures and live aerial values.
            _aerialPanel = new AerialTuningPanel { Name = "AerialTuningPanel" };
            DebugUi.AddChild(_aerialPanel);
            _aerialPanel.Initialize(World, ApplyLayout, LoadSavedAerial);
            if (PlayerOne.Pawn is { } pawn)
            {
                _defensePanel = new DefensePanel();
                DebugUi.AddChild(_defensePanel);
                _defensePanel.Initialize(pawn, ApplyLayout, LoadSavedAerial);
            }
        }

        if (DebugUi != null)
        {
            // Ability readout (key H): on by default, independent of the F1 overlay.
            _abilityReadout = new AbilityReadout { Name = "AbilityReadout" };
            DebugUi.AddChild(_abilityReadout);
            _abilityReadout.Initialize(World, PlayerOne);
        }

        if (PlayerOne.DeviceInput != null)
        {
            PlayerOne.DeviceInput.IgnoreMousePressAt = position =>
                (_feedbackPanel is { Visible: true } && _feedbackPanel.GetGlobalRect().HasPoint(position))
                || (_loadoutPanel is { Visible: true } && _loadoutPanel.GetGlobalRect().HasPoint(position))
                || (_aerialPanel is { Visible: true } && _aerialPanel.GetGlobalRect().HasPoint(position))
                || (_spawnerPanel is { Visible: true } && _spawnerPanel.GetGlobalRect().HasPoint(position))
                || (_enemyPanel is { Visible: true } && _enemyPanel.GetGlobalRect().HasPoint(position));
        }
        if (Overlay != null)
        {
            Overlay.World = World;
            Overlay.Player = PlayerOne;
        }

        if (InputMonitor != null)
        {
            InputMonitor.World = World;
            InputMonitor.Player = PlayerOne;
        }

        if (Hitboxes != null)
        {
            Hitboxes.World = World;
            Hitboxes.Visible = false;
        }

        if (Ranges != null)
        {
            Ranges.World = World;
            Ranges.Player = PlayerOne;
            Ranges.Visible = false;
        }

        if (PlayerOne.DeviceInput != null)
        {
            GD.Print($"[CombatLab] Player 1 input: {PlayerOne.DeviceInput.Describe()}; joypads connected: {Godot.Input.GetConnectedJoypads().Count}");
        }

        UpdateLabStatus();
    }

    /// <summary>Moves the dummies to a layout and resets the arena on the next physics frame.</summary>
    public void ApplyLayout(int index)
    {
        if (World == null)
        {
            return;
        }

        _layoutIndex = ((index % Layouts.Count) + Layouts.Count) % Layouts.Count;
        _usingEncounter = false;
        DummyLayout layout = Layouts[_layoutIndex];
        _rebuildFixtures = layout.EnemyTypes != null || _dummies.Any(dummy => dummy.Brain != null)
            || (layout.Positions.Length > 0 && _dummies.Count != layout.Positions.Length);
        for (int dummyIndex = 0; dummyIndex < _dummies.Count && dummyIndex < layout.Positions.Length; dummyIndex++)
        {
            _dummies[dummyIndex].SpawnTransform = LayoutTransform(layout.Positions[dummyIndex]);
            SetHover(_dummies[dummyIndex], layout.Positions[dummyIndex]);
        }

        World.Trace.Add(World.WorldTick, ActorId.None, TraceCategory.Lab, $"layout: {layout.Name}");
        World.RequestReset();
        UpdateLabStatus();
    }

    private void ArmWalkIn()
    {
        _waitingForWalkIn = true;
        if (Spawner != null)
        {
            Spawner.PlacementEnabled = false;
        }
    }

    private void RetireFixtures()
    {
        foreach (CombatActor dummy in _dummies)
        {
            World!.RemoveEnemy(dummy);
        }

        _dummies.Clear();
    }

    private void UpdateEncounter(int tick)
    {
        if (_usingEncounter && _dummies.Count != 0)
        {
            RetireFixtures();
            UpdateLabStatus();
        }

        if (!_waitingForWalkIn || PlayerOne?.Pawn is not { } pawn || pawn.GlobalPosition.Z > WalkInTriggerZ)
        {
            return;
        }

        _waitingForWalkIn = false;
        if (Spawner != null)
        {
            Spawner.PlacementEnabled = true;
        }

        if (!_usingEncounter)
        {
            if (Layouts[_layoutIndex].AutomaticWaves && Spawner != null && _spawnerPanel != null)
            {
                StartAutomaticWaves();
            }
            else
            {
                BuildFixtures();
            }
        }

        UpdateLabStatus();
    }

    private void RestoreFixtures()
    {
        if (WalkInEnabled)
        {
            ArmWalkIn();
            RetireFixtures();
        }

        if (_usingEncounter)
        {
            return;
        }

        Spawner?.ClearAtBoundary();
        if (_rebuildFixtures)
        {
            RetireFixtures();
            _rebuildFixtures = false;
        }

        if (!_waitingForWalkIn && _dummies.Count == 0)
        {
            if (Layouts[_layoutIndex].AutomaticWaves && Spawner != null && _spawnerPanel != null)
            {
                // ResetCompleted clears queued spawns later in this boundary. Start on the next tick instead.
                _waitingForWalkIn = true;
            }
            else
            {
                BuildFixtures();
            }
        }

        UpdateLabStatus();
    }

    private void StartAutomaticWaves()
    {
        _usingEncounter = true;
        EnemySpawnSettings settings = _spawnerPanel!.SelectAutomaticWaves();
        Spawner!.RequestRestart(settings);
    }

    private void BuildFixtures()
    {
        if (DummiesRoot == null || FixtureDummyScene == null)
        {
            return;
        }

        DummyLayout layout = Layouts[_layoutIndex];
        for (int index = 0; index < layout.Positions.Length; index++)
        {
            Vector3 position = layout.Positions[index];
            EnemySpawnType? type = layout.EnemyTypes is { } keys
                ? Spawner?.Catalog.FirstOrDefault(entry => entry.Key == keys[index]) : null;
            CombatActor? dummy = type?.InstantiateActor() ?? FixtureDummyScene.Instantiate<CombatActor>();
            if (type == null)
            {
                dummy.DisplayName = $"Dummy {(char)('A' + index)}";
            }

            if (dummy.Brain != null) dummy.Brain.LaunchingFixture = layout.Launches;
            dummy.Transform = DummiesRoot.GlobalTransform.AffineInverse() * LayoutTransform(position);
            DummiesRoot.AddChild(dummy, forceReadableName: true);
            SetHover(dummy, position);
            World!.RegisterActor(dummy);
            _dummies.Add(dummy);
        }
    }

    /// <summary>A layout position off the floor makes a stationary flyer at that height (Milestone 4 fixtures).</summary>
    private static void SetHover(CombatActor dummy, Vector3 position)
    {
        if (dummy.Movement != null)
        {
            dummy.Movement.HoverHeight = position.Y > HoverThreshold ? position.Y : null;
        }
    }

    /// <summary>A dummy at a layout position, turned to face the player spawn so its front is readable.</summary>
    private static Transform3D LayoutTransform(Vector3 position)
    {
        Vector2 toOrigin = AngleMath.ToPlanar(-position);
        float yaw = toOrigin.LengthSquared() > 1e-6f ? AngleMath.YawFromDirection(toOrigin) : 0.0f;
        return new Transform3D(new Basis(Vector3.Up, yaw), position);
    }

    public override void _UnhandledInput(InputEvent inputEvent)
    {
        if (World == null)
        {
            return;
        }

        if (inputEvent is InputEventKey { Pressed: true, Echo: false } key)
        {
            HandleLabKey(key.PhysicalKeycode);
            return;
        }

        if (inputEvent.IsActionPressed(InputActionNames.LabReset))
        {
            World.RequestReset();
        }
        else if (inputEvent.IsActionPressed(InputActionNames.LabPause))
        {
            TogglePause();
        }
        else if (inputEvent.IsActionPressed(InputActionNames.LabStep))
        {
            StepOneTick();
        }
        else if (inputEvent.IsActionPressed(InputActionNames.LabSlowMotion))
        {
            CycleSlowMotion();
        }
        else if (inputEvent.IsActionPressed(InputActionNames.LabDefeatTarget))
        {
            DefeatCurrentTarget();
        }
    }

    private void HandleLabKey(Key key)
    {
        switch (key)
        {
            case Key.F1:
                Overlay?.CycleMode();
                break;
            case Key.F2:
                if (Ranges != null)
                {
                    Ranges.Visible = !Ranges.Visible;
                }

                break;
            case Key.F3:
                ApplyLayout(_layoutIndex + 1);
                break;
            case Key.F4:
                ReloadTuningData();
                break;
            case Key.F5:
                World!.RequestReset();
                break;
            case Key.F6:
                TogglePause();
                break;
            case Key.F7:
                StepOneTick();
                break;
            case Key.F8:
                _lastExportPath = DiagnosticExporter.Export(World!, Layouts[_layoutIndex].Name);
                UpdateLabStatus();
                break;
            case Key.F9:
                CycleSlowMotion();
                break;
            case Key.F10:
                CycleFrameRateMode();
                break;
            case Key.F11:
                if (PlayerOne?.CameraRig != null)
                {
                    PlayerOne.CameraRig.AutoSwingBehind = !PlayerOne.CameraRig.AutoSwingBehind;
                }

                break;
            case Key.F12:
                InputMonitor?.Toggle();
                break;
            case Key.H:
                _abilityReadout?.Toggle();
                break;
            case Key.V:
                if (_defensePanel != null)
                {
                    _defensePanel.Visible = !_defensePanel.Visible;
                    if (_defensePanel.Visible) HideRightPanels(_defensePanel);
                }
                break;
            case Key.G:
                if (_aerialPanel != null)
                {
                    _aerialPanel.Visible = !_aerialPanel.Visible;
                    if (_aerialPanel.Visible)
                    {
                        HideRightPanels(except: _aerialPanel);
                    }
                }

                break;
            case Key.Delete:
                DefeatCurrentTarget();
                break;
            case Key.Key1:
                if (Hitboxes != null)
                {
                    Hitboxes.Visible = !Hitboxes.Visible;
                }

                break;
            case Key.Key2:
                ToggleComboMaster();
                break;
            case Key.Key3:
                ToggleRules(hitstop: true);
                break;
            case Key.Key4:
                ToggleRules(hitstop: false);
                break;
            case Key.Key5:
                RestoreAttributes();
                break;
            case Key.Key6:
                _feedbackPanel?.ToggleMaster();
                break;
            case Key.Key7:
                if (_feedbackPanel != null)
                {
                    _feedbackPanel.Visible = !_feedbackPanel.Visible;
                    if (_feedbackPanel.Visible)
                    {
                        _loadoutPanel?.Hide();
                        _spawnerPanel?.Hide();
                        _enemyPanel?.Hide();
                        _aerialPanel?.Hide();
                        _defensePanel?.Hide();
                    }
                }
                break;
            case Key.Key8:
                if (_spawnerPanel != null)
                {
                    _spawnerPanel.Visible = !_spawnerPanel.Visible;
                    if (_spawnerPanel.Visible)
                    {
                        _loadoutPanel?.Hide();
                        _feedbackPanel?.Hide();
                        _enemyPanel?.Hide();
                        _aerialPanel?.Hide();
                        _defensePanel?.Hide();
                    }
                }
                break;
            case Key.Key0:
                if (_loadoutPanel != null)
                {
                    _loadoutPanel.Visible = !_loadoutPanel.Visible;
                    if (_loadoutPanel.Visible)
                    {
                        _loadoutPanel.Refresh();
                        _feedbackPanel?.Hide();
                        _spawnerPanel?.Hide();
                        _enemyPanel?.Hide();
                        _aerialPanel?.Hide();
                        _defensePanel?.Hide();
                    }
                }

                break;
            case Key.Key9:
                if (_enemyPanel != null)
                {
                    _enemyPanel.Visible = !_enemyPanel.Visible;
                    if (_enemyPanel.Visible)
                    {
                        _loadoutPanel?.Hide();
                        _feedbackPanel?.Hide();
                        _spawnerPanel?.Hide();
                        _aerialPanel?.Hide();
                        _defensePanel?.Hide();
                    }
                }
                break;
        }

        UpdateLabStatus();
    }

    /// <summary>Lab: shows the combo abilities panel (key 0) and hides the other panels.</summary>
    private void HideRightPanels(Control except)
    {
        foreach (Control? panel in new Control?[] { _feedbackPanel, _spawnerPanel, _enemyPanel, _loadoutPanel, _aerialPanel, _defensePanel })
        {
            if (panel != null && panel != except)
            {
                panel.Hide();
            }
        }
    }

    /// <summary>The aerial combat panel (key G), for tests and screenshots.</summary>
    public AerialTuningPanel? AerialPanel => _aerialPanel;

    public void ShowAerialPanel()
    {
        if (_aerialPanel == null)
        {
            return;
        }

        HideRightPanels(except: _aerialPanel);
        _aerialPanel.Show();
    }

    /// <summary>The on-screen ability readout (key H), for tests and screenshots.</summary>
    public AbilityReadout? AbilityReadout => _abilityReadout;

    public void ShowLoadoutPanel()
    {
        if (_loadoutPanel == null)
        {
            return;
        }

        _loadoutPanel.Refresh();
        _loadoutPanel.Show();
        HideRightPanels(except: _loadoutPanel);
    }

    /// <summary>Closes every right-side Lab panel (screenshots).</summary>
    public void HideLabPanels()
    {
        foreach (Control? panel in new Control?[] { _feedbackPanel, _spawnerPanel, _enemyPanel, _loadoutPanel, _aerialPanel, _defensePanel })
        {
            panel?.Hide();
        }
    }

    /// <summary>Lab: Combo Master on/off for player 1 (whiffs advance the count). Applies to the next press.</summary>
    public void ToggleComboMaster()
    {
        ComboComponent? combo = PlayerOne?.Pawn?.Combo;
        if (combo == null || World == null)
        {
            return;
        }

        combo.ComboMaster = !combo.ComboMaster;
        _loadoutPanel?.Refresh();
        World.Trace.Add(World.WorldTick, PlayerOne!.Pawn!.Id, TraceCategory.Lab, $"Combo Master {(combo.ComboMaster ? "on" : "off")}");
    }

    /// <summary>Lab: toggles hitstop (key 3) or "targets cannot die" (key 4) on a copy of the rules.</summary>
    public void ToggleRules(bool hitstop)
    {
        if (World == null)
        {
            return;
        }

        CombatRules current = World.Resolver.Rules;
        World.SetRules(hitstop
            ? current.CopyWith(hitstop: !current.HitstopEnabled)
            : current.CopyWith(cannotDie: !current.TargetsCannotDie));
        _feedbackPanel?.SyncHitstop();
    }

    /// <summary>Lab: refill HP and MP of every actor that is still standing (reset revives defeated ones).</summary>
    public void RestoreAttributes()
    {
        if (World == null)
        {
            return;
        }

        foreach (CombatActor actor in World.Actors)
        {
            if (!actor.IsDefeated)
            {
                actor.Abilities?.Attributes.RestoreAll();
            }
        }

        World.Trace.Add(World.WorldTick, ActorId.None, TraceCategory.Lab, "HP/MP restored (F5 reset revives defeated targets)");
    }

    private void TogglePause()
    {
        World!.SetPaused(!World.IsPaused);
        UpdateLabStatus();
    }

    private void StepOneTick()
    {
        if (!World!.IsPaused)
        {
            World.SetPaused(true);
        }

        World.RequestSingleStep();
        UpdateLabStatus();
    }

    private void CycleSlowMotion()
    {
        _slowMotionIndex = (_slowMotionIndex + 1) % SlowMotionSteps.Length;
        World!.SetSlowMotion(SlowMotionSteps[_slowMotionIndex]);
        UpdateLabStatus();
    }

    private void CycleFrameRateMode()
    {
        _frameRateIndex = (_frameRateIndex + 1) % FrameRateModes.Length;
        (string _, bool vsync, int maxFps) = FrameRateModes[_frameRateIndex];
        DisplayServer.WindowSetVsyncMode(vsync ? DisplayServer.VSyncMode.Enabled : DisplayServer.VSyncMode.Disabled);
        Engine.MaxFps = maxFps;
        UpdateLabStatus();
    }

    /// <summary>Lab stand-in for a kill: tests target invalidation. Reset restores it.</summary>
    private void DefeatCurrentTarget()
    {
        TargetingController? targeting = PlayerOne?.Pawn?.Targeting;
        if (World == null || targeting == null || !targeting.PrimaryTarget.IsValid)
        {
            return;
        }

        CombatActor? target = World.FindActor(targeting.PrimaryTarget);
        if (target?.Targetable == null)
        {
            return;
        }

        target.Defeat(World.WorldTick, "defeated in the lab (reset to restore)");
    }

    /// <summary>
    /// F4: re-reads the tuning resources from disk (edit and save them in the Godot editor while
    /// the game runs). New values apply to future ticks and future activations only.
    /// </summary>
    private void ReloadTuningData()
    {
        CombatActor? pawn = PlayerOne?.Pawn;
        if (pawn == null || World == null)
        {
            return;
        }

        var reloaded = new List<string>();
        if (pawn.Movement?.Parameters is { ResourcePath: { Length: > 0 } movementPath }
            && Reload<MovementParameters>(movementPath) is { } movement)
        {
            pawn.Movement.ReloadParameters(movement);
            reloaded.Add("movement");
        }

        if (pawn.Targeting?.Settings is { ResourcePath: { Length: > 0 } targetingPath }
            && Reload<TargetingSettings>(targetingPath) is { } targeting)
        {
            pawn.Targeting.ReloadSettings(targeting);
            reloaded.Add("targeting");
        }

        if (PlayerOne?.CameraRig is { Parameters.ResourcePath: { Length: > 0 } cameraPath } rig
            && Reload<CameraParameters>(cameraPath) is { } camera)
        {
            rig.Parameters = camera;
            rig.Model?.ReplaceParameters(camera);
            reloaded.Add("camera");
        }

        if (pawn.Combo?.Table is { ResourcePath: { Length: > 0 } tablePath } && Reload<ComboTable>(tablePath) is { } table)
        {
            pawn.Combo.ReplaceTable(table);
            reloaded.Add("combo table");
        }

        if (_authoredRulesPath is { Length: > 0 } rulesPath && Reload<CombatRules>(rulesPath) is { } rules)
        {
            if (_feedbackPanel != null)
            {
                _feedbackPanel.ReloadCombatRules(rules);
            }
            else
            {
                World.SetRules(rules);
            }
            reloaded.Add("combat rules");
        }

        if (pawn.Abilities != null)
        {
            foreach (StringName id in new List<StringName>(pawn.Abilities.GrantedAbilityIds))
            {
                AbilityDefinition? current = pawn.Abilities.GetGrantedDefinition(id);
                if (current is { ResourcePath: { Length: > 0 } abilityPath } && Reload<AbilityDefinition>(abilityPath) is { } ability)
                {
                    pawn.Abilities.ReplaceGrantedDefinition(ability);
                    reloaded.Add(id.ToString());
                }
            }
        }

        World.Trace.Add(World.WorldTick, pawn.Id, TraceCategory.Lab, $"reloaded tuning: {string.Join(", ", reloaded)}");
    }

    private static T? Reload<T>(string path) where T : Resource
    {
        return ResourceLoader.Load<T>(path, null, ResourceLoader.CacheMode.Replace);
    }

    private void UpdateLabStatus()
    {
        if (Overlay == null || World == null)
        {
            return;
        }

        string export = string.IsNullOrEmpty(_lastExportPath) ? string.Empty : $" | last export {_lastExportPath}";
        CombatRules rules = World.Resolver.Rules;
        bool comboMaster = PlayerOne?.Pawn?.Combo?.ComboMaster ?? false;
        string loadout = PlayerOne?.Pawn?.Combo?.Loadout.Describe() ?? "none";
        if (PlayerOne?.Pawn?.Combo?.IsolatedAbility is { } isolated)
        {
            loadout += $" | ISOLATION TEST: {isolated}";
        }
        string layout = _usingEncounter ? "spawner encounter" : Layouts[_layoutIndex].Name;
        if (_waitingForWalkIn)
        {
            layout += " | walk forward to spawn";
        }

        Overlay.WalkInPending = _waitingForWalkIn;
        Overlay.LabStatus = $"layout: {layout} | frame mode: {FrameRateModes[_frameRateIndex].Label}{export}\n"
            + $"combat: hitstop {(rules.HitstopEnabled ? "ON" : "off")} | Combo Master {(comboMaster ? "ON" : "off")} | targets {(rules.TargetsCannotDie ? "cannot die" : "can die")} | buffer {rules.AttackBufferTicks} ticks\n"
            + $"abilities: {loadout} [0 panel]\n"
            + $"feedback {(Feedback?.Settings.Enabled == true ? "ON" : "off")} [6 toggle, 7 settings] | 8 spawner | 9 enemy AI | 0 combo abilities | G aerial + Upper Slash | V defense";
    }
}

/// <summary>Named positions for the three lab dummies.</summary>
public sealed record DummyLayout(string Name, Vector3[] Positions, string[]? EnemyTypes = null, bool AutomaticWaves = false, bool Launches = false);
