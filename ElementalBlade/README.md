# Elemental Blade | M2 combat lab

Open ElementalBlade.html directly in a WebGL browser. Everything needed to play is embedded. Select 1, 3 or 5 foes. Movement or a slash starts the simulation. WASD moves and sets facing, mouse movement aims, left click or Space attacks. Hold to repeat. P or Escape pauses, R resets. Changing foe count restarts the encounter. Focus loss pauses combat.

Try five enemies. Aim up and hold attack, then try moving away to get the two flanking enemies into your arc. Compare health lost. The three-foe formation can be cleared by holding attack from spawn.

## Combat lab

Press L to open the lab paused. Select a fighter in the list or click its ground position while paused. Run resumes play. +1 advances one 60 Hz tick. Step advances the specified number (1–600). Try attack issues the selected ability through the normal combat rules and advances one tick. During a locked phase the log shows the rejection. Closing the panel keeps the current pause state. Press P to resume.

### Combat positioning

Open L > Combat positioning. Pick a test group (2, 4, 6 or 10) and press Run. Test group resets the encounter while preserving applied spacing settings. Uncheck AI attacks after choosing the group to isolate movement. Uncheck Hitboxes to see the slot and destination overlays clearly. Gold rings mark reserved slots, blue rings mark free slots, and mint lines show current preferred paths to waypoints. The actor inspector shows slot IDs, starting at zero. A stationary actor can still own a slot.

| Control | Default | Meaning |
| --- | --- | --- |
| Combat slots | 10 | Preferred angles around the target. Never a limit on attackers. |
| Slot radius | 1.65 m | Preferred approach ring. Larger rings stage the approach before closing to weapon range. |
| Separation | 1.16 m | Center distance where soft steering begins. Body collision still applies at zero. |
| Strength | 0.75 | Weight of local avoidance. Lower it to allow tighter groups. |
| Recheck every | 0.32 s | Reservation review interval, rounded to simulation ticks. Shorter intervals react faster. |
| Move tolerance | 0.11 m | Waypoint arrival and target movement threshold. |

Apply spacing changes live. Defaults restores the six spacing fields. Reset clears all runtime overrides. For permanent changes edit positioning in content/arena.json and rebuild.

The simulation module src/positioning.js has no rendering dependencies. A behavior opts in with "positioning": {} and may override separation, strength, interval or tolerance. Omit positioning or set it to false to keep direct pursuit. Count and radius belong to the shared ring. The planner favors nearby open angles and keeps reservations through committed attacks. Stagger, defeat, removal, disabling AI or changing the layout releases reservations. A blocked actor looks for a gap, then waits when boxed in. A free approach or valid attack takes priority over a reserved slot. Steering affects voluntary approach only. Physical contact remains possible during knockback, player collision and tightly packed fights.

Run npm run positioning for the dedicated suite, also included in npm test. Each test group starts in a row. A high-HP player stands still, strafes continuously, or runs a circular input pattern for 12 seconds. The stationary spacing-only pass disables enemy attacks. Near-contact counts sum enemy pairs with under 0.005 m clearance per tick over the final six seconds. Slash coverage uses the actual sector query facing up, without dealing damage. The suite also checks a corner vacancy, attack concurrency with one slot, stagger and profile opt-out. The M1 parity check uses the original direct pursuit and movement settings.

### Attack timing and movement

Press L, select the hero and wide_slash, then open Attack timing & movement. Seconds sets the phase duration. Move % sets the fraction of walking speed available during that phase. Click Apply to next swing, then Run and hold a direction while slashing. Defaults restores just the selected attack's timing and movement. Reset restores the whole arena. Lab overrides last only in the current encounter.

The slash allows 30% speed for 9 windup ticks, 0% for 7 active ticks, and 100% for 14 recovery ticks. Moving does not turn or cancel a swing. Cooldown delays reuse of this ability after recovery and allows movement. AI enemies move toward the player during enabled phases. Cleave stays stationary by default.

To keep edits, change windup, active, recovery, cooldown and the movement object in content/arena.json, then run npm run build. Missing movement percentages default to zero. Active must be positive. The other durations can be zero.

Quick stagger test

1. Clear foes, uncheck AI, set Qty to 3 and spawn at X 0, Z -0.5.
2. Select #0 hero, click Try attack, then Step with 10 ticks.
3. Check that all three have 24 HP and stagger. Repeat after Reset with Foe stagger off. They should take the same damage without interruption.

The white ring marks the selection. Yellow circles and lines show collision and facing. Colored outlines preview attacks and filled zones indicate windup or active phases. The blue circle on a selected enemy shows its AI trigger distance for the selected ability. Gold halos indicate stagger.

