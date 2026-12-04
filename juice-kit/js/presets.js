/* =====================================================================
   JUICE PRESETS  (data only, no code)
   ---------------------------------------------------------------------
   A preset is a recipe for how one kind of hit feels.
   Every effect has:
     on        true/false switch
     strength  multiplier (1 = as designed, 0.5 = half, 2 = double)
   plus its own numbers. Times are in seconds, distances in pixels
   (world pixels, the same size as one sprite pixel).

   Stage 1 contains only the "light" preset. Heavy, kill and hurt
   presets arrive in later stages.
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
  }
};
