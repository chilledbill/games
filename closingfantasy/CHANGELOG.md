# Closing Fantasy — Changelog

Newest first. Every build also has the same notes in the in-game **Build notes** panel (left side).
Numbered copies of each build live in `D:\claudegames\0ClosingFantasy` as `ClosingFantasy_vNN_Name.html`.

## Open issues (from the user, not yet fixed)
- **Light attack slash looks bigger than the heavy (reported after v0.24).** The big pale fan on light swings is the **smear frame** (v0.6): user values `smearSize` 70, `smearAlpha` 0.65, `smearTime` 160 ms, on for light (`smearOnLight` 1) and off for heavy (`smearOnHeavy` 0, since v0.22). The heavy shows only the sword trail (`trailWHeavy` 20, `trailMaxR` 85), so it reads smaller.
  - The user couldn't find a slider for it: nothing is labelled as the light slash. The controls are under **✨ New juice (v0.6)**: *Smear frame length / strength / duration / on light swings*.
  - Fix to discuss with the user: make the heavy read bigger than the light (for example a bigger, longer heavy trail, or a separate smear size for light and heavy), and give these sliders labels the user will recognise, such as "Light slash size".

## v0.42 · Committed attack recovery
- The Crimson Duelist now has individually adjustable post-attack recovery windows: quick/counter strike 0.6 s, directional sweep 0.8 s, lunge 1.0 s, delayed slash 1.2 s, completed combo 1.5 s, power 2.0 s, retreat 0.8 s. Applies after hit, parry, dodge or whiff, only after the final combo strike. Phase-two completed double attacks also use the combo cooldown. Genuine poise breaks use a separate 2.5 s recovery; existing rally and heavy-interrupt recovery remain 1.8 s.
- Stronger recovery and break poses visibly lower the blade and bow the body, with a short return to the neutral stance before the next attack. Adjustable strength (0–2, baked 1, factory 0), separate FX isolation. No new artificial indicators.
- New recovery keys avoid stale saved default overrides while keeping all other saved tuning intact. Old recovery and break keys remain for volley/fallback and power interrupt. Boss 1, attack windups, combo gaps, tracking, damage, player controls, counter window and ball mechanics unchanged.
- Syntax and isolated tests passed for all attack-specific durations, completed phase-two combo, poise break on both bosses, pose fade/isolation and preservation of original tuning. Browser/mobile visuals and deployment not yet verified.

## v0.41 · Accurate stagger cues
- Remove overhead stagger stars from ordinary successful parries against both bosses. Boss stars now render only during actual poise-break recovery or the Warden's final stagger, not ordinary swing recovery or a combo continuation. Stale visual flags cannot show false boss stars.
- Regular enemies retain their actual parry-opening cue. The existing stars slider label clarifies that it concerns regular enemy parries. Clash flash, sound, slow motion, counters, recovery durations, damage and all tuning values are unchanged.
- Syntax and isolated tests passed for both boss profiles, normal parry, poise break, ended break, final stagger, regular enemies and preserved clash flash. Browser/mobile visual testing and Pages deployment remain unverified.

## v0.40 · Parry punish telemetry
- Diagnostic-only change. The same boss JSON export now includes a parryPunish array, one observation per successful parry through the next sword strike, projectile transition, or attempt end. Records actual time to next windup/strike, initial opening and duration, first attack input delay, accepted/approach/rejected inputs, counter events, damage dealt/taken and defenses rejected during attack windup.
- State snapshots capture boss pattern, timer, combo remaining, poise, distance, player action phase/remaining time, cooldowns and counter status. Added explicit boss strike events and exact reasons from existing melee input restrictions (windup lock, attack recovery, missed parry recovery, dodge recovery/movement, active parry, heavy cooldown, etc.). Damage events expose attack phase; existing counters and export fields retained. The report measures combat-clock timing, not real-world reaction time including hitstop.
- No timing, difficulty, tuning values, controls, visuals or damage changes. Syntax and isolated report/control-flow tests passed for punished heavy windup, blocked parry, combo follow-up, poise break, next successful parry, approach, recovery, cooldown and incomplete observations. Browser/mobile playtest and Pages deployment remain unverified.

