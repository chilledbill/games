# Wind Ninja changelog

## 2026-11-29: Stage hazards (first pass)

### Added
- One collision rule: no damage below the minimum hit speed, then more with speed and weight.
- Wall slams on the left and right walls, with a short re-hit delay so resting bodies take nothing.
- Stationary spikes. They hurt enemies and the player below spike height. Enemies never walk onto them by choice.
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
