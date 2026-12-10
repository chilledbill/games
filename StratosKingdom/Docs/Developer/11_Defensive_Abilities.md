# Defensive abilities

## What the buttons select

Read the rows from top to bottom for the button being pressed. Every route still asks the ASC for permission. Facing is camera-relative stick direction at activation, or the actor's current facing for neutral ground movement.

| Button and situation | Request |
|---|---|
| Square during an eligible ground combo | Upper Slash. An early press waits in the existing action buffer. |
| Square in the air | Aerial Dodge after a button jump, once per airtime. A neutral stick gives vertical movement only. |
| Neutral Square on the ground, Guard equipped | Guard. |
| Ground Square with a direction, or neutral without Guard | First equipped of Dodge Roll, Quick Run, Guard. Neutral roll or dash travels along facing. |
| Square held continuously through local tick 10 of a roll | Enter Quick Run if equipped. Releasing and tapping again loses this follow-up. |
| Square released during Quick Run | Stop traveling and play the remaining release recovery. Holding reaches the authored travel limit. |
| Attack during Guard Recoil | Counterguard if equipped. An early press during recoil waits in the attack buffer until the counter window opens. |
| Jump during airborne Hit Launch | Aerial Recovery if equipped and the reaction's Recovery window is open. |

A missed guard grants no recoil. Normal attacks, flinch, launch and other committed actions retain their authored cancellation rules. The shield and immunity only exist on the active execution. A later landing, hit, defeat or reset goes through ASC cleanup.

## Edit a move

Open `Data/Abilities/guard.tres` in Godot. Duration is the whole timeline. The Guard window defaults to [2,14), so local tick 2 is the first protected tick and 14 is the first recovery tick. Try changing the end to 18. Open V in the Lab and select the front attacker. F12 reports guard eligibility and the current execution. A cyan burst and metallic ring identify interception. Saved V settings override authored defaults for the edited fields. The Reset button beside a field reads its authored value. Save again to keep it.

Roll distance is in meters. Duration minus recovery gives moving ticks. A wall truncates each submitted step. For a longer invulnerability period, edit the Invulnerable window independently of travel distance. To change the launched-state recovery opportunity, select **Hit Launch** in V. For Counterguard's damage or radial path, edit the HitDefinition inside `counterguard.tres`.

## Add a defensive action

1. Duplicate a suitable resource in `Data/Abilities`, give it a unique ID and display name, and add it to the player's ASC InitialGrants in `Scenes/Characters/Player.tscn`. Add the ID to the starting loadout to equip it by default.
2. For a directional movement variant, reuse DefensiveMotion and set distance, rise, duration and windows. For a new permission or follow-up, add the route in PlayerActionRouter and its eligibility check in AbilitySystemComponent. Append serialized enum values to preserve existing resources.
3. Add its ID to DefensePanel and its procedural pose to ActorPresenter. New sword attacks also need their own SwordMotionKind and SwordPoseLibrary entry. The ASC supplies selection information to the existing readout.
4. Add a real-scene regression alongside `Tests/Integration/DefenseTests.cs`. Exercise the first and last eligible ticks, an invalid input and forced interruption. Use V to repeat the case manually.

The Lab edits a per-player copy of the definition. The ASC snapshots it on activation. DefensiveMotionBehavior owns transient motion state. MovementController applies each step through collision. CombatResolver gathers a separate frontal guard sphere, checks the hit ledger and immunity, and reports the outcome. A successful guard marks that execution for forced recoil at the next arbitration. A simultaneous damaging hit reaction takes priority. The Input Monitor and CombatFeedback only observe these decisions.