## v0.39 · Post-volley grace
- Boss 2 no longer launches an attacking lunge immediately after the ball phase. Both a missed and a completed rally enter a non-attacking approach, preserving the original recovery/rally opening first. The first arrival within normal melee distance (62 px, capped by actual reach) starts a full 2.0-combat-second grace period. Normal melee attack selection resumes only after that time and any existing recovery/poise break have expired.
- Player retains ordinary controls, attacks and damage during the transition. Moving away after the first arrival does not restart the clock. Added independent grace (0–8 s, default 2) and approach speed (50–1000 px/s, default 220) sliders and approach/grace/ready events in boss JSON.
- Ball phase, damage, speed, ordinary attack timing, Boss 1, saved tuning and indicators unchanged. Syntax and isolated tests passed for win/miss, initial arrival, player movement, poise-break overlap and already-in-range timing. Browser/mobile playtesting and Pages deployment remain unverified.

## v0.38 · Volley staging
- Boss 2 has a 3.0-combat-second preparation before the first projectile launches. The Duelist moves smoothly to arena center in the first quarter; wind repels the player toward the lower left/right outer corner according to their starting side in the next fifth. The remaining charge is stationary, non-damaging, and uses the existing orb and wind effects. The arena camera remains steady during this setup and rally.
- Replaced the former 1-second charge slider/key with independent volley preparation duration (0–8 seconds, default 3). Previous saved charge duration does not override this new default. All other tuning is preserved.
- Initial projectile flight distance is approximately 262 px, consistently from center to edge. Speed 400 px/s, acceleration 25%, 5 returns, 8 damage, active reflection window and indicator unchanged; no change to Boss 1. Three seconds applies to the initial setup, not every exchange.
- Syntax and isolated tests passed for centered positioning, both outer corners, no early projectile, launch speed, single launch and zero-duration fallback. Full browser/mobile feel and Pages deployment remain unverified.

## v0.37 · Ball timing cue
- Boss 2 now has a default-on ball-attached timing indicator. Amber ring shrinks during the 0.25 s anticipation period; green ring and HIT! appear when an incoming ball can be reflected by a new Light input, using the live reflection reach/window and existing input locks. White ring indicates an active swing; outgoing balls have no cue. If a swing is unavailable, the cue never shows HIT!.
- New Boss 2 sliders: ball timing indicator (0/1, default on) and size (0.5–3×, default 1×); separate isolation layer. Works with game juice disabled; previous optional projectile prompt still available when new cue disabled.
- Visual only: speed 400 px/s, 25% acceleration, five returns, 8 damage, 160 ms active reflection window and all existing mechanics remain unchanged. Boss 1 indicators unchanged.
- JavaScript syntax and isolated timing-state/render smoke tests passed at normal and accelerated speeds, including input locks, active swing, outgoing ball, toggle and Boss 1 isolation. Actual browser/mobile readability and deployment remain unverified.

## v0.36 · Active reflection
- Boss 2 Light now remains active for 0.16 combat seconds. A swing can be started just before the ball reaches the existing sword reach; an in-range press still reflects immediately. Continuous crossing-time collision checks catch high-speed balls that would otherwise pass through the sword between frames.
- Added independent active reflection window slider (0–0.5 s, default 0.16). Only one return per manual swing; a missed or cancelled swing is logged once and retains the existing 0.18 s missed-reflection recovery. Successful swings retain brief visual follow-through. Reflection prompt, when enabled, matches the active window; no new automatic indicator.
- No changes to 400 px/s initial speed, 1.25× acceleration, five returns, 8 damage, 5 rally reward, range, charge scene, Warden or regular attacks. Existing saved settings preserved.
- JavaScript syntax and isolated tests passed for immediate and early contact, 50 ms high-speed crossing, expiration, cancellation, zero-window fallback and a full five-return simulated rally at 400 to 976.5625 px/s. Full browser/mobile feel and deployment remain unverified.

