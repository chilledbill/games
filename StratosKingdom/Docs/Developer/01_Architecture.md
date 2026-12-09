# Architecture

A player is a scene instance with components. Open `Scenes/Characters/Player.tscn` and follow the exported node references on its CombatActor root. A scene reference wires two instances together. A Resource reference usually points to data that several instances can share.

| Owner | What it owns | Where your change belongs |
|---|---|---|
| `Scripts/Core/PlayerContext.cs` | One player's input source, pawn and camera | Route a device or sample intent here. Keep pawn state on the pawn. |
| `Scripts/Combat/ComboComponent.cs` | Per-actor loadout, combo state and requests | Assemble selection inputs and explain why a move was requested. Pure row rules live in ComboResolver. |
| `Scripts/Abilities/AbilitySystemComponent.cs` | Grants, activation, active execution and cleanup | Use RequestAbility for an action and EndExecution for cleanup. This makes interruption release exactly the tags owned by that execution. |
| `Scripts/Characters/MovementController.cs` | Facing and physical movement | Submit motion from the ability. The movement phase combines it with locomotion before collision. |
| `Scripts/Combat/CombatResolver.cs` | Ordered contacts, ledger checks, damage and reaction requests | Change hit rules here. Damage must agree across multiple overlapping volumes. |
| `Scripts/Core/CombatWorld.cs` | Tick order, actors and world boundaries | Register or retire actors at a boundary so contact resolution sees a stable actor list. |
| `Scripts/Presentation/ActorPresenter.cs` | Visible pose and impact response | Animate the visual children. Physics and targeting read the simulated actor. |

**Follow one lifetime.** A grant references an AbilityDefinition. When the ASC accepts a request, AbilitySnapshot captures the definition for an AbilityExecution. Changing a default affects a subsequent activation. Store a swing's hit history, counters and local clock on runtime objects. Mutating the shared .tres would allow one actor's changes to leak into another.

**Reviewing a proposed change.** Ask who owns the value, when it can change, and who reads it next. For example, moving a defeated enemy directly from a hit callback can invalidate another contact already collected this tick. Queue its retirement through EnemySpawner. See [combat flow](02_Combat_Flow.md) for the ordering contract.
