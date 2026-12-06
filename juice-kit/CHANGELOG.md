# Changelog

## 0.3.0 - Stage 3: getting hit and the weak enemy
- Weak enemy: a horned purple mite (original placeholder sprites in sprites/enemy.png). It waits in
  the bottom-right corner, chases you when you get close, winds up a slow, readable bite, and bites.
  It takes your light and heavy hits (30 health) and dies with the Kill preset, then a new one pops
  in 3 seconds later.
- New Hurt preset for when YOU get hit: red flash (not white), its own hurt sound, red screen flash,
  shake, camera kick, knockback, rumble, red damage numbers and invincibility with a blinking sprite.
  Getting hit cancels your swing and staggers you briefly.
- The enemy's wind-up, lunge and whoosh use the Hurt preset too, so you can tune how readable its
  attack is.
- Tune panel: a Hurt tab with sliders for every effect, and a Hurt fire button that hits you.
- Guide: explanations for Hurt sound, Red screen flash and Invincibility blink.
- Compare view: the enemy is mirrored into the second room too.

## 0.2.7 - Bigger slider range
- Strength sliders now go from 0 to 5 (was 0 to 2). The left half of each slider still covers 0 to 1
  in fine steps; the right half covers 1 to 5.
- The number next to each slider is now a box: tap it and type any value from 0 to 10.
- Squash effects are capped so very high strengths can't flip a sprite inside out.

## 0.2.6 - Compare view (Joe's idea)
- Compare button in the top bar: off / defaults / no juice. Turns on a second copy of the room that
  gets your exact moves and hits at the same time, but with the original presets.js numbers or
  with no juice at all. Your tuning is labelled YOUR TUNING; the copy is labelled DEFAULTS or NO JUICE.
- Phone held upright: the two rooms stack top and bottom. Wider screens: whichever of stacked or
  side by side makes the rooms bigger.
- Only your room makes sound and controller rumble, so you don't hear everything twice.
- Under the hood: Juice.create() and Juice2D.create() make extra independent copies of the kit.

## 0.2.5 - Effect guide
- New guide.html page explaining every juice effect in plain language: what it does, why it feels
  good, what the strength slider changes, what each number means (with the current Light / Heavy /
  Kill values) and a tuning tip.
- Open it with the Guide button in the top bar, or tap any effect's name in the Tune panel to
  jump straight to it (opens in a new tab so your tuning isn't lost).
- The guide text lives in js/guide-data.js. The page warns if an effect has no explanation yet.

## 0.2.4 - Slow motion
- Speed button in the top bar: 1x, ½x, ¼x, 1/10x. Slows the whole scene so you can study a hit.
- Step button (shows while paused): moves the game forward one frame per tap.
- Slow motion is now also an effect in the Light and Heavy presets (off by default, turn it on in Tune).

## 0.2.3 - Isolate column, export and import (moved up from stage 5 at Joe's request)
- Iso column in the Tune panel replaces the S button: tick one or more effects and ONLY those play,
  on every kind of hit. Your on/off switches are left alone. "Clear" brings everything back.
- Export / Import (button at the bottom of the Tune panel):
  save a settings file, copy all settings, copy one preset as code for js/presets.js,
  load a settings file, or paste settings / preset code to import. Works from a double-clicked
  file, GitHub Pages and phones.
- New file js/juice-io.js holds the export/import logic, separate from the panel.
- On narrow phone screens the Tune panel now fills the width.

## 0.2.2 - Fix for old cached files
- Script and sprite files now load with the version number attached, so a browser that saw an
  older version can't mix old and new files (that caused an "addEventListener" error on Pages).

## 0.2.1 - Fire presets on the dummy
- "Fire on dummy" buttons (Light, Heavy, Kill) at the top of the Tune panel, so you can trigger
  any hit, including the kill, whenever you want. Moved up from stage 4 at Joe's request.
  Light and Heavy test hits don't use up the dummy's health; Kill always breaks it.
- Solo button (S) on every effect: turns every other effect in that preset off so you can judge
  one effect alone. Tap S again to put the switches back the way they were. (Joe's idea.)

## 0.2.0 - Stage 2: heavy and kill hits, plus tuning sliders
- Heavy attack: K, right click, controller B/Y, or the HEAVY touch button. Longer wind-up,
  bigger lunge, arc, freeze, shake, knockback and a deeper sound.
- Kill hit: the final blow uses the kill preset instead: a longer freeze, then slow motion that
  eases back, a death burst, a death sound, debris that bounces and stays, and floor marks.
- The dummy has 60 health, breaks apart on the kill hit and pops back 2.5 seconds later.
- Tuning panel (Tune button): a switch and a 0 to 2 strength slider for every effect in the
  light, heavy and kill presets, with "Reset this preset" and "Reset all". Moved earlier
  from stage 4 at Joe's request.

## 0.1.0 - Stage 1: test scene and one light hit
- Test room with a hooded player and a training dummy (original placeholder sprites).
- Light attack with wind-up squash, smear frame, slash arc, small lunge and whoosh.
- Impact: hit stop, white flash, impact burst, screen shake, camera kick, zoom punch,
  three-layer hit sound with pitch variation, controller rumble.
- Reaction: knockback, victim shake, squash and stretch, sparks, damage numbers.
- Juice on/off switch (button or O) and pause (button, P, Esc or Start).
- Keyboard + mouse, controller and touch controls.
- Errors show on screen in a red box.
