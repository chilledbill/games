# Authoring and selecting melee abilities

## Create a melee ability

1. Duplicate `Data/Abilities/ground_slash_a.tres` in the Godot editor as `practice_cut.tres`. Give it a unique Id such as `practice_cut` and a distinct DisplayName. Keep the ground, dead and staggered tag rules for this example. The outer Resource defines the action, its Melee subresource defines the swing, and Hits contains its timed volumes.
2. Set DurationTicks, a hit interval, and a chain window inside the duration. Start with the copy's known working values. RootMotionKeys stores cumulative forward meters by tick. Set Evidence and EvidenceNotes to identify experimental values.
3. Append a SwordMotionKind in `Scripts/Combat/MeleeAttackDefinition.cs`. Add its pose to `Scripts/Presentation/SwordPoseLibrary.cs`, build, and select it on the Melee resource. Appending preserves the integer values in existing Resources. Use a distinct motion number for the new table entry and its ReferenceMotionId, documenting any experimental number as provisional.
4. In `Scenes/Characters/Player.tscn`, add the resource to the ASC's InitialGrants. This lets the ASC execute the move. The combo table supplies its normal input route.
5. Launch the Lab and open 0. Select the granted attack in isolation, press Attack, and check H and the live geometry with 1. Verify a single damage event per target for a hit with RehitIntervalTicks = 0. Return to contextual combat before testing row selection.

## Add a contextual combo row

1. Open `Data/ComboRules/SoraBaseGround.tres` and duplicate the Slapshot row as a **unique** subresource. Give it an unused RowId and the AbilityId and Motion from the new ability. For a self-repeatable practice row set SubRowId to its own RowId. Preserve rows 5 and 9 as ground and air fallback IDs in their respective tables.
2. Copy the existing height and facing-dot bounds for the first trial. For a close-only primary-target practice move use Kind = 1, Near = 0 and Far = 70. The resolver tests distance minus target radius in KH2 units. A gap of 69 passes this range check and 70 fails. Other row conditions still apply.
3. In the table's Rows array put the new row after finishers and before competing close normals. Order determines precedence. Set RequiredAbility to `practice_cut` and add that name to EquippedActions in `Data/Loadouts/SoraLabLoadout.tres`. Granting, equipping and row eligibility are three separate checks. For a live checkbox follow the Slapshot control in `Scripts/Debug/AbilityLoadoutPanel.cs`.
4. Restart the Lab. With isolation off, test inside and outside the range, with the ability equipped and unequipped. Check H for the selected row and why. Extend `Tests/Unit/Milestone3Tests.cs` with competing rows and exact boundaries, then exercise the real grant in an integration fixture.

Kind 2 may find a qualifying secondary foe even under lock. Kind 3 checks conditions alone. Kind 0 is reserved for explicitly requested moves such as Upper Slash. Preserve the existing AirStepLimit, action buffer and ASC checks for any air or alternate-button route.

For a defense or contextual follow-up, use the [defensive ability walkthrough](11_Defensive_Abilities.md).
