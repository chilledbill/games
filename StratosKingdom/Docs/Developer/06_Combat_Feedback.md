# Hit feedback and Lab controls

## Add combat feedback to a confirmed hit

1. Start at `Scripts/Presentation/CombatFeedback.cs`, method OnHitResolved. It accepts effective hits with feedback enabled, finds the defender, selects ImpactSettings for its team and applies finisher gain. For a finisher-only spark accent, make the color choice in AddBurst using the HitResult passed through this path. Keep its existing particle count and lifetime caps.
2. Follow the existing settings through `Scripts/Presentation/CombatFeedbackSettings.cs`. Authored defaults live in `Data/Presentation/DefaultCombatFeedback.tres` and `PlayerHitFeedback.tres` alongside it. A designer can tune incoming player hits separately. A new cue should respect the same enable switches and team-specific settings as its parent effect.
3. Compare a normal, a finisher, a whiff and an incoming enemy hit. Toggle cosmetics with 6 and tune with 7. The accent should appear only on the intended effective contacts. Run the digest to check that the visual change cannot alter HP, hitstop or movement.

A swing sound or sword trail can start before contact. Use OnTickCompleted and the posed blade for those cues. Damage, flinch and hitstop belong to CombatResolver and CombatRules. A second audiovisual contact detector would make the player see hits the resolver rejected.

## Add a Combat Lab tuning parameter

Use the existing SparkLifetime field as a complete example for a new numeric effect setting.

1. Add an exported numeric property to CombatFeedbackSettings with a default that preserves existing appearance. Read it in the effect code. Choose a unit, useful range and cap based on the actual cost or visible result.
2. In that same file append one entry to Sliders, following SparkLifetime. Supply a stable key via nameof, label, unit, min, max, step, getter, setter and tooltip. The slider descriptors are also used when copying settings. Keep the key stable for saved profiles.
3. Follow the descriptor into `Scripts/Debug/CombatFeedbackPanel.cs` and `NumericTuningRow.cs`. The panel builds the numeric control and per-field reset from the description. Check `Scripts/Debug/CombatFeedbackProfile.cs` for the dictionary of saved slider values. Older profiles that omit a new field should retain the default.
4. Run the Lab, open 7, try direct entry and the slider, then reset the single field. Change enemy-hit and player-hit values separately, save, reopen, and confirm they survive independently. Test an older profile and the renderer's upper limit. For simulation values follow `Scripts/Debug/AerialTuningPanel.cs` instead: it replaces normalized runtime tuning records. An active ability keeps its captured data.
