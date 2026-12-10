# Controller test plan (Milestones 1–2)

Run the project (F5 in the editor). Plug in the controller before launch; the first connected pad
is player 1 (the console prints `[CombatLab] Player 1 input: pad 0 (...)`). Press **F1** for the
full overlay when you want numbers. **F2** draws the targeting ranges. **F5** or **View/Back** resets.

Mark each item ✓ / ✗ and note what felt wrong. "Feels wrong" notes are useful even without numbers.

## A. Ground movement

1. Tilt the left stick fully: Sora (capsule) runs at full speed immediately, no ramp-up. Release:
   stops immediately (within one or two frames).
2. Tilt the stick gently (less than half): he walks (overlay "walk", 1.2 m/s). Past half: runs (4.8 m/s).
3. Flick the stick to the opposite direction: he starts moving the new way at once, while the yellow
   facing marker turns over about 12 frames (slightly sideways movement while turning is expected).
4. Run in a circle with small stick changes: no jitter in direction (velocity updates at 30 Hz by design).
5. Run into the arena wall and the brown inner wall at angles: he slides along, never passes through.

## B. Jump

1. Hold **B/Circle**: short crouch (4 frames on the ground), fast rise, long hang at the top (1.85 m),
   then a parabolic fall. The ground shadow stays on the floor and shrinks with height.
2. Tap B quickly (release about 0.1 s after pressing): noticeably lower jump (~1.15 m).
3. Very quick tap (a single frame): with the default setting this gives the **full** jump (exe
   reading, see KnownDifferences M4). Tell us which matches your memory of KH2.
4. Jump while running and steer in the air: momentum carries; steering is gradual; releasing the
   stick lets the speed decay slowly.
5. Land with the stick held: he stands for about a quarter second, then runs. Land with the stick
   neutral: he stops dead, no slide.
6. Press jump during that landing pause: he jumps immediately.
7. Press jump in mid-air: nothing happens; the full overlay shows the refusal `MISSING_TAG (requires State.Grounded)`.
8. Jump onto the green platform (1 m high) and walk off its edge: he falls and lands normally.

## C. Camera

1. Hold the left stick straight forward for several seconds, right stick untouched, no lock-on:
   he runs in a straight line and the camera stays still behind him. When he starts running the
   camera drops back a little (about 0.4 m, KH2's smoothing) and settles; it must not keep turning
   or pumping in and out. (Fixed in 0.1.1.)
2. Run left/right with the right stick untouched: the camera slowly swings behind him (about 1° per frame).
3. Right stick left/right turns the view (only past half tilt). Up zooms in and lowers the camera;
   down zooms out and raises it. There is no pitch control: this is KH2's design.
4. **R3**: camera returns behind him (a hard cut if you are holding the left stick).
5. Back him against a wall and turn the camera toward the wall: the camera moves in front of the wall.
6. At high and low frame rates (**F10** cycles vsync / uncapped / 30 / 60 / 120 / 144 / 240) movement
   distance and timing stay the same; only smoothness changes.

## D. Targeting

1. Walk within 3 m of a dummy while facing it: a small **blue** ring appears on it (soft target).
   Turn away: it disappears. With F2, the blue circle and cone show the soft range and facing check.
2. **RB/R1**: the nearest dummy (within 12 m) gets the large spinning **orange** reticle; the
   camera frames both of you and only turns when one of you leaves the screen.
3. Hold **RT/R2** and flick the right stick right/left: the lock moves to the next dummy in that
   direction. The camera does not turn while RT is held.
4. Run more than 15 m away: the lock releases by itself (overlay states the reason).
5. Lock a dummy and press **D-pad down** (or Delete): the dummy is "defeated", the lock releases safely.
   Reset (View/Back) restores it.
6. **F3** cycles dummy layouts, including one dummy behind the inner wall (soft-ineligible
   "occluded", but still lockable with R1).

## E. Lab tools

1. **Start/Menu** pauses; **D-pad right** advances exactly one tick (watch the tick counter).
2. **D-pad up** cycles slow motion; movement stays smooth and distances per tick stay identical.
3. **F8** writes a diagnostic JSON (path shown in the full overlay and console).
4. Edit `Data/Movement/SoraBaseMovement.tres` in the editor while the game runs (e.g. run speed),
   save, press **F4** in the game: the change applies at once without restarting.

## F. Input Monitor (F12)

1. Press **F12**: a panel appears bottom-right with your controller's name and device ID.
2. Move each stick: the hollow dot is the raw stick, the solid green dot is what the game uses.
   Hold the left stick straight forward: the green dot sits exactly on the vertical line even
   though the hollow dot wobbles (red bands = move-stick dead zone per axis).
3. Press and hold buttons: chips flash yellow (pressed), stay green (held), red (released);
   the history lists each press/release with its tick. Pull RT past the yellow marker: "RT mod H".
4. Pause (Start) and press buttons: they show as "waiting for next tick"; step (D-pad right) and
   they appear with that tick number.

## G. Ground combat (Milestone 2)

Press **F3** until the overlay's layout line says **combo fixture 120 u (T04)** (one dummy
1.2 m in front, the others far away). Press **1** to see hit volumes (yellow/orange spheres) and
hurt volumes (green, red while the dummy is staggered). **F1** shows the full overlay with the combo
rows.

