/* =====================================================================
   JUICE PRESETS  (data only, no code)
   ---------------------------------------------------------------------
   A preset is a recipe for how one kind of hit feels.
   Every effect has:
     on        true/false switch
     strength  multiplier (1 = as designed, 0.5 = half, 2 = double, slider goes to 5)
   plus its own numbers. Times are in seconds, distances in pixels
   (world pixels, the same size as one sprite pixel).

   light  - quick attack
   heavy  - slow, big attack
   kill   - used instead of light/heavy when the hit is the final blow
   hurt   - the player getting hit (also drives the enemy's own swing)
   ===================================================================== */
var JUICE_DEFAULT_PRESETS = {
  light: {
    label: 'Light',

    // How long each part of the attack lasts (game timing, not juice).
    timing: { windup: 0.09, active: 0.07, recovery: 0.14 },

    // --- WIND-UP: the moment before the swing -------------------------
    anticipation: { on: true, strength: 1, squash: 0.16, pullBack: 2 },  // crouch + lean back

    // --- SWING ---------------------------------------------------------
    smear:    { on: true, strength: 1 },                       // use the blurred smear frame
    slashArc: { on: true, strength: 1, radius: 24, thickness: 9, arc: 160, life: 0.16 },
    lunge:    { on: true, strength: 1, distance: 7 },
    whoosh:   { on: true, strength: 1, volume: 0.35, pitch: 1.15 },

    // --- IMPACT --------------------------------------------------------
    hitStop:  { on: true, strength: 1, time: 0.07 },           // whole game freezes
    slowMo:   { on: false, strength: 1, speed: 0.45, time: 0.2 }, // off by default: brief slow-down after the freeze
    flash:    { on: true, strength: 1, time: 0.08 },           // victim turns white
    burst:    { on: true, strength: 1, size: 20, life: 0.13 }, // white star at contact point
    shake:    { on: true, strength: 1, amount: 0.32 },         // 0..1 "trauma"
    kick:     { on: true, strength: 1, distance: 5 },          // camera nudged in hit direction
    zoom:     { on: true, strength: 1, amount: 0.035, time: 0.16 },
    sound:    { on: true, strength: 1, volume: 0.8, pitch: 1.1, pitchVariation: 0.08 },
    rumble:   { on: true, strength: 1, weak: 0.5, strong: 0.25, time: 0.09 },

    // --- REACTION ------------------------------------------------------
    knockback:   { on: true, strength: 1, distance: 16 },
    victimShake: { on: true, strength: 1, amount: 2.5 },       // victim jitters during the freeze
    squash:      { on: true, strength: 1, amount: 0.3 },       // victim squash and stretch
    sparks:      { on: true, strength: 1, count: 8, speed: 300, spread: 70, life: 0.22 },
    numbers:     { on: true, strength: 1, rise: 22, life: 0.6 }
  },

  heavy: {
    label: 'Heavy',
    timing: { windup: 0.24, active: 0.09, recovery: 0.26 },

    anticipation: { on: true, strength: 1, squash: 0.26, pullBack: 5 },

    smear:    { on: true, strength: 1 },
    slashArc: { on: true, strength: 1, radius: 30, thickness: 15, arc: 210, life: 0.22 },
    lunge:    { on: true, strength: 1, distance: 15 },
    whoosh:   { on: true, strength: 1, volume: 0.5, pitch: 0.75 },

    hitStop:  { on: true, strength: 1, time: 0.13 },
    slowMo:   { on: false, strength: 1, speed: 0.35, time: 0.3 },
    flash:    { on: true, strength: 1, time: 0.12 },
    burst:    { on: true, strength: 1, size: 32, life: 0.18 },
    shake:    { on: true, strength: 1, amount: 0.55 },
    kick:     { on: true, strength: 1, distance: 10 },
    zoom:     { on: true, strength: 1, amount: 0.07, time: 0.24 },
    sound:    { on: true, strength: 1, volume: 1.0, pitch: 0.78, pitchVariation: 0.06 },
    rumble:   { on: true, strength: 1, weak: 0.6, strong: 0.8, time: 0.18 },

    knockback:   { on: true, strength: 1, distance: 38 },
    victimShake: { on: true, strength: 1, amount: 4 },
    squash:      { on: true, strength: 1, amount: 0.45 },
    sparks:      { on: true, strength: 1, count: 16, speed: 420, spread: 85, life: 0.3 },
    numbers:     { on: true, strength: 1, rise: 30, life: 0.8 }
  },

  // The final blow. Replaces light/heavy for the hit that kills.
  kill: {
    label: 'Kill',
    timing: { windup: 0, active: 0, recovery: 0 },   // not an attack, only a hit

    hitStop:  { on: true, strength: 1, time: 0.24 },           // longer freeze
    slowMo:   { on: true, strength: 1, speed: 0.25, time: 0.55 }, // then slow motion that eases back
    flash:    { on: true, strength: 1, time: 0.2 },
    burst:    { on: true, strength: 1, size: 40, life: 0.22 },
    deathBurst: { on: true, strength: 1, size: 56, life: 0.45 }, // big ring + rays where the victim dies
    shake:    { on: true, strength: 1, amount: 0.75 },
    kick:     { on: true, strength: 1, distance: 12 },
    zoom:     { on: true, strength: 1, amount: 0.1, time: 0.5 },
    sound:    { on: true, strength: 1, volume: 1.1, pitch: 0.65, pitchVariation: 0.05 },
    deathSound: { on: true, strength: 1, volume: 0.9 },         // low boom + crumble tail
    rumble:   { on: true, strength: 1, weak: 1, strong: 1, time: 0.35 },

    knockback:   { on: true, strength: 1, distance: 18 },
    victimShake: { on: true, strength: 1, amount: 5 },
    squash:      { on: true, strength: 1, amount: 0.5 },
    sparks:      { on: true, strength: 1, count: 24, speed: 480, spread: 120, life: 0.35 },
    numbers:     { on: true, strength: 1, rise: 36, life: 1.0 },
    debris:      { on: true, strength: 1, count: 16, speed: 85, life: 6 },   // chunks that bounce and stay a while
    floorMarks:  { on: true, strength: 1, size: 22, life: 12 }               // scuff and slash mark on the floor
  },

  // The PLAYER getting hit. Different on purpose: red, a sharp warning sound,
  // and a moment of invincibility so hits don't stack up unfairly.
  // Its wind-up / swing effects are used for the enemy's attack.
  hurt: {
    label: 'Hurt',
    timing: { windup: 0.42, active: 0.1, recovery: 0.45 },   // the enemy's bite: long, readable wind-up

    anticipation: { on: true, strength: 1, squash: 0.22, pullBack: 3 },
    lunge:    { on: true, strength: 1, distance: 12 },
    whoosh:   { on: true, strength: 1, volume: 0.3, pitch: 0.9 },

    hitStop:  { on: true, strength: 1, time: 0.09 },
    flash:    { on: true, strength: 1, time: 0.16, color: '#ff3b3b' },   // red, not white
    shake:    { on: true, strength: 1, amount: 0.45 },
    kick:     { on: true, strength: 1, distance: 7 },
    hurtSound:{ on: true, strength: 1, volume: 0.8 },          // its own sound, not the hit sound
    rumble:   { on: true, strength: 1, weak: 0.9, strong: 0.5, time: 0.2 },
    vignette: { on: true, strength: 1, alpha: 0.45, time: 0.35 }, // red glow around the screen edge

    knockback:   { on: true, strength: 1, distance: 22 },
    victimShake: { on: true, strength: 1, amount: 2.5 },
    squash:      { on: true, strength: 1, amount: 0.25 },
    numbers:     { on: true, strength: 1, rise: 20, life: 0.7, color: '#ff6b6b' },
    invincible:  { on: true, strength: 1, time: 0.8 }          // can't be hit again; sprite blinks
  }
};