## v0.35 · Volley anticipation
- Boss 2's rebound no longer begins abruptly. A 1.0-combat-second non-damaging transition raises the sword, forms a visible orb, gathers swirling wind and smoothly pushes the player back before launching. Combat inputs are held only during setup, with prior unfinished swings logged as cancelled. No projectile exists until launch.
- New Boss 2 sliders: volley charge scene 0–3 seconds (default 1), wind strength 0–3× (default 1). Wind and charge audio have a separate isolation layer; the core orb tell remains with effects off. Logs record charge, repulsion and launch.
- Actual volley speed, acceleration, return count, damage, reflection timing, regular attacks and Boss 1 are unchanged. JavaScript syntax, isolated charge timeline, smooth displacement, single launch, zero-duration fallback, cancellation and render-call smoke checks passed. Browser rendering and phone readability remain untested.

## v0.34 · Crimson Duelist
- Separate Boss 2 button, named health bar, crimson armor, same-boss retry, and boss ID/name in JSON exports. Warden tuning and mechanics unchanged.
- Boss 2 defaults: 36 HP, 12 poise, 4 sword / 8 power / 8 projectile damage, 0.35 s sword windup, 0.9 s power windup, 0.4 s recovery, 1.8 s poise/rally opening. Shuffled attack bag, quick/slash/triple/delayed/power/retreat/lunge/reactive counter stance; at half HP triple becomes four strikes and some singles double. Follow-up windups retain enough time for defensive recovery (0.55 s minimum, alternating delay). No Final Fury on Boss 2.
- Volley starts at 400 px/s and accelerates 25% per completed exchange; five manual returns, 5 reward damage, 8 damage on failure. Boss 2 uses immediate in-range Light reflection with 0.18 s missed-input recovery instead of the regular sword windup, so fast rallies are mechanically possible. Warden volley unchanged. Charged area blast deferred.
- Independent wide-range Boss 2 sliders. Existing defaults and overrides preserved. JavaScript syntax and isolated boss profile, combo, phase, stance, retreat, volley and Warden isolation tests passed. Full browser/phone combat, actual rally feasibility for human reactions and balance remain untested.

## v0.33 · Defensive counters
- Iron Warden sword damage is angle-independent: normal Light 1 / Heavy 2; successful-dodge counter 1.5 / 3; successful-parry counter 2 / 4 (at existing base attack tuning). Removed the Warden's weak-side armor art, weak-spot marker and obsolete positional multiplier controls. Regular enemies are unchanged.
- A confirmed defense earns one counter token for 1.25 combat seconds. Latest successful defense replaces the previous token; misses do not spend it. Landing a sword hit spends it; damage taken, timeout, projectile phase or Final Fury clears it. No bonus can be earned during Fury. Existing poise values, attack timers, projectile rally and manual finishing blow are retained.
- Heavy contact during a power windup now interrupts from any angle. New sliders: counter duration (0–4 s), parry multiplier (1–6×), dodge multiplier (1–6×). Removed obsolete armor/weak-spot sliders. Added counter damage labels and JSON counter statistics/events.
- Unique anchors, JS syntax and isolated real counter/damage/contact functions tested for normal, dodge and parry Light/Heavy, one-use, replacement, expiration, misses, damage clearing, power interrupt and Fury immunity/finish. Existing active tuning preserved. Full browser regressions and mobile balance testing remain outstanding.

