# AGENTS.md: guide for AI agents working on Wind Ninja

Read `README.md` first for layout, the game loop and how to add things. Goal of this codebase:
**maintainable by a solo developer without AI. Simple and readable beats clever.**

## Architecture rules

- Native ES modules, no build step, no framework, no ECS. Must run on GitHub Pages.
- Layers import downwards only (config/core -> entities/systems -> abilities -> rendering -> main). No cycles.
  `systems/Hazards.js` must not import abilities; ability-specific hazard effects live in the ability file.
- Gameplay (entities, systems, abilities, core) must never import `rendering/` or touch the DOM canvas.
- Shared state lives in the `game` singleton (`core/GameState.js`). Do not add other globals.
- All balance numbers live in `config/Balance.js`. The tuning panel edits the same `tuning` object gameplay
  reads. Never hard-code a number gameplay depends on elsewhere.
- Enemies are a base class `Enemy` with subclasses. Enemy types and states are named constants
  (`ENEMY_TYPE_*`, `STATE.*`), never bare numbers or strings.
- `classic/` is a frozen older build. Do not edit it.

## Coding standards

- Descriptive names (`updraftCooldown`, not `uc`). No single-letter names except trivial loop indices.
- One statement per line. No nested ternaries. No clever one-liners.
- Named constants for magic numbers, with the unit in a comment (px, px/s, seconds).
- JSDoc on exported functions and classes. Comment *why* (design decisions), not *what*.
- Format with prettier (`.prettierrc.json`); keep eslint `no-undef` clean.

## Known rough spots

`systems/Ambient.js`, `rendering/Scenery.js` and `rendering/HUD.js` are ported from the single-file version
with light cleanup only (names and formatting are less polished than elsewhere). Improve them gradually and
re-run the replay check.

## Before you finish any change

1. `npm test` must pass.
2. For anything that could change behaviour or visuals, run `node tests/replay/replay.mjs check`
   (needs Playwright). If the change is intended, run `record` and say so.
3. Do not say a feature is verified unless a test or a run actually exercised it.
4. Add a CHANGELOG entry. Do not start new features (e.g. melee) unless asked.
