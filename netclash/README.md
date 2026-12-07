# Netclash

An isometric combat prototype with a three-hit sword combo, a dodge with a perfect-dash window, and a charged area burst. Every third wave includes a brute.

## Play locally

From the repository root, run `python3 -m http.server 3000` and visit `http://localhost:3000/netclash/`. GitHub Pages serves the same files. The browser needs WebGL, native JavaScript modules, and access to the existing Three.js r128 CDN script.

| Action | Keyboard | Standard gamepad | Touch |
| --- | --- | --- | --- |
| Start or retry | Focus the button and press Enter | South face button or Start | Start or Retry |
| Move | WASD or arrows | Left stick | Drag the left side |
| Sword combo | Tap or hold J | Tap or hold south or west face button | Tap or hold Attack |
| Dash | K or Space | East face button or right bumper | Dash |
| Burst at full energy | L | North face button or right trigger | Burst |

## Develop and verify

Start with [the architecture guide](AGENTS.md) to add enemies, tune an instance, or implement an ability. For simulation regressions, run `node tools/combat.test.mjs` from this directory using Node 22.7+ or Node 24. The checks use Node's built-in test runner. The browser game requires no installation or build step.

For a browser smoke test, start a wave, hold Attack through the combo, cross the arena with the stick or keyboard, and dash through an incoming strike. Check the perfect-dash text and energy gain, spend a full bar on Burst, then retry after defeat. Exercise a shooter and brute in addition to the initial chaser wave.

The pre-refactor prototype is recoverable from commit `5a4c5d9847d74e6c664a5ec4f3d2a9328261f377`. From the repository root, `git show 5a4c5d9:netclash/index.html > /tmp/netclash-original.html` extracts its single playable file.
