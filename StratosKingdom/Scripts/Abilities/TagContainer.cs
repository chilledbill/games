using System.Collections.Generic;
using System.Linq;
using Godot;

namespace StratosKingdom.Abilities;

/// <summary>Who owns a tag grant. Only the owner may release it.</summary>
public readonly record struct TagOwner(string Kind, int Id)
{
    public static readonly TagOwner Movement = new("Movement", 0);
    public static readonly TagOwner Attributes = new("Attributes", 0);

    public static TagOwner Execution(ExecutionId id) => new("Execution", id.Value);

    public override string ToString() => Id == 0 ? Kind : $"{Kind}:{Id}";
}

/// <summary>Handle returned by <see cref="TagContainer.Grant"/>; releasing it removes exactly that grant.</summary>
public readonly record struct TagGrantHandle(int Value, StringName Tag, TagOwner Owner);

/// <summary>
/// Per-actor tag grants (GAS-Lite §4). Multiple grants of the same tag coexist; a tag is
/// present while at least one grant exists. Each grant records its owner so an ending
/// execution releases only its own tags.
/// </summary>
public sealed class TagContainer
{
    private readonly List<TagGrantHandle> _grants = new();
    private int _nextHandle = 1;

    public int GrantCount => _grants.Count;

    public TagGrantHandle Grant(StringName tag, TagOwner owner)
    {
        var handle = new TagGrantHandle(_nextHandle++, tag, owner);
        _grants.Add(handle);
        return handle;
    }

    /// <summary>Removes one grant. Returns false if it was already released.</summary>
    public bool Release(TagGrantHandle handle)
    {
        return _grants.Remove(handle);
    }

    /// <summary>Removes every grant of one owner (cleanup on interruption, reset).</summary>
    public int ReleaseAllOwnedBy(TagOwner owner)
    {
        return _grants.RemoveAll(grant => grant.Owner == owner);
    }

    public bool Has(StringName tag)
    {
        foreach (TagGrantHandle grant in _grants)
        {
            if (grant.Tag == tag)
            {
                return true;
            }
        }

        return false;
    }

    /// <summary>
    /// Keeps exactly one grant of <paramref name="tag"/> by <paramref name="owner"/> when
    /// <paramref name="present"/>, none otherwise. Used for derived physical tags.
    /// </summary>
    public void SetOwnedTag(StringName tag, TagOwner owner, bool present)
    {
        bool alreadyGranted = _grants.Any(grant => grant.Tag == tag && grant.Owner == owner);
        if (present && !alreadyGranted)
        {
            Grant(tag, owner);
        }
        else if (!present && alreadyGranted)
        {
            _grants.RemoveAll(grant => grant.Tag == tag && grant.Owner == owner);
        }
    }

    public IReadOnlyList<TagGrantHandle> AllGrants => _grants;

    public void Clear()
    {
        _grants.Clear();
    }

    public string Describe()
    {
        if (_grants.Count == 0)
        {
            return "(none)";
        }

        return string.Join(", ", _grants.Select(grant => $"{grant.Tag}[{grant.Owner}]"));
    }
}