1. **Connected combo.** Tap Attack three times at a steady rhythm. Expected: a vertical slash, a
   horizontal slash, then a spinning finisher that knocks the dummy away. The overlay's COMBO line
   counts 1/3, 2/3, 3/3 and "hits 3"; the dummy loses 10 HP per hit.
2. **Mashing.** Mash Attack quickly. Expected: the same three attacks, no extra swing and no
   skipped one; presses during the finisher do nothing (Input Monitor footer: "dropped").
3. **Buffer.** Press Attack once, then press again right after the first swing starts. Expected:
   the second swing starts by itself when the first one's chain window opens. With **F12** open the
   footer shows "buffer: Attack @t… -> expires t…" while it waits.
4. **Long opener.** **F5** reset, **F3** to **combo fixture 250 u (T05)**. Three taps: expected
   horizontal slash first, then vertical, then the finisher.
5. **Whiffs.** Turn away from the dummies (or **Delete** to defeat them) and mash. Expected: the two
   normal swings alternate forever, the count stays 1, no finisher. Press **2** (Combo Master):
   now the third swing is the finisher even without hitting anything.
6. **Swing into a wall.** Stand right in front of a wall and attack into it. Expected: Sora stops at
   the wall (no sliding through) and nothing behind the wall is hit.
7. **Hitstop.** Press **3** and repeat step 1. Expected: a short freeze on each hit, the combo still
   flows; press **3** again to switch it off.
8. **Feel.** Compared with KH2FM: does the swing start immediately? Does the lunge distance feel
   right? Is the gap before the next swing too long or too short? Do the dummies fly too far? Every
   timing here is PROVISIONAL, so your notes decide the next tuning pass.

**4** makes targets unable to die (they stop at 1 HP), **5** refills HP. **F5** reset revives
defeated dummies.

## H. Combat impact comparison

1. Use **F3** to select the **120 u combo fixture**. Leave hitstop off for the first comparison.
   Play the three-hit combo, press **6** to turn feedback off, then **F5** to reset and repeat it.
2. With feedback on, swing away from the dummy. Expect a sword trail and a whoosh on the swing.
   Close in and land a hit, then look for the short white flash, recoil and contact sparks.
   The finisher should read heavier, with a gold trail and a lower impact sound.
3. Press **7** for the feedback panel. Compare Subtle, Strong, and Exaggerated, then scroll to
   adjust effects independently. Try looking sideways at a hit while locked on to judge the
   camera bump.
4. Enable hitstop with **3**. The authored durations are **3 normal / 5 finisher** ticks at
   60 Hz. Try **0 normal / 11 finisher** and land a combo. Only the finisher should freeze both
   participants. The feedback toggle and cosmetic presets leave hitstop independent.
