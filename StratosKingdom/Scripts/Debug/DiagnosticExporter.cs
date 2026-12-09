using System;
using Godot;
using StratosKingdom.Characters;
using StratosKingdom.Core;
using StratosKingdom.InputSystem;

namespace StratosKingdom.Debug;

/// <summary>
/// Writes a bounded diagnostic snapshot (GAS-Lite §6, Runtime v0.2 §7) to
/// user://diagnostics/: build and engine info, world clock, actor states, tuning values in use,
/// recent input edges and the recent trace. Enough to reproduce and explain a bug report.
/// </summary>
public static class DiagnosticExporter
{
    public const string ProjectRevision = "Milestone 1 (movement, camera, targeting)";

    public static string Export(CombatWorld world, string scenarioName)
    {
        var root = new Godot.Collections.Dictionary
        {
            ["project"] = "StratosKingdom",
            ["revision"] = ProjectRevision,
            ["engine"] = Engine.GetVersionInfo()["string"],
            ["dotnet"] = System.Environment.Version.ToString(),
            ["os"] = OS.GetName(),
            ["scenario"] = scenarioName,
            ["exported_at"] = Time.GetDatetimeStringFromSystem(),
            ["world_tick"] = world.WorldTick,
            ["paused"] = world.IsPaused,
            ["slow_motion"] = world.SlowMotionFactor,
            ["render_fps"] = Engine.GetFramesPerSecond(),
            ["max_fps"] = Engine.MaxFps,
            ["last_tick_ms"] = world.LastTickMilliseconds,
        };

        var actors = new Godot.Collections.Array();
        foreach (CombatActor actor in world.Actors)
        {
            Godot.Collections.Dictionary state = actor.GetDebugState();
            if (actor.Movement?.Parameters != null)
            {
                state["movement_parameters"] = ResourceToDictionary(actor.Movement.Parameters);
            }

            if (actor.Targeting?.Settings != null)
            {
                state["targeting_settings"] = ResourceToDictionary(actor.Targeting.Settings);
            }

            actors.Add(state);
        }

        root["actors"] = actors;

        var players = new Godot.Collections.Array();
        foreach (PlayerContext player in world.Players)
        {
            var inputs = new Godot.Collections.Array();
            foreach ((int tick, InputFrame frame) in player.InputHistory)
            {
                if (frame.AnyButtonPressed || frame.Jump.Released)
                {
                    inputs.Add($"tick={tick} move={frame.MoveStick} attack={frame.Attack} jump={frame.Jump} action={frame.Action} lock={frame.LockOn}");
                }
            }

            players.Add(new Godot.Collections.Dictionary
            {
                ["player_index"] = player.PlayerIndex,
                ["pawn"] = player.Pawn?.Id.ToString() ?? "none",
                ["input_source"] = player.CommandSourceDescription,
                ["recent_input_edges"] = inputs,
                ["camera"] = player.CameraRig?.Model == null
                    ? "none"
                    : $"yaw={Mathf.RadToDeg(player.CameraRig.Model.Yaw):0.0} dist={player.CameraRig.Model.Distance:0.00} lock={player.CameraRig.Model.IsLockFraming}",
            });
        }

        root["players"] = players;

        var trace = new Godot.Collections.Array();
        foreach (TraceEntry entry in world.Trace.Recent(400))
        {
            trace.Add(entry.ToString());
        }

        root["trace"] = trace;

        DirAccess.MakeDirRecursiveAbsolute("user://diagnostics");
        string fileName = $"user://diagnostics/diag_{Time.GetDatetimeStringFromSystem().Replace(":", "-")}_t{world.WorldTick}.json";
        using FileAccess? file = FileAccess.Open(fileName, FileAccess.ModeFlags.Write);
        if (file == null)
        {
            GD.PushError($"[Diagnostics] Could not write {fileName}: {FileAccess.GetOpenError()}");
            return string.Empty;
        }

        file.StoreString(Json.Stringify(root, "  "));
        string absolutePath = ProjectSettings.GlobalizePath(fileName);
        GD.Print($"[Diagnostics] Exported {absolutePath}");
        return absolutePath;
    }

    private static Godot.Collections.Dictionary ResourceToDictionary(Resource resource)
    {
        var result = new Godot.Collections.Dictionary { ["resource_path"] = resource.ResourcePath };
        foreach (Godot.Collections.Dictionary property in resource.GetPropertyList())
        {
            var usage = (PropertyUsageFlags)(int)property["usage"];
            if ((usage & PropertyUsageFlags.ScriptVariable) == 0)
            {
                continue;
            }

            string name = (string)property["name"];
            result[name] = resource.Get(name);
        }

        return result;
    }
}