## v0.32 · Enemy attack tells
- Prioritize attack pose over lingering recoil, tilt, squash, shiver and white flash on Grunt, Archer, Defender, Berserker and Iron Warden. Fade recoil during windup and retire it before contact. Player recoil is unchanged.
- Show progressive windup, visible forward weapon release before the existing contact time, and a regular-enemy follow-through. Archer visibly draws/releases the bowstring; Warden sweeps move toward their committed direction before contact, and overhead strikes lower the blade. Optional release audio cue uses the existing swing-audio gate and a new isolation layer.
- New tuning: forward swing lead 220 ms (0–600, capped to 40% of windup); recoil transition 80 ms (0–300, capped to 15% of windup); release cue volume 1× (0–3). No changes to prior tuning, timers, parry/dodge logic, damage, stagger, poise or finale cadence.
- Validated unique patch anchors, JavaScript syntax, unchanged prior tuning and isolated pose calculations for all enemy types, standard and final boss windups. Full browser combat regression and phone readability remain untested.

## v0.31 · Portrait UI polish
- Restored the compact framed player health panel, with encounter heading and remaining enemy count. HP remains outside the arena.
- Regular enemies display names and numerical HP above their health bars; the existing windup countdown sits beside the bar. Boss health/poise and corner buttons are unchanged.
- Previous and Next Target remain visible in active combat, disabled if only one target remains. Restored gaps and centered the combat layout within the viewport.
- No combat logic, boss phases, tuning defaults or fullscreen behavior changed. Patch anchors and JavaScript syntax verified before publishing; physical-phone layout and full combat regressions remain to be verified.

## v0.30 · Final stand
- Sword or rally damage that would leave the Iron Warden at 1 HP or less triggers a single invulnerable flurry. The red flame aura signals the phase. Defend alternating sweeps followed by a cleave. Once the fire goes out the boss slumps and stays exposed until the player lands the finishing sword hit.
- Boss tuning adds strike count (5), follow-up windup (0.65 s) and flame intensity (1×). Windup respects defensive recovery. Flames have a separate isolation layer. The playtest timeline records the finale and the final stagger.
- Chrome verified sword and rally triggers, damage and poise immunity, five consecutive parries, a stagger that waits for manual input, victory and clean retry. Boss regressions and regular full-map clears passed with effects on and off. Check flurry cadence on a phone.

## v0.29 · Portrait combat
- Numerical player HP stays inside a strip above the arena. Regular enemy HP sits above each fighter, with a gold border for the selected target. The Iron Warden has a full-width health bar with a thin gold poise bar below it.
- Back and Menu occupy the arena corners. The menu holds fullscreen, settings, tuning, indicators, retry and exports. The target row appears only for multiple opponents. The existing dodge/parry and attack rows retain their artwork and keyboard shortcuts on PC.
- The portrait arena scales proportionally within the available viewport and accounts for safe-area insets. Fullscreen uses the browser API and reports when unavailable.
- Checked 320×568, 390×844 and 430×932 in Chrome with fullscreen on and off. Checked target cycling, tuning and export access, arena aspect ratio, HP placement and button visibility. Boss scenarios, corner checks and regular full-map clears passed with effects on and off. Physical-device comfort and browser-specific safe areas remain for playtesting.

## v0.28 · Arena boundaries
- Arena movement reserves room for heads, bodies and feet. Enemy spawns, dodge landings and blocked pushback respect the same floor limits. Warden repulsion angles along a wall when the straight path is too short.
- Hit shake, zoom and visible recoil stay within the camera framing. The defeat screen returns to the neutral camera.
- Chrome passed both dodge directions at every corner, all four corner repulsions and defeat frames, boss combat, and regular full-map clears with effects on and off. Check the available fighting space on a phone.

## v0.27 · Warden sword grip
- Replaced the detached arena-space sword and generic blade with one faceted sword drawn in the Warden’s gauntlet. Shoulder, elbow, wrist and grip share the character’s facing and recoil transforms.
- Crowned steel helmet, layered breastplate and asymmetric leather and metal shoulders use the existing character art style.
- Inspected frozen cleave, left/right sweep, power and delayed poses. Chrome passed the boss scenarios and regular full-map checks with effects on and off. Judge the silhouette at phone size.

