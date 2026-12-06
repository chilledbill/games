/* =====================================================================
   SPRITE DATA  - which picture, and where each animation sits in it
   ---------------------------------------------------------------------
   To swap art:
     1. Replace the PNG in the sprites folder (or point `image` at a
        new file). Characters should face RIGHT; the game flips them.
     2. Set frameW / frameH to the size of one frame.
     3. For each animation: `row` is which row of the sheet (0 = top),
        `frames` is how many frames sit in that row, `fps` is speed.
     4. originX / originY is the pixel in a frame that sits on the
        ground (usually between the feet).
   Wind-up and attack frames are stretched to fit the attack timing in
   the preset, so their fps is ignored.
   ===================================================================== */
var SPRITE_DATA = {
  player: {
    image: 'sprites/player.png?v=' + window.JUICE_KIT_VERSION,
    frameW: 40, frameH: 40,
    originX: 20, originY: 35,
    anims: {
      idle:   { row: 0, frames: 4, fps: 5,  loop: true },
      run:    { row: 1, frames: 6, fps: 12, loop: true },
      windup: { row: 2, frames: 2 },
      attack: { row: 3, frames: 3, smearFrame: 0 },   // frame 0 is the smear
      hurt:   { row: 4, frames: 2, fps: 10 },
      death:  { row: 5, frames: 5, fps: 8 }
    }
  },
  enemy: {
    image: 'sprites/enemy.png?v=' + window.JUICE_KIT_VERSION,
    frameW: 32, frameH: 32,
    originX: 16, originY: 29,
    anims: {
      idle:   { row: 0, frames: 2, fps: 3, loop: true },
      run:    { row: 1, frames: 4, fps: 10, loop: true },
      windup: { row: 2, frames: 2 },               // stretched to the hurt preset's wind-up time
      attack: { row: 3, frames: 2 },
      hurt:   { row: 4, frames: 2, fps: 10 },
      death:  { row: 5, frames: 4, fps: 10 }
    }
  },
  dummy: {
    image: 'sprites/dummy.png?v=' + window.JUICE_KIT_VERSION,
    frameW: 32, frameH: 32,
    originX: 16, originY: 30,
    anims: {
      idle: { row: 0, frames: 2, fps: 2, loop: true },
      hurt:  { row: 1, frames: 2, fps: 12 },
      death: { row: 2, frames: 4, fps: 12 }
    }
  }
};
