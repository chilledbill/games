using System;
using Godot;

namespace StratosKingdom.Abilities;

/// <summary>
/// Authoritative HP and MP for one actor (GAS-Lite §4). Values are clamped; every change
/// reports old and new values. The ASC and the CombatResolver request mutations; nothing else
/// writes these.
/// </summary>
public sealed class AttributeSet
{
    public int MaxHp { get; private set; } = 100;

    public int Hp { get; private set; } = 100;

    public int MaxMp { get; private set; } = 100;

    public int Mp { get; private set; } = 100;

    /// <summary>Fixed stats (no progression in the lab): read by the damage calculator.</summary>
    public int Strength { get; private set; } = 10;

    public int Magic { get; private set; } = 10;

    public int Defense { get; private set; }

    /// <summary>Raised after HP changes: (old, new).</summary>
    public event Action<int, int>? HpChanged;

    /// <summary>Raised after MP changes: (old, new).</summary>
    public event Action<int, int>? MpChanged;

    public bool IsDepleted => Hp <= 0;

    public void ApplyProfile(AttributeProfile? profile)
    {
        MaxHp = Math.Max(1, profile?.MaxHp ?? 100);
        MaxMp = Math.Max(0, profile?.MaxMp ?? 100);
        Strength = Math.Max(0, profile?.Strength ?? 10);
        Magic = Math.Max(0, profile?.Magic ?? 10);
        Defense = Math.Max(0, profile?.Defense ?? 0);
        RestoreAll();
    }

    public void RestoreAll()
    {
        SetHp(MaxHp);
        SetMp(MaxMp);
    }

    /// <summary>Lab enemy tuning keeps the current health fraction and never defeats or revives an actor.</summary>
    internal void RetuneMaxHp(int maxHp)
    {
        float fraction = Hp / (float)MaxHp;
        MaxHp = Math.Max(1, maxHp);
        SetHp(Hp == 0 ? 0 : Math.Max(1, Mathf.RoundToInt(fraction * MaxHp)));
    }

    public void SetHp(int value)
    {
        int old = Hp;
        Hp = Math.Clamp(value, 0, MaxHp);
        if (old != Hp)
        {
            HpChanged?.Invoke(old, Hp);
        }
    }

    public void SetMp(int value)
    {
        int old = Mp;
        Mp = Math.Clamp(value, 0, MaxMp);
        if (old != Mp)
        {
            MpChanged?.Invoke(old, Mp);
        }
    }
}