5. Save a profile, change a slider, then reload it. Restart the game and confirm the saved slider
   and hitstop values return. Export a JSON file to share. After importing one, save it if you
   want it to load on future launches.

## I. Enemy spawner

1. Press **8**, choose **Auto respawn**, and press **Spawn Enemies**. Walk forward if you are
   still at the start. Choose an individual type or Mixed to rotate through the catalog.
   Try health **0** to use authored health or set a specific HP.
2. Defeat one enemy. A replacement appears after the selected delay in 60 Hz simulation ticks.
   Check that the old lock clears and your position and HP are preserved.
3. Try a fixed encounter and endless waves. A fixed roster ends after every authored slot
   has been defeated. Endless waits until all enemies in the current wave have been defeated.
   Manual adds a batch up to the maximum simultaneous count.
4. Try a short distance or aim at a wall. A blocked slot stays pending and will retry when
   a valid position becomes available. Use **Clear Enemies** to stop the encounter and cancel
   queued spawns, or **Restart Encounter** to start over with the current settings.
5. **Save Settings** keeps the selected mode and numbers when reopening the game. Press
   **F3** to return to the standard fixture layouts.

## J. Sparring enemy playtest

1. Start the Lab and walk forward. Three attackers should spawn once you reach the encounter.
   Defeat all three and wait for the next batch. Use **9** to try a single basic attacker.
2. Step away during the orange windup, then try again and strike the enemy while it is
   winding up. Try landing a hit in recovery. Read the enemy state in the overlay.
3. Press **9** and load the pursuer, circling, and three-enemy layouts. Note whether the
   pursuer stops where expected and whether the circling enemy holds its orbit.
4. Type a longer windup and a different speed into the numeric controls. Watch the next
   attack and the next approach. Reset individual settings and save a profile to verify it
   reloads. Test **7** and **8** for the same numeric controls.
5. Let a swing hit the player. It should flinch and show its own sparks, flash, recoil and
   camera dip. Open **7**, select **Hits on Player**, and change the player recoil strength.
   Strike an enemy to compare against the unchanged enemy profile. Save and relaunch.

## K. Contextual ground combo (Milestone 3)

Press **0** for the combo abilities panel. Its "Milestone 3 fixture" list moves the dummies.

1. **Slapshot.** Tick Slapshot, pick **M3 close 0.9 m**, press Attack once. Expected: a quick close
   swing (overlay ACTION `slapshot`). Untick it: the same press gives the normal vertical slash.
2. **Slide Dash.** Tick Slide Dash, pick **M3 far 5 m**, lock on (RB/R1), press Attack. Expected: a
   straight 4 m dash and a strike that reaches the dummy. Move the dummy's spot (another fixture)
   and check the dash never curves toward it.
3. **Crowd finisher.** Pick **M3 crowd**, tap Attack three times. Expected: the third step is a full
   ring swing (`ground_finisher_crowd`) that also clips the dummy beside you. With only one dummy
   near (T04 fixture) the finisher is the normal one.
4. **Combo Plus / Negative Combo / Finishing Plus.** Set Combo Plus 1: four steps before the
   finisher. Negative Combo: two steps. Finishing Plus 1: after a finisher that hits, one more
   finisher. After the last finisher, mashing does nothing until it ends.
5. **Feel.** Do Slapshot and Slide Dash trigger at the distances you expect from KH2? Too eager, too
   rare? All ranges are guesses; your notes decide the next pass.

## L. Readability pass (0.3.1)

The ability readout sits at the top of the screen (press **H** to hide or show it; it works with the
F1 overlay off).

1. **Readout.** On the T04 fixture, tap Attack three times. Expected: the name of each swing, its
   phase (wind-up / SWING / recovery), "Combo step N of 3", and the finisher in gold with a star.
   The history lines show HIT x1 and "-> next swing".
2. **Reasons.** Equip Slapshot on the close fixture and Slide Dash on the far one (key 0). The "Why"
   line should say the distance and the row's reach. On the crowd fixture the finisher line says a
   foe is off your aim.
3. **Miss / interrupted.** Swing at nothing: MISS. Let a sparring attacker (key 9) hit you mid-swing:
   INTERRUPTED (replaced by the flinch).
