# Netclash

An isometric combat prototype with a three-hit sword combo, a dodge with a perfect-dash window, and a charged area burst. The enemy roster is Mettaur, Canodumb and Swordy, plus a lab-only Classic Mettaur that slides to line up and sends a travelling shockwave; the earlier generic enemies are retired.

## Play locally

From the repository root, run `python3 -m http.server 3000` and visit `http://localhost:3000/netclash/`. GitHub Pages serves the same files. The browser needs WebGL, native JavaScript modules, and access to the existing Three.js r128 CDN script.

| Action | Keyboard | Standard gamepad | Touch |
| --- | --- | --- | --- |
| Choose a mode, retry | Focus a button and press Enter | D-pad, then south face button | Survival, Combat Lab or Retry |
| Move | WASD or arrows | Left stick | Drag the left side |
| Sword combo | Tap or hold J | Tap or hold south face button | Tap or hold Attack |
| Blaster | Tap or hold I | Tap or hold west face button | Tap or hold Blast |
| Summon the next wave (lab) | none | Left bumper | none |
| Dash | K or Space | East face button or right bumper | Dash |
| Burst at full energy | L when no chips are queued | North face button | Top button when no chips are queued |
| Use the next chip (hold MiniBomb to aim) | L | Right trigger | Top button, labelled with the chip |
| Open or close the chip menu | C | Left trigger | Chips |
| Open or close the lab panel | Escape | Select or Start (east also closes) | Lab, or the panel's ✕ |
| Return to the main menu | Menu button | Select in survival | Menu |

With the lab panel open, the D-pad moves between controls and changes values, and the south face button activates. Movement and attacks from the controller resume when the panel closes.

## Battle chips (temporary testing system)

The chip menu pauses combat. Add any of the eight chips any number of times, reorder them, and close it to fight. Each use removes the front chip; Refill in the menu brings used chips back, as does retrying or resetting. Tap the chip button to throw MiniBomb straight ahead, or hold it, steer the marker and release; dash cancels without spending the chip. There are no cooldowns, draws, gauge or codes.

Damage defaults are Mega Man Battle Network 6's original values; geometry and timing are Netclash's own and adjustable in the lab's Chips tab. For a new chip, use its BN6 damage, or its original game's value with the source noted in `src/config/chips.js`.

## Boss: Ballast

Combat Lab, Test tab, **Fight Ballast**. A walking diving bell with an anchor, fought alone.

| Attack | From phase | Windup | Damage | Notes |
| --- | --- | --- | --- | --- |
| Shockwave | 1 | 0.7 s | 15 | Travels along the floor; holes and pillars stop it |
| Anchor Swing | 1 | 0.45 s | 25 | Wide close hit, heavy knockback |
| Deep Slam | 2 | 1.2 s | 20 | Cracks up to 7 cells, 24 damaged cells at most |
| Anchor Throw | 3 | 0.6 s | 22 | Flies over holes |

Phase 2 starts at 70% health and phase 3 below 40%, where recovery is 20% shorter. Cracked ground holds until you step off it, then becomes a hole. A wave stops entirely if any part of its width reaches a hole. A cell of ground along each wall and around each pillar never breaks, so lab arenas smaller than 18 cannot crack at all.

## Combat lab

Choose Combat Lab on the main menu. It has no automatic waves: load one of the ten preset fights or spawn enemies yourself, adjust player and enemy values, and compare against Survival, which always uses the default values. Lab settings last until the page reloads, so export them to keep them.

## Develop and verify

Start with [the architecture guide](AGENTS.md) to add enemies, tune an instance, or implement an ability. For simulation regressions, run `node tools/combat.test.mjs` from this directory using Node 22.7+ or Node 24. The checks use Node's built-in test runner. The browser game requires no installation or build step.

For a browser smoke test, start a wave, hold Attack through the combo, cross the arena with the stick or keyboard, and dash through an incoming strike. Check the perfect-dash text and energy gain, spend a full bar on Burst, then retry after defeat. In the Combat Lab, load each preset fight and check that every red warning matches where damage lands.

The pre-refactor prototype is recoverable from commit `5a4c5d9847d74e6c664a5ec4f3d2a9328261f377`. From the repository root, `git show 5a4c5d9:netclash/index.html > /tmp/netclash-original.html` extracts its single playable file.