## v0.26 · The Iron Warden
- Boss Fight opens a standalone duel. Retry resets combat and retains tuning. Export Boss Fight JSON captures separate attempts in this page session, including live fights, with settings and a combat timeline.
- Armored cleaves, directional sweeps, a two-strike chain, delayed windups and an interruptible power charge. Dodge toward the leather-bound shoulder for weak-spot damage and use Heavy to interrupt a charge. Sword parries and landed attacks wear down poise.
- Repulsion starts an accelerating projectile rally. Light reflects it without auto-approach. Three returns earn damage and an extended opening.
- Defaults include 32 HP, 10 poise, 110 degrees/s tracking through 55% of windup, 0.95 s sword windup, 1.15 s recovery and 2.4 s extended openings. Boss settings include 23 sliders and five independent indicators, initially off.
- Headless Chrome verified directional hits and misses, weak-side interrupt, three-return rally, poise break, retry, defeat, victory and JSON download. Regular parry-led and dodge-led full-map checks passed with effects on and off.
- Phone playtest needed for weapon-side readability, combo recognition and rally timing with the default indicators off.

## v0.25 · Dodge and enemy tracking
- Dodge movement takes 150 ms. You can then attack, while your next dodge or parry unlocks 450 ms after the step began. Amber telegraphs turn toward you at up to 180°/s during the first 65% of windup. Red marks the locked strike. The Defender turns behind his shield and holds his facing through exposed recovery. Adjust all four values under Gameplay.
- Verified in headless Chrome: attack and defense unlock thresholds, early dodge caught, bounded turns and locked directions on all four enemies, Defender guard and exposure, arrows from a secondary attacker, and both dodge directions at all four corners. Parry-led and dodge-led full-map clears passed with effects on and off.
- Human playtest: judge the amber-to-red transition and 180°/s tracking on a phone, especially against the Berserker.

## v0.24 · Defensive gameplay
- Parry inputs cannot refresh an active window. A miss leaves 0.25 s of vulnerable recovery. A successful targeted parry grants a 1.00 s opening for a manual counter. Both recovery values are adjustable in Gameplay. Attacking or evading cancels the active window.
- Evades use the earliest committed attack that currently covers the player. At arena edges they try available directions. Melee attackers finish recovery before pursuing. Switching targets during a swing keeps the original contact target.
- Headless Chrome passed parry-led and dodge-led full-map clears with effects on and off, repeated parry inputs, secondary Archer and melee threats, arrow reflection, three-light Grunt kills, both evade inputs at all four corners, and guarded and exposed Defender hits.
- Playtest next on a phone to judge secondary attack readability and the feel of an evade redirected along a wall.

## v0.23 · Your tuning as defaults
- The user's second tuning export (193 values) is now the built-in default set.
- Settings added after that export keep their own defaults: trail cut on guard, dull block, blocked knockback and push-back, smear on/off per swing.
- Widened sliders the user had pushed to the end of their range:
  - heavy windup hold: max 0.95
  - glint size: max 80
  - sword bounce: max 4
  - dodge slow-mo speed: min ×0.01
  - afterimage lifetime: max 2500 ms
- First build published to GitHub Pages at `closingfantasy/`.

## v0.22 · One slash on heavy
- The smear frame is off for heavy swings, so a heavy shows only the sword trail. Before, both effects stacked into two slash shapes.
- New switches: **Smear frame on light swings** and **Smear frame on heavy swings**.

## v0.21 · Blocked push-back
- A blocked hit really pushes the player back 20 px: the actual position moves, sliding over 120 ms.
- New ⚠ Gameplay sliders: **Blocked: push you back** and **push-back slide time**.

