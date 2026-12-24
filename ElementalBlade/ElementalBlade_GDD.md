# Elemental Blade

**Game design document · Version 0.1 · December 24, 2026**

> You have two swings to read the fight. On the third, decide whether to burn the crowd, freeze it in place, break an incoming attack, clear an escape route or crack a heavy enemy’s guard.

**Document status.** The current prototype supports one sword attack, Sentinel enemies, combat positioning and a combat lab. The three-hit combo, five elemental styles, resource economy, additional enemies and campaign below are design proposals. All new values are starting points for playtests.

[Overview](#1-game-overview) · [Combat](#5-core-combat) · [Switching](#6-elemental-switching) · [Abilities](#7-elemental-abilities) · [Enemies](#10-enemies) · [Playtests](#17-combat-lab-and-playtests) · [Roadmap](#18-roadmap)

## 1. Game overview

| Category | Direction |
| --- | --- |
| Genre | Single-player, top-down action RPG |
| Platform | PC first |
| Camera | Elevated view of a 3D environment, with combat on a horizontal plane |
| Technology | Three.js prototype with a possible Godot port |
| Art direction | Geometric low-poly fantasy, cel shading and readable silhouettes |
| First playable area | The Crystal Ruins |
| Central mechanic | One sword that can change elements between swings |

The player fights groups of enemies in ruined courtyards, narrow passages and open plazas. The same formation can be an opportunity or a threat. A tightly packed group makes an excellent Fire target, but if three weapons are already raised, Lightning may be a better choice.

The goal of the first slice is to give the player a reason to change elements even when every enemy has the same health and resistances.

## 2. Design pillars

- **One sword, five fighting styles.** Each element changes what a hit accomplishes. Players can develop a favorite and still have reasons to switch.
- **Positioning matters.** A step during recovery can line up a second target, move outside a cleave or put a charging construct between the player and a wall.
- **Simple inputs, meaningful commitments.** Players learn one combo. Timing and aim carry over when the element changes.
- **Ordinary enemies stay dangerous.** Starting a combo directly in front of an attacking enemy should carry a cost. An open flank should reward observation.
- **Sustainable solo production.** Share animation clips and collision rules. Give each element a distinct visual language through blade trails, impact shapes and procedural effects.

## 3. Gameplay references

These are design comparisons. The applications in the right column are proposals for Elemental Blade.

| Reference | What to study | Application |
| --- | --- | --- |
| [CrossCode](https://store.steampowered.com/app/368340/CrossCode/) | The rhythm of combat, exploration and puzzles | Follow a demanding encounter with a short traversal problem that uses a familiar ability. |
| [Wizard of Legend](https://store.steampowered.com/app/445980/Wizard_of_Legend/) | Movement and chaining spells together | Preserve the player’s rhythm when the element changes. |
| [Nobody Saves the World](https://store.steampowered.com/app/1432050/Nobody_Saves_the_World/) | Distinct forms and interchangeable abilities | Keep each style recognizable when its effects appear in a mixed combo. |
| [Darksiders Genesis](https://store.steampowered.com/app/710920/Darksiders_Genesis/) | Switching between fighting styles during solo combat | Give switches immediate tactical value within a single encounter. |

## 4. Core gameplay loop

1. Explore the ruins and notice hazards, paths and enemy positions.
2. Pick an approach and an opening element.
3. Fight, reposition during recovery and change elements as threats develop.
4. Collect resources or unlock a shortcut.
5. Use an elemental ability to reach an optional space or solve a traversal problem.
6. Face an encounter that combines previously learned threats.
7. Defeat the area guardian and advance.

For the first slice, build one courtyard, a short traversal route and a guardian arena. Keep the return route short enough that retrying a difficult fight does not require replaying a solved puzzle.

## 5. Core combat

### Prototype baseline

The current hero has 100 HP and moves at 5.6 m/s. Wide Slash deals 12 damage in a 150° sector with a 2.4 m radius. Every successful slash can push and stagger an ordinary enemy. A Sentinel has 36 HP, so three hits kill it. Repeating those values across a new combo would make it difficult to evaluate what the finisher does to a surviving target.

The current simulation runs at 60 Hz. A swing can hit several enemies, each at most once. Contacts are gathered before damage resolves, so simultaneous valid strikes can trade. Enemies can interrupt one another. Friendly HP damage is off by default. At 1 HP the player can still act. At 0 HP the fight ends and the player can retry.

### Proposed controls

| Input | Action |
| --- | --- |
| WASD | Move |
| Mouse | Aim |
| Left click | Sword combo |
| Right click | Current element’s primary ability |
| Shift | Dash |
| Q / E | Previous or next element |
| 1–5 | Fire, Ice, Lightning, Wind, Earth |
| Space | Secondary ability |
| L | Combat lab |
| P / R | Pause or restart |

The current build also uses Space for slash. Keep that binding until secondary abilities exist, then make the replacement explicit in the controls menu. Test direct number keys alongside cycling. An emergency switch from Fire to Lightning should not require looking away from a telegraph.

### Proposed three-hit combo

| Property | Opening slash | Return slash | Finisher |
| --- | ---: | ---: | ---: |
| Base damage | 7 | 8 | 12 |
| Windup | 0.10 s | 0.12 s | 0.20 s |
| Active | 0.10 s | 0.10 s | 0.15 s |
| Recovery | 0.14 s | 0.16 s | 0.28 s |
| Total authored time | 0.34 s | 0.38 s | 0.63 s |
| Movement in windup | 60% | 50% | 20% |
| Movement during contact | 20% | 20% | 0% |
| Movement in recovery | 100% | 100% | 100% |

The sequence deals **27 base damage** over approximately **1.35 seconds**. A full-health Sentinel survives with 9 HP before elemental damage. Test these values against the existing Sentinel before changing its stats.

- Hits one and two normally deal damage without push or stagger. The third hit staggers ordinary enemies. Start with the current 0.32-second stagger unless a stronger finisher overrides it.
- Each swing locks its facing and element when it starts. The player can redirect the next swing. Movement during recovery never cancels a committed attack.
- Test both tapping and holding attack. Holding requests the next legal swing. Releasing stops the sequence after the committed swing.
- Allow 0.65 seconds after recovery to continue the sequence. The finisher returns the next attack to the opening slash.
- For the first test, advance the sequence on a completed swing, including a miss. A missed swing grants no energy or on-hit effect. Check whether swinging at empty space to prepare a finisher becomes dominant.
- Forced interruption or defeat clears the sequence. The prototype currently allows the player to take damage without automatically staggering.

**Timing example.** If both fighters begin at the same moment, the current Sentinel’s cleave becomes active after 0.65 seconds. The proposed finisher first connects at roughly 0.92 seconds. The player needs to step clear, start outside the enemy’s reach or use an earlier interrupt. This is the first test of whether positioning matters.

## 6. Elemental switching

| Element | Role | Choose it when… |
| --- | --- | --- |
| Fire | Destruction | Enemies are clustered and there is time to deal damage. |
| Ice | Control | The player needs to delay several approaching enemies. |
| Lightning | Interruption | Several visible attacks are about to resolve. |
| Wind | Positioning | The player needs an exit or wants to gather targets. |
| Earth | Impact | A resistant enemy needs to be staggered. |

Switching is free, preserves combo progress and never cancels an attack. An element selected during a swing applies to the next swing. Existing statuses continue for their remaining durations. Show the active element on the blade and the queued choice beside the combo indicator.

| Hit 1 | Hit 2 | Finisher | Tactical result |
| --- | --- | --- | --- |
| Fire | Fire | Wind | Ignite the group and push it away while burn continues. |
| Ice | Ice | Earth | Slow the approach and secure a longer opening. |
| Wind | Fire | Lightning | Start at extended reach, close in and disrupt nearby attackers. |
| Ice | Fire | Fire | Delay the front line and explode the cluster behind it. |
| Wind | Wind | Ice | Reach distant targets, then step close enough to freeze the group. |

Each hit uses its own reach. Switching away from Wind can cause the next swing to miss. Keep burn and chill independent initially. Add special reactions only if the basic interactions need more depth.

## 7. Elemental abilities

Each element has a passive blade property, a third-hit effect and two proposed active abilities. All five share the same three sword animations. Prototype the passives and finishers before investing in all ten active abilities.

### Fire — Destruction

**Burning Blade · Passive.** Sword hits ignite each victim for 2 damage every 0.5 seconds over 2 seconds. The first pulse occurs after one interval. Reapplying burn refreshes duration and preserves the next scheduled pulse. Burn does not stagger or stack independently.

**Flame Burst · Finisher.** The first qualifying impact creates one 1.8 m explosion for 6 additional damage and applies burn. A target can receive the sword hit and one explosion. Multiple sword contacts cannot create overlapping explosions from the same swing.

**Flame Wave · Primary.** Send a wave 5 m forward. It deals 14 damage and applies burn to each enemy it crosses once. Aim along a line of pursuers.

**Burning Ground · Secondary.** Create a 2.5 m radius hazard for 4 seconds. Apply periodic damage to enemies inside. Test it in a doorway where the player can influence which path enemies take.

**Tradeoff.** Fire rewards keeping enemies together. It offers little immediate help when attacks are already incoming. Test whether burn and the explosion eliminate ordinary enemies too reliably.

### Ice — Control

**Chilling Blade · Passive.** Reduce voluntary enemy movement by 30% for 1.5 seconds. Further strikes refresh the timer. Attack animation speed and forced displacement remain unchanged.

**Frost Nova · Finisher.** Freeze eligible enemies within 2 m of the impact for 0.8 seconds. Cancel interruptible attacks and prevent movement or attack starts during the freeze.

**Ice Lance · Primary.** Launch a narrow projectile up to 7 m. The first target takes 12 damage and freezes for 1.2 seconds. Use it to stop a distant threat while fighting nearby enemies.

**Frozen Path · Secondary.** Create a 5 m strip of ice for 4 seconds. Enemies crossing it suffer a stronger movement penalty than ordinary chill. Apply the stronger slow when both are present.

**Tradeoff.** Ice buys time at the cost of immediate damage. Test repeated freeze against a single enemy. If it prevents every attack, try a short thaw window before adding broader immunity rules.

### Lightning — Interruption

**Conductive Blade · Passive.** A sword swing can arc to one nearby secondary target within 2.5 m for 3 damage. This secondary damage does not interrupt. Start with one arc per swing to limit crowd damage.

**Chain Shock · Finisher.** Jump to up to four additional enemies. Each receives 5 damage and a 0.25-second stagger that interrupts eligible actions. Prioritize enemies in windup, then nearest distance. Never revisit a victim in one chain.

**Discharge · Primary.** Release electricity in a 3 m radius around the player. Deal 6 damage and interrupt eligible enemies preparing attacks. Casting it before an enemy commits wastes its most valuable effect.

**Thunder Mark · Secondary.** Mark one target for 5 seconds. Sword hits against it release electricity toward nearby enemies. Use a short internal cooldown to prevent repeated triggers from a single attack.

**Tradeoff.** Lightning is strongest against overlapping attack windows. It loses value against isolated opponents and clearly telegraphed uninterruptible moves.

### Wind — Positioning

**Extended Edge · Passive.** Increase sword reach from 2.4 m to 3.1 m. Show the added reach with a visible air trail. Test a small damage reduction if extended reach dominates every opener.

**Gale Strike · Finisher.** Stagger ordinary victims and push them away in the attack direction. Aim toward a gap to create an escape lane. Test displacement against arena walls and nearby allies.

**Vacuum · Primary.** Choose a point within 5 m and pull enemies in a 3 m radius toward it. Heavy enemies move less. Start with zero damage. Keep body collision active and let positioning resume after the pull resolves.

**Wind Step · Secondary.** Travel about 3 m in the chosen direction. Pass through ordinary enemies but stop at walls. Initially grant no invulnerability. Keep it distinct from the common dash by reserving enemy pass-through for Wind Step.

**Tradeoff.** Wind can gather or disperse targets. A poorly timed push can ruin a Fire setup or put a weakened enemy beyond sword reach.

### Earth — Impact

**Heavy Edge · Passive.** Deal extra resistance damage to armored enemies. Ordinary targets still follow the third-hit stagger rule. Sell the added weight with a heavier impact and ground debris.

**Earthquake · Finisher.** Release a 2.5 m ground shockwave. Stagger ordinary enemies for 0.65 seconds and deal high resistance damage to heavies. Use the longer opening to move, switch or attack again.

**Stone Breaker · Primary.** Deliver a narrow, committed forward strike for 22 damage with high resistance damage. Aim at an exposed heavy enemy. The longer windup leaves the player open to flanking attacks.

**Stone Pillar · Secondary.** Raise a temporary obstacle for 3 seconds. Interrupt eligible enemies at the creation point and block movement and selected projectiles. Defer this ability until collision, navigation and safe placement can handle temporary obstacles.

**Tradeoff.** Earth creates long openings against slow or armored targets. A missed committed attack is expensive against mobile opponents.

## 8. Ability energy

Test one shared energy meter once the basic combo works. With independent cooldowns, switching could become a way to spend every ready ability in succession. A shared pool makes the player choose what matters in the next few seconds.

| Event | Energy |
| --- | ---: |
| Maximum capacity | 100 |
| Successful opening or return slash | +5 |
| Successful finisher | +10 |
| Primary ability | −25 |
| Secondary ability | −40 |
| Change element | Free |

Grant energy once per successful sword swing regardless of victim count. Burn pulses, explosions and secondary jumps grant none. Spend energy only when the ability starts successfully. A missed cast still costs energy. At zero energy the complete sword combo and switching remain available.

Start lab tests with 40 energy. One successful combo earns 20. After spending 25 on Vacuum, the player holds 15 and needs two successful ordinary swings to afford Discharge. That makes gathering enemies a commitment. Test starting energy separately from regeneration before setting a campaign rule.

## 9. Defense

Movement is the first defensive tool. The player can move during recovery, interrupt an eligible threat with Lightning, slow a pursuit with Ice or drive enemies away with Wind. A third-hit stagger is a reward for reaching the finisher safely.

Test a common dash of approximately 2.5 m with short recovery. It stops at enemies and walls, cannot cancel a committed swing and initially grants no invulnerability. Watch whether players still find a reason to spend energy on Wind Step. Defer blocking and parrying until the existing options have been evaluated.

## 10. Enemies

| Enemy | Battlefield role | Habit challenged |
| --- | --- | --- |
| Sentinel | Basic melee pressure | Starting every combo at point-blank range |
| Rune Roller | Committed charge | Standing still or retreating straight backward |
| Crystal Archer | Ranged pressure | Ignoring distant threats |
| Stone Warden | Armored heavyweight | Repeating low-impact slashes |
| Prism Orb | Mobile support | Ignoring support enemies |
| Shard Swarm | Crowd pressure | Leaving the escape route unguarded |

### Sentinel

The current hero moves about three times as fast as a Sentinel. The sword also reaches farther and interrupts every successful hit. First test the three-hit combo against the existing enemy. Then adjust one Sentinel parameter per run so that changes in difficulty are attributable.

| Attribute | Current build | Proposed trial |
| --- | ---: | ---: |
| Health | 36 | 36 |
| Movement | 1.85 m/s | 2.8 m/s |
| Cleave range | 1.55 m | 1.9 m |
| Windup | 0.65 s | 0.40 s |
| Damage | 9 | 9 |
| Recovery | 0.55 s | 0.45 s |

Separately test limited forward movement during preparation and tracking early in windup. Lock direction before contact and make that moment visible. The player should be able to sidestep a committed cleave. If a player can still hold attack and win without moving, investigate timing and reach before increasing health.

### Rune Roller

A spherical stone construct with a glowing core approaches until it has a clear charge lane. Runes brighten, the shell spins and a line marks the intended route. Lock direction before acceleration. During the roll, use swept collision or substeps to prevent crossing walls between simulation ticks. A wall impact separates the shell plates and exposes the core for a short punish window.

Ice can delay the approach. Lightning can interrupt preparation. Wind can displace the Roller before it commits. Earth can punish the exposed core, while Fire keeps dealing damage as the player moves away. Test the active roll as a clearly signaled committed state. Use normal friendly-damage and interruption policies when it clips another enemy.

### Crystal Archer

The Archer maintains a firing lane behind the melee group. Show a line before releasing a projectile. A player can break the line with cover, move after aim locks or use Ice Lance to stop the shot. Give the Archer recovery time after firing so reaching it feels worthwhile.

### Stone Warden

A slow armored construct uses wide attacks and has stagger resistance. Its exposed recovery allows any style to punish it. Earth creates an earlier opening by breaking resistance. The player should be able to win without equipping Earth.

### Prism Orb

A floating support construct moves among vulnerable allies and periodically projects a visible barrier. Its low health rewards a deliberate change in target priority. Show which enemy is protected and when the connection ends.

### Shard Swarm

Small geometric shards converge from several directions. Use them to test whether short-range crowd control is readable. Keep their silhouettes and warning effects simple so a nearby heavy attack remains visible.

## 11. Stagger and resistance

Ordinary enemies immediately stagger when hit by an eligible effect. Only resistant enemies need a separate threshold. Use this table as a first experiment.

| Target | Resistance threshold |
| --- | ---: |
| Ordinary enemy | Immediate response to qualifying hits |
| Heavy | 40 |
| Elite | 60 |
| Boss | 100 or more |

| Attack | Resistance damage |
| --- | ---: |
| Ordinary opening or return slash | 5 |
| Ordinary finisher | 20 |
| Earth opening or return slash | 10 |
| Earth finisher | 40 |
| Stone Breaker | 50 |

Use the Earth value in place of the ordinary value. A normal sequence deals 30 resistance damage. An Earth sequence deals 60 and can break a heavy in one combo. When resistance breaks, remove the active attack and prevent new attacks during stagger. Show the break clearly. Prototype resistance recovery and any immunity periods separately. Avoid stacking standard stagger, freeze and a longer elemental stagger into one extended lock by accident.

## 12. Group combat and positioning

Keep the prototype’s preferred combat slots, local separation and flanking behavior. Enemies can attack simultaneously. A reserved slot guides movement and never grants or withholds permission to attack. Stop voluntary approach in range. Release reservations on removal, defeat or stagger.

During forced movement, let the displacement finish before voluntary steering pulls the enemy back. After Vacuum, several enemies should remain within one slash long enough to reward a well-timed follow-up. After Gale Strike, a gap should remain open long enough for the player to move through it. Measure both windows in the combat lab.

## 13. Example encounter — The split courtyard

Four Sentinels enter from two sides. A Crystal Archer covers the far gate. A Rune Roller has a clear lane toward a stone wall behind the player.

1. **Gather.** Spend 25 energy on Vacuum to pull three Sentinels together. The fourth still threatens a flank.
2. **Commit.** Switch to Fire. Land two slashes, ignite the group and earn 10 energy. With 40 starting energy, the player now has 25.
3. **Read the charge.** The Roller lights its runes. If its impact is imminent, wait for the current recovery and move. If there is time, finish with Fire for damage, Lightning to interrupt nearby eligible threats or Wind to open an exit.
4. **Escape.** Choose Wind and drive the front line aside. Step out of the locked charge lane. The Roller strikes the wall.
5. **Punish or defend.** Switch to Earth and attack the exposed core, or spend the available energy on Ice Lance to stop the Archer. Burning Sentinels are still taking damage.

The test succeeds when the best third hit changes with the timing of the charge or the position of the Archer. If the same choice wins every time, vary the sight line and approach angles before adding another enemy type.

## 14. Exploration and environmental abilities

| Element | Potential use outside combat |
| --- | --- |
| Fire | Ignite a mechanism or burn obstructing growth |
| Ice | Freeze a water crossing or temporarily stop machinery |
| Lightning | Power a broken circuit |
| Wind | Move a light object or turn a wind mechanism |
| Earth | Break cracked stone or raise a temporary platform |

Start with one optional route. For example, let Wind turn a mechanism that opens a shortcut back to the courtyard. Give the player a way to use it after spending all combat energy. Test free interactions at designated environmental targets before designing a separate resource system.

## 15. Progression

Make every implemented element selectable in the combat lab. In a campaign, introduce one new decision at a time.

| Area | Unlock | Lesson |
| --- | --- | --- |
| Opening | Fire | Damage over time and grouped targets |
| First ruins | Wind | Gathering enemies and opening exits |
| Frozen caverns | Ice | Delaying threats |
| Ancient machinery | Lightning | Interrupting committed enemies |
| Stone sanctuary | Earth | Breaking resistance |

### Upgrade choices

| Ability | Option A | Option B |
| --- | --- | --- |
| Flame Burst | Larger explosion | Longer burn |
| Frost Nova | Longer freeze | Larger radius |
| Chain Shock | More targets | Longer interruption |
| Gale Strike | Stronger push | Wider attack |
| Earthquake | More resistance damage | Longer stagger |
| Vacuum | Larger pull radius | Lower energy cost |

Test one choice per ability before introducing equipment, crafting or randomized loot. A player who likes keeping targets close may prefer a wide, moderate Gale Strike over a stronger push.

## 16. Visual direction and animation budget

Build the Crystal Ruins from slate-blue stone with angular edges, cyan crystals, magenta foliage and simple materials. Keep floor detail quiet where attack indicators appear. Make the hero’s sword silhouette visible from the elevated camera.

Share ten core animation clips across the five styles. Use idle, run, opening slash, return slash, finisher, forward cast, area cast, dash, hit reaction and defeat. Reuse rigid rotation for the Roller and hovering motion for the Orb.

| Element | Palette | Shape and movement |
| --- | --- | --- |
| Fire | Orange and red | Expanding bursts and rising embers |
| Ice | Pale blue | Angular crystals and spreading frost |
| Lightning | Violet and yellow | Branching arcs with short flashes |
| Wind | Mint green | Curved trails and directional streams |
| Earth | Amber and brown | Ground fractures and stone fragments |

Use the effect shapes as well as color to identify each style. Enemy warning areas must remain visible through friendly effects. Keep the health bar, active element, queued element, combo step and energy readable without covering the escape route.

## 17. Combat lab and playtests

The existing lab supports group spawning, actor inspection, attack timing and movement overrides, hitboxes, positioning overlays, event history and fixed-tick stepping. Add direct element and combo-step selection, energy overrides, individual casts, status durations, resistance visualization and repeatable encounter resets as those mechanics arrive.

For each run, record the build, enemy layout, changed settings, completion time, HP lost, interruption count and enemies hit per finisher. Ask the player why they switched. A high switch count alone does not show that the choice was meaningful.

| Trial | What to check |
| --- | --- |
| One Sentinel | A careless opening can be punished. A deliberate sidestep avoids a locked cleave. |
| Four Sentinels | Facing and recovery movement change how many enemies a swing reaches. |
| Ten Sentinels | Enemies can crowd the player without endlessly pushing allies. A single finisher can reach several enemies. |
| Rune Roller | Players recognize direction lock and can bait a wall crash. |
| Mixed courtyard | A changed threat causes a different finisher or an intentional retreat. |
| Earth against a heavy | Earth produces an earlier break. Other elements can exploit normal recovery. |
| Fire only | Compare clear time and HP lost against a mixed approach. |
| Ice only | Check whether one target can be frozen indefinitely. |
| Continuous retreat | Compare a straight retreat, lateral strafing and a wide circle. Record attempted attacks separately from hits. |
| Low health | Verify movement at 1 HP, Game Over at zero and a clean retry. |

### Automated checks for the next build

- Switching during windup leaves the active swing unchanged and affects the next one.
- A mixed sequence preserves combo progress. A timeout resets it. An attack request during a locked phase cannot restart the swing.
- A three-target slash grants energy once. A miss awards none. One Fire finisher creates at most one explosion.
- A Lightning chain never revisits a victim. A frozen or staggered enemy cannot begin an attack.
- Pulls and pushes respect walls. Enemy separation resumes after displacement.
- Render frame rate does not change the outcome of the same fixed-tick commands.

## 18. Roadmap

This is the proposed gameplay sequence. It revises the later milestone order in the earlier architecture handoff. Keep the existing simulation contract and headless testing throughout.

| Milestone | Deliverable | Status or exit condition |
| --- | --- | --- |
| M0 | Simulation foundation | Complete in prototype |
| M1 | Core melee | Complete in prototype |
| M1.5 | Modular combat architecture | Complete in prototype |
| M2 | Combat lab and group positioning | Complete in prototype |
| M2.5 | Three-hit combo and Sentinel tuning | Test third-hit stagger before changing enemy stats. |
| M3 | Rune Roller and reusable charge movement | Verify wall collision and the punish window. |
| M4 | Fire, Wind and switching | Show that two different finishers solve different problems in the same encounter. |
| M5 | Ice and Lightning | Separate prevention through slow from interruption during an attack. |
| M6 | Earth and stagger resistance | Give heavies a readable break point. |
| M7 | Active abilities and energy | Test Vacuum first, then expand in small batches. |
| M8 | Mixed encounters and balance | Validate the courtyard and repeatable group scenarios. |
| M9 | Exploration and environmental interactions | Complete one route, shortcut and guardian encounter. |

Keep automated encounter checks active throughout. Replay and bounded rewind remain optional developer tools.

## 19. First design decision to validate

**Build Fire and Wind first.** Give the player the same two opening hits against the same group. In one run, leave an exit open. In another, close that exit with a flanking enemy. Fire should reward keeping the group together. Wind should be worth giving up some of that damage when the player needs room.

If the player chooses the same finisher in both runs, ask what they noticed and what the alternative would have cost. Adjust the size of the opening, the time available to move or the value of the explosion before expanding the roster.
