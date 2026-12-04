# Juice Kit: working rules

A reusable 2D sprite "hit feel" kit. Not a full combat game. The owner (Joe) is new to tools like this: explain things in plain language.

## Tech rules
- Must run by double-clicking `index.html` (file://) and on GitHub Pages.
- Plain `<script>` tags only: no modules, libraries, server, fetch of local files, or build step.
- Inputs: mouse + keyboard, controller, mobile touch.
- Keep effects, drawing, input, demo scene and preset data in separate files.
- `js/juice-core.js` holds timing effects only and never draws, so a 3D version can reuse it.
- The game makes one `Juice.update(dt)` call per frame and one `Juice.hit(...)` call per hit
  (plus one `Juice.attack(...)` when an attack starts).
- Sprites are swappable: replace the PNG and edit `js/sprite-data.js`.
- Original art and sounds only. Match the impact of Katana ZERO, Hyper Light Drifter,
  Streets of Rage 4, Nuclear Throne without copying their art or sounds.

## How to work
- Build one stage at a time:
  1. Test scene and one light hit that feels great, with basic on/off and pause
  2. Heavy and kill hits (+ per-effect switches and strength sliders, moved up from stage 4 by Joe)
  3. Getting hit and the weak enemy
  4. The rest of tuning (reduced shake/flash option) and debugging
  5. Named presets and README (export/import moved up into 0.2.3 by Joe)
- After each stage, stop and report: what changed, how to try it, and 3 things to judge. Wait for feedback.
- Every change must make a noticeable difference.
- Test in a real browser before saying it works, and say what couldn't be tested.
- Ask before adding anything not in the spec. Put ideas in `PARKED.md` instead.
- Work on the `juice-kit` branch. Joe's standing rule: merge every tested update into `main` without asking,
  then tell him it's live (give a `?v=` link because Pages caches index.html for ~10 minutes).
- When adding an effect, also add its explanation to `js/guide-data.js`.
- Pages serves `main` only. Bump `JUICE_KIT_VERSION` in `index.html` (it also busts the browser cache
  for every script and sprite; bump the `?v=` on errors.js too) and add a `CHANGELOG.md` entry for each stage.