Use Pick point to choose the center of a horizontal spawn row. Positions must be clear. Empty encounters stay open in the lab. Restoring HP can revive an actor. AI attacks controls new automated attacks, leaving pursuit enabled. Disabling statuses clears active effects. FX controls new impact flashes. Filter the last 200 events by text or actor ID. Range and effect edits apply to every ability referencing that definition. Closing the panel keeps overrides until Reset or a new encounter. No lab edit writes to disk.

## Development

Use Node 16.14+ with npm. Dependencies are already installed here. In a clean copy use npm ci. On Windows use npm.cmd if PowerShell blocks npm.ps1.

- npm test runs tests/combat.js without a browser.
- npm run build embeds content, modules and Three.js into ElementalBlade.html. Rebuild after edits. The standalone build uses native ES modules through an embedded import map. Use a current desktop browser.
- npm start serves index.html at http://127.0.0.1:5173 for source edits. Reload after changes. The test environment blocked loopback connections, so use the standalone build here.
- In browser developer tools, blade.inspect() returns a copy of the current state. console.table(blade.events()) shows the last 200 events. Match hit and interrupted events by execution ID. Actor 0 is the player. The yellow halo signals stagger. The colored floor sectors show windup and active coverage.

## Editing content

content/arena.json schema 2 contains the arena half-extents, policies, actors, abilities, behaviors, effects and spawns. IDs must be unique per list. Each spawn is [definition ID, x, z]. Exactly one spawned actor must have team player. Keep five enemy slots for the existing selector. To make a quick variant, duplicate sentinel in actors, rename the copy scout, change speed to 3 and replace the first sentinel ID in spawns with scout. Rebuild and select one foe. Asset IDs knight and guardian select procedural models.

Speeds and push are meters per second, radius and range are meters, angle is full width in degrees. Times are seconds. Positive durations round to at least one tick at 60 Hz. Zero skips an optional duration. Active time must be positive. To test burn append "burn" to the wide_slash effects array. The first pulse occurs after one interval. Refresh extends expiry without delaying the next pulse. A pulse due on the expiry tick applies before removal.

## Simulation

src/content.js validates definitions. src/sim.js coordinates ai.js, movement.js, combat.js and effects.js and accepts one command per actor per tick, with the last command winning. Calling step advances one tick until the encounter ends. No randomness is used. src/main.js handles browser time and input. src/render.js only reads views and events.

Each tick advances timers, evaluates the first eligible AI rule against pre-movement positions, applies commands in spawn order, moves and separates circles on XZ, then collects sector versus circle contacts. Facing is measured from +Z toward +X. Each active execution remembers its victims. Contacts resolve in attacker then victim order. Same-tick strikes trade. Effects and defeat follow, with player defeat taking priority on a draw. A stagger clears the execution and blocks the next action until its timer expires. Defeated actors remain inspectable and leave collision immediately. Reset replaces the simulation.

## Ability authoring

Actor abilities are ordered IDs. Normal input uses the first. AI chooses the first ready one in reach. Each ability has its own cooldown, hitbox ID (sector or circle) and effects list. Each effect has one type (damage, stagger, push or periodicDamage). Test another owned ability through the lab or enqueue({attack:true, abilityId:"wide_slash"}). There is no automatic combo chain. Future opening hits can reference only wide_slash_impact and a finisher can add wide_slash_stun. Omit push too when the target should stand its ground.

## Changelog | M2

Split the original simulation and moved debug edits into debug.js. Added lab.js and temporary per-session settings. Migrated arena.json to schema 2. npm run parity restores the original zero movement profile in memory and compares nine scripted encounter traces against the M1 build. It is a baseline for these exact defaults and may change after intentional balance edits.

## Changelog | 0.1

Provisional physical melee. Idle or moving actors can begin windup, then active, then recovery. Facing locks throughout. Movement is set per phase. Cooldown starts on completion. No voluntary cancels. Enemies stagger on hit and can interrupt allies without friendly HP damage. The player takes damage and push without forced stagger by default. Edit policy flags to compare. No automatic stagger immunity. Burn is opt-in.

Verified 11 headless checks and a Chrome standalone playthrough including a three-target hit, victory, reset, five-foe selection, movement and pause. The browser test used software WebGL. No GPU performance benchmark. Charges, bots, replay and rewind are later milestones.

## M2 verification

17 headless tests passed and nine default encounter traces matched. Chrome verified lab spawn, AI toggle, a three-target slash, single step, burn, range override, reset to 2.4 m and a normal victory. Standalone build tested, local HTTP access restricted in this environment.