## v0.20 · Blocked hits feel bad
- Armor chips moved to heavy hits only. Blocked hits throw none, so a block no longer looks like progress.
- A blocked hit now:
  - knocks the player back visually and tilts them away
  - jolts their arm
  - turns the burst and sparks dull grey
  - shakes the GUARDED label
  - plays a dull thud and clank instead of the bright ring

## v0.19 · Guard cuts the trail
- On a guarded hit, the sword trail stops at the shield, with a white cut edge.
- Sliders for on/off and the cut position.

## v0.18 · Bigger zoom range
- Zoom punch maximum raised to 60% (was 20%), and zoom duration to 3000 ms (was 1000 ms).

## v0.17 · Defender guards through windup
- Defender loop: idle (guarding) → windup (guarding) → swing (guard drops) → 0.7 s cooldown (open) → idle.
- A parry also opens him up. Heavy attacks always go through his guard.

## v0.16 · Defender starts guarded
- The Defender holds his guard for the full guard time before his first swing.
- His shield sits higher while guarding.

## v0.15 · Defender guard fixed
- Fixed two bugs that had existed since v0.4:
  - He only guarded while idle, which was almost never.
  - He started his next windup the instant his cooldown ended, so there was no guard phase.
- Added a guard phase between swings (1.5 s) and the opening after his swing (0.7 s).
- His shield lowers while he's open.

## v0.14 · Defender guard restored
- Undid v0.13's removal of the Defender's guard. The player has no guard, only parry and dodge.

## v0.13 · Parry & dodge
- **Parry:**
  - stance pose with a cyan window shimmer
  - clash star at the weapon meeting point
  - slow-motion and a short impact frame
  - riposte flick of the sword
  - metallic ring tail on the sound
  - stagger stars over the parried enemy
- **Dodge:**
  - slide that is visual only (110 ms)
  - lean into the move
  - afterimages, dust and a sweeping whoosh
  - dodge success: "DODGE" label, ring, chime, buzz and slow-motion when an attack lands where you just were
- Enemy attacks now show a swing arc, or an arrow streak for the Archer.
- Includes the v0.12 work, which was never published separately:
  - armor chips and sword bounce
  - heavy windup hold and glint
  - squash and stretch
  - dust and scuff marks
  - zoom punch
  - a stronger guarded hit

## v0.11 · Battle exit & map defeat
- The player's swing finishes, then settles for 0.25 s, before returning to the map. Before, the pose froze mid-swing.
- On the map, a defeated enemy's piece blinks white, swells and bursts into a ring and sparks, with "Defeated".

## v0.10 · Kill slow-mo
- Kill slow-motion: ×0.3 for 0.7 s, easing back to normal.
- Impact frames are kill-only by default.
- Victim shiver is off by default; the user may want it later for an earthquake-style attack.

## v0.9 · Softer impact frame
- The impact frame is blended over the scene (strength and contrast sliders) and fades out.

## v0.8 · Isolate effects
- Solo or mute any effect layer. Quick buttons. Slow-mo (O) at ×0.5, ×0.25 or ×0.1. None of this is saved.

## v0.7 · Build notes panel
- Changelog panel on the left side of the screen.

## v0.6 · Juice pass
- victim shiver
- alternating light swings
- smear frame
- impact frame
- HP damage chunk
- phone vibration
- The user's first tuning export became the defaults.
- Save now stores every value.

## v0.5 · Tuning panel
- Tuning panel (T): about 110 feel variables with live sliders.
- Save as default, Revert, Factory reset, Export/Import JSON, Bake into HTML.
- A/B against v0.4 (B).
- No damage button (N).
- Master limiter.
- Gameplay values exposed under ⚠.

## v0.4 · Hit feedback (baseline from the original handoff)
- hitstop
- directional shake
- victim recoil and tilt
- contact bursts, sparks and rings
- tapered trails
- damage number pops
- hurt vignette
- defeat fall
- synthesized audio