4. **Can you tell the swings apart without the readout?** Vertical chop, right-to-left sweep,
   Slapshot wrist snap, Slide Dash lunge, finisher spin, crowd-finisher low whirl. Finishers should
   look bigger and their blade glows gold.
5. **Isolation test.** Key 0 → "Ability isolation test", pick an attack, "Test this attack". Every
   Attack press repeats it (a red banner says so). "Return to contextual combat" puts the normal
   combo back.

## M. Aerial combat (Milestone 4)

Press **G** for the aerial panel: its fixture list moves the dummies, its sliders change the aerial
values live. **F12** shows the combo, gravity policy and windows. **0** equips Upper Slash and Air
Combo Plus.

1. **Whiffed air chain.** Jump in an empty spot and tap Attack. Expected: three air swings, the
   third a gold finisher (somersault), then nothing until you land. Sora should hang during each
   swing and sink between them.
2. **Elevated targets.** Pick **M4 elevated**. Tap Attack facing the dummy 1.6 m up. Expected: Sora
   jumps to it (jump attack), then the air combo. Lock on to the 2.6 m one and repeat.
3. **Launch and pursue.** Equip Upper Slash (0). Pick **M4 launch**: Attack, then the action button
   (K / X / Square) in the combo window, then Attack. Expected: the dummy flies up about 2 m, Sora
   jumps after it, air combo, air finisher knocks it away, Sora falls and lands; Attack on the
   ground starts a ground combo again.
   **Upper Slash timing (0.4.1):** one press of the action button any time during the first
   swing should be enough; an early press waits and fires at the swing's tick 12. With F12 open,
   the "Upper Slash:" line turns yellow (waiting / buffered) then green (READY). If it still feels
   strict or too loose, adjust "Activation window start / end" and "Action input buffer" in the G
   panel, then Save Settings and tell me the values.
4. **Heights.** Pick **M4 heights**. Attack each dummy: 0 m and 1 m get ground swings, 2 m and 3 m
   the jump attack.
5. **Airborne group.** Pick **M4 airborne group** and mash. The combo should end and Sora land.
6. **Modifiers.** Air Combo Plus 1: four air steps. Negative Combo: two. Finishing Plus: a second air
   finisher. None of them should let Sora stay up indefinitely.
7. **Interruption.** Pick a sparring attacker (9) and get hit during an air swing: Sora takes the
   air flinch, falls and lands; the combo restarts on the ground.
8. **Feel.** Is the hang too long or short? The pursuit too eager? Note values from the G panel.

## N. Defensive combat (0.5.0)

1. Open **V**, select **Guard practice: front**, then close V. Keep the left stick neutral and tap Xbox X / PlayStation Square just before the telegraphed swing lands. Look for the cyan sparks, ring and recoil. Check HP. Try an early tap and a late one.
2. Tap A / Cross once as recoil begins. H should show Counterguard. Repeat after a missed guard. Compare the side and rear fixtures, then the three-attacker fixture.
3. Hold a direction and tap X / Square for Dodge Roll. Roll into the inner wall. Hold the button through the roll for Quick Run, then release. In V disable Roll to start the dash directly. Disable Guard to try neutral rolls along facing.
4. Jump with B / Circle. In the air, press X / Square with a direction, then try again before landing. Repeat after another jump. Try a neutral airborne dodge.
5. Select **Aerial Recovery: launcher**. After the enemy launches you, press B / Circle. Check the recovery pose, landing and subsequent ability to attack.
6. Open V, change a duration or protection window, save, then relaunch and confirm the value. F12 shows the last defensive choice, guard/counter eligibility, immunity ticks and cancellation permissions.
7. Re-equip the defenses you want, then use the walk-in encounter to judge the inputs against three attackers. In 0, equip Upper Slash and repeat the single early Square press during a ground swing.

Manual controller feel, timing preferences and visual readability await the owner's playtest.

## Report back

For each ✗ please note: what you did, what you expected from KH2FM, and what happened. A short
phone video of the screen is fine.
