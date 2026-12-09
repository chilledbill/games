# Wind Ninja changelog

## 2026-12-08: Refactor into ES modules (branch wind-ninja-refactor)

- The single `index.html` is now `index.html` + `style.css` + `src/` (native ES modules, no build step)
  and image files in `assets/` instead of base64.
- Gameplay, visuals, controls, balance, test modes, sliders, saved settings and both UI styles are meant to be
  unchanged. A replay check against a recording of the old build matched in all five modes
  (positions, health, states and screen hashes every 20 frames, 1500 frames each).
- All tuning numbers are now in `src/config/Balance.js`; test arenas in `src/config/Stages.js`.
- Added `README.md`, `AGENTS.md`, 53 logic tests (`npm test`) and the replay check (`tests/replay/`).
- Not verified: sound, real phones, and live keyboard/touch input beyond scripted key events.
- `classic/` is untouched.

## 2026-12-01: Painted UI, with a switch back

- Art from the supplied UI sheet: (no portrait: the painted face did not fit and the empty frame was removed too), health bar, ability icons with cooldown sweep, touch buttons,
  menu buttons, damage numbers, combo counter, results panel.
- "UI: NEW / UI: OLD" button (or U) switches looks. The choice is remembered.
- The build from just before this change is kept at `classic/index.html`.
- Not used from the sheet: wind meter, dialog boxes, prompts, item icons (nothing in the game uses them yet)
  and the sword button (melee is on hold). The "Wind Dash" icon stands in for Dodge.
- Tested by script and screenshots on desktop and emulated phone sizes. Not tried on a real phone.

## 2026-11-29: Thugs lunge and brace

Playtest feedback: getting close carried no risk, and pull then push was not limited enough.

- Thugs leap 70 forward when they swing, so backing away from a close one no longer escapes. Red marks show the path.
- Once a thug commits to a swing, Gust, Updraft and Pull bounce off him ("BRACED").
  Spikes, walls, barrels, blasts and thrown bodies still affect him.
- Brute, monk, archer and the button man are unchanged.
- New sliders: thug windup 0.45 s (was 0.55), lunge distance 70.

## 2026-11-29: Gust strength depends on distance

Playtest feedback: the push was far too good.

| Distance from you | Standing thug | Barrel |
|---|---|---|
| Launch, up to 40 | blown away, as before but without falloff | launched |
| Shove, up to 65 | slides back about 30, stays on his feet | rolls |
| Stagger, up to 90 | brief flinch | nudged |

- Airborne enemies outside launch range are only nudged along.
- Brute: small step up close, smaller at mid range, none at the far end.
- Arrows can still be returned from any distance. The monk still blocks Gust.
- A chevron on the ground marks the edge of launch range. H shows all three bands.
- New sliders: launch range and shove range.

## 2026-11-29: Weaker explosive barrels

Playtest feedback: barrels too powerful.

| Setting | Before | Now |
|---|---|---|
| Blast damage | 4 | 2 |
| Blast radius | 46 | 34 |
| Blast knockback | 1.0 | 0.8 |
| Damage to the player | half | same as enemies |

- A chain reaction no longer stacks damage on the same enemy.
- An explosive barrel that hits someone deals only its blast, not impact plus blast.
- Barrels in test B moved closer so they can still chain.

## 2026-11-29: Spikes only dangerous while raised

Playtest feedback: always-up spikes made an already strong player stronger.

- SPIKES test: a thug mans a button and slams it when you stand on the patch. If he falls, another takes the post.
  The last enemy standing leaves the button and fights.
- BRUTE test: spikes rise and fall on a timer.
- Both: a warning with blinking edge and peeking tips, then spikes up. Thugs do not jump clear, so they can be lured on.
  They only refuse to step on from outside once the warning has started.
- New sliders: warning time 0.6 s, time up 1.2 s, rest time 2.5 s (button recharge or timer gap).
- Tested by script: button hits a player who stays, misses one who steps off, lowered spikes are harmless,
  post gets refilled, timer cycles, a thug lured onto the patch is caught when the player dodges off. Not yet played by hand.

## 2026-11-29: Stage hazards (first pass)

### Added
- One collision rule: no damage below the minimum hit speed, then more with speed and weight.
- Wall slams on the left and right walls, with a short re-hit delay so resting bodies take nothing.
- Spikes (first version always raised). They hurt enemies and the player below spike height. Enemies never walk onto them by choice.
- Explosive barrels (red, yellow band) and wooden barrels. Wind pushes, lifts and pulls both. Barrels do not respawn.
- Chain reactions, barrel-to-barrel hits, and a shockwave ring that shows the true blast area.
- Archer (4 HP). His arrows can be gusted back or lifted away. Needed for test B.
- Dodge (Shift or I, DODGE on touch): short hop, brief invulnerability, 0.8 s cooldown. The handoff assumed it existed.
- Enemy and blast hits now knock the player back, so he can be sent into spikes.
- Test fights: SPIKES (A), BARRELS (B), BRUTE (C), with a results screen and "Copy stats".
- Damage numbers, impact labels, hitstop, dust, sounds and a screen shake slider.

### Starting values (all on sliders)
| Setting | Value |
|---|---|
| Wall damage | 1.2 (about 2 to 3 per slam) |
| Minimum hit speed | 90 |
| Spike damage / seconds between hits | 2 / 1.0 |
| Barrel mass | 1.2 |
| Blast damage / radius / knockback | 4 / 46 / 1.0 |
| Enemy mass, wind force, ground friction | 1.0 (brute weighs 2.5x, archer 0.8x) |

Wind energy: not applicable, abilities use cooldowns.

### Tests performed
Scripted browser checks: wall slam and resting against a wall; push, pull and fall onto spikes; enemies walking around spikes;
brute nudged onto spikes; barrel blast and chain; pull and lift of a barrel without it exploding; arrow hit, returned and dodged;
test clear; fight and lab modes still run. Screenshots on desktop and emulated phone sizes. No page errors.

### Known limitations
- Not yet played by hand or on a real phone. Balance is untested.
- A well set up two-barrel chain can defeat every thug it catches.
- Spike camping and wall slam spam are possible. Nothing counters them yet.
- Walls are only the left and right edges; the front and back of the street do not hurt.
- The staff monk appears only in FIGHT, which has no hazards.
