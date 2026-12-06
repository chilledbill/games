/* =====================================================================
   GUIDE TEXT  - plain-language explanation of every juice effect
   ---------------------------------------------------------------------
   Used by guide.html. Keys match the effect names in js/presets.js.
   When you add an effect to a preset, add its explanation here too
   (the guide page warns about any effect that has no entry).

   For each effect:
     name      what the Tune panel calls it
     moment    when it happens
     what      what you see or hear
     why       why it makes a hit feel good
     strength  what the strength slider does
     numbers   what each number in presets.js means
     tip       a tuning tip
   ===================================================================== */
var JUICE_GUIDE = {
  intro: [
    '"Juice" is all the small extra feedback that makes a hit feel like it really landed: a tiny freeze, a flash, a shake, a sound. None of it changes the rules of the game. It only changes how the hit feels.',
    'Each effect below has a switch (on or off) and a strength slider in the Tune panel. Strength 1 is the number in js/presets.js, 0 is none, 2 is double and the slider goes up to 5. Tap the number next to a slider to type any value up to 10. The left half of each slider covers 0 to 1 in fine steps; the right half covers 1 to 5. The numbers listed under each effect are the ones you can change in js/presets.js, or by exporting, editing and importing.',
    'A good way to learn them: open Tune, tick Iso on one effect so only it plays, then use the Fire buttons and the Speed button to watch it slowly. Light, Heavy and Kill fire at the dummy; Hurt hits you.'
  ],

  moments: [
    { key: 'windup', title: 'Wind-up', text: 'The moment before the swing. It tells the player a hit is coming.' },
    { key: 'swing', title: 'Swing', text: 'The attack itself, before it touches anything.' },
    { key: 'impact', title: 'Impact', text: 'The instant the hit connects. Most of the "punch" comes from here.' },
    { key: 'reaction', title: 'Reaction', text: 'What the thing you hit does afterwards.' }
  ],

  effects: {
    anticipation: {
      name: 'Anticipation squash', moment: 'windup',
      what: 'The attacker crouches (gets wider and shorter) and leans back a little before swinging, then springs the other way when the swing starts.',
      why: 'A small "load up" before an action makes the release feel stronger, the same way a spring looks more powerful when you see it compressed first.',
      strength: 'How deep the crouch and how far the lean back.',
      numbers: { squash: 'How much wider and shorter the body gets (0.2 = 20%).', pullBack: 'How many pixels the attacker leans back.' },
      tip: 'Heavy attacks want more than light ones. Too much makes fast attacks feel sluggish.'
    },
    smear: {
      name: 'Smear frame', moment: 'swing',
      what: 'During the fastest part of the swing, the sprite shows a blurred, stretched blade instead of a sharp one.',
      why: 'Your eye can\'t follow a really fast swing, so a smear reads as speed. Animators have used this trick in cartoons for decades.',
      strength: 'On or off only. Strength has no effect.',
      numbers: {},
      tip: 'The smear art is a frame in the sprite sheet (attack row, frame 0). Swap the art and keep the frame.'
    },
    slashArc: {
      name: 'Slash arc', moment: 'swing',
      what: 'A bright curved trail that sweeps along the path of the blade and fades out.',
      why: 'It shows exactly where the attack reaches, and gives the swing a shape you can see even when the sprite is small.',
      strength: 'Bigger and thicker arc.',
      numbers: { radius: 'How far from the attacker the arc sits, in pixels.', thickness: 'How thick the arc is at its front edge.', arc: 'How wide the sweep is, in degrees.', life: 'How long the trail stays, in seconds.' },
      tip: 'Match the arc to the real hit area, or players will feel cheated.'
    },
    lunge: {
      name: 'Lunge', moment: 'swing',
      what: 'The attacker steps forward a few pixels as they swing.',
      why: 'Putting the body behind a hit makes it feel committed and heavy, and closes small gaps to the enemy.',
      strength: 'How far the step goes.',
      numbers: { distance: 'Total step distance in pixels.' },
      tip: 'Big lunges on light attacks make combos drift across the room.'
    },
    whoosh: {
      name: 'Whoosh sound', moment: 'swing',
      what: 'A short airy sweep of sound as the weapon moves.',
      why: 'Sound arrives in your brain faster than sight, so the whoosh makes the swing feel fast even before the hit.',
      strength: 'How loud.',
      numbers: { volume: 'Loudness (0 to 1).', pitch: 'Higher is a lighter, faster blade. Lower is a big heavy weapon.' },
      tip: 'Keep it quieter than the hit sound, so the hit is the star.'
    },
    hitStop: {
      name: 'Hit stop (freeze)', moment: 'impact',
      what: 'The whole game freezes for a split second the moment a hit lands. Also called hit pause or hitlag.',
      why: 'This is the single biggest effect. The pause gives your brain time to register the contact, and makes it feel like the weapon pushed against something solid.',
      strength: 'How long the freeze lasts.',
      numbers: { time: 'Freeze length in seconds (0.07 = about 4 frames).' },
      tip: 'Light: about 0.05 to 0.08. Heavy: 0.1 to 0.15. Kill: longer. Past about 0.3 it starts to feel like lag.'
    },
    slowMo: {
      name: 'Slow motion', moment: 'impact',
      what: 'Right after the freeze, the game runs slower for a moment and then speeds back up to normal.',
      why: 'It stretches out a big moment so the player can enjoy it, like a replay. It works best on kills and very heavy hits.',
      strength: 'How slow it gets (and slightly longer above 1).',
      numbers: { speed: 'Game speed at the slowest point (0.25 = quarter speed).', time: 'How long it takes to get back to full speed, in seconds.' },
      tip: 'Off by default on light and heavy, because slowing every hit gets tiring fast.'
    },
    flash: {
      name: 'Hit flash', moment: 'impact',
      what: 'The character that got hit turns solid white for a moment.',
      why: 'It is the clearest possible "this one got hit" signal, readable even in a crowd of enemies. The Hurt preset flashes red instead of white, so you can tell at a glance whether you were hit or did the hitting.',
      strength: 'How long the flash lasts.',
      numbers: { time: 'Flash length in seconds.', color: 'Flash colour (Hurt only, white if not set).' },
      tip: 'Keep it about as long as the freeze, so the white shows while everything is still.'
    },
    burst: {
      name: 'Impact burst', moment: 'impact',
      what: 'A quick white star and ring at the exact point of contact.',
      why: 'It marks where the hit landed, and the sharp shape reads as force.',
      strength: 'Bigger burst.',
      numbers: { size: 'Size in pixels.', life: 'How long it lasts, in seconds.' },
      tip: 'Short and bright beats big and slow.'
    },
    deathBurst: {
      name: 'Death burst', moment: 'impact',
      what: 'A large ring and long rays that race out from the victim on a kill.',
      why: 'It makes a kill look clearly different from a normal hit, so the player knows the fight is over.',
      strength: 'Bigger burst.',
      numbers: { size: 'Size in pixels.', life: 'How long it lasts, in seconds.' },
      tip: 'Only used by the Kill preset.'
    },
    shake: {
      name: 'Screen shake', moment: 'impact',
      what: 'The whole view jitters for a moment, then settles.',
      why: 'It makes the hit feel like it shook the world, not just the enemy.',
      strength: 'How violent the shake is.',
      numbers: { amount: 'Shake energy from 0 to 1. Hits add up, so fast combos shake more.' },
      tip: 'The most common effect to overdo. Some players get queasy, so keep light hits small.'
    },
    kick: {
      name: 'Camera kick', moment: 'impact',
      what: 'The camera gets nudged a few pixels in the direction of the hit, then springs back.',
      why: 'Unlike random shake, it has a direction, so the hit feels like it pushes in the way you swung.',
      strength: 'How far the camera is nudged.',
      numbers: { distance: 'Nudge in pixels.' },
      tip: 'Kick plus a little shake usually feels better than lots of shake.'
    },
    zoom: {
      name: 'Zoom punch', moment: 'impact',
      what: 'The camera zooms in slightly on the hit, then eases back out.',
      why: 'A quick zoom pulls the player\'s attention to the moment, like a camera cut in a film.',
      strength: 'How far it zooms in.',
      numbers: { amount: 'Extra zoom (0.05 = 5% closer).', time: 'How long it takes to ease back, in seconds.' },
      tip: 'Subtle is best. If you notice it consciously, it\'s probably too much.'
    },
    sound: {
      name: 'Hit sound', moment: 'impact',
      what: 'A layered hit sound: a sharp crack, a low thump and a short crunch, all made in code.',
      why: 'Layers give a hit both a bright edge and real weight. A slight random change in pitch on each hit stops it sounding like a robot.',
      strength: 'How loud.',
      numbers: { volume: 'Loudness (0 to 1 or a bit above).', pitch: 'Higher is snappier. Lower is heavier.', pitchVariation: 'How much each hit changes pitch randomly (0.08 = up to 8%).' },
      tip: 'Lower pitch on heavy hits does a lot of the "heavy" feeling.'
    },
    deathSound: {
      name: 'Death sound', moment: 'impact',
      what: 'A deep boom and a crumbly tail, played on top of the hit sound on a kill.',
      why: 'Gives the kill a final, satisfying ending you can hear.',
      strength: 'How loud.',
      numbers: { volume: 'Loudness.' },
      tip: 'Only used by the Kill preset.'
    },
    hurtSound: {
      name: 'Hurt sound', moment: 'impact',
      what: 'A harsh falling buzz with a dull smack, played when YOU get hit.',
      why: 'It sounds nothing like your own hits, so even in a busy fight you know by ear that you took damage.',
      strength: 'How loud.',
      numbers: { volume: 'Loudness.' },
      tip: 'Only used by the Hurt preset. Keep it unpleasant but short: it should warn, not annoy.'
    },
    vignette: {
      name: 'Red screen flash', moment: 'impact',
      what: 'The edges of the screen glow red, with a light red wash over everything, then fade.',
      why: 'Getting hit should feel like a different event from hitting. The red frame says "danger" without hiding the action in the middle.',
      strength: 'How strong the red is.',
      numbers: { alpha: 'How strong the red gets (0 to 1).', time: 'How long it takes to fade, in seconds.' },
      tip: 'Only used by the Hurt preset. Turn it down if you plan to get hit a lot.'
    },
    rumble: {
      name: 'Controller rumble', moment: 'impact',
      what: 'The controller vibrates. Only works with a controller that supports it, and only when the controller was the last thing used.',
      why: 'Lets the player feel the hit in their hands.',
      strength: 'How strong the vibration is.',
      numbers: { weak: 'Strength of the small fast motor (0 to 1).', strong: 'Strength of the big heavy motor (0 to 1).', time: 'How long, in seconds.' },
      tip: 'Use the strong motor for heavy hits and kills, the weak one for light hits.'
    },
    knockback: {
      name: 'Knockback', moment: 'reaction',
      what: 'The victim gets pushed away in the direction of the hit, sliding to a stop.',
      why: 'Shows the force of the hit, and gives the attacker space.',
      strength: 'How far they slide.',
      numbers: { distance: 'Total push distance in pixels.' },
      tip: 'It happens after the freeze, so freeze plus knockback reads as "stop, then BANG".'
    },
    victimShake: {
      name: 'Victim shake', moment: 'reaction',
      what: 'The victim jitters on the spot during the freeze.',
      why: 'Keeps the frozen moment alive. The world stops, but the victim visibly reels.',
      strength: 'How far they jitter.',
      numbers: { amount: 'Jitter in pixels.' },
      tip: 'Without hit stop this is almost invisible, because the freeze is when it happens.'
    },
    squash: {
      name: 'Squash and stretch', moment: 'reaction',
      what: 'The victim squashes flat from the blow, then wobbles back to normal like jelly.',
      why: 'Makes characters feel soft and alive, and exaggerates the force of the blow.',
      strength: 'How much they squash.',
      numbers: { amount: 'How much wider and shorter (0.3 = 30%).' },
      tip: 'Cartoony games can push this a long way. Realistic ones want a little.'
    },
    sparks: {
      name: 'Sparks', moment: 'reaction',
      what: 'Short bright streaks fly out from the hit in the direction of the swing.',
      why: 'Adds energy and shows the direction of the blow.',
      strength: 'More sparks that fly faster.',
      numbers: { count: 'How many.', speed: 'How fast they fly.', spread: 'How wide the spray is, in degrees.', life: 'How long they last, in seconds.' },
      tip: 'Change their colour in js/juice-draw2d.js to suit your game (blood, wood, metal).'
    },
    numbers: {
      name: 'Damage numbers', moment: 'reaction',
      what: 'The damage pops up big over the victim, then floats up and fades.',
      why: 'Tells the player exactly how strong the hit was, and the pop makes big numbers feel rewarding.',
      strength: 'Bigger numbers that float higher.',
      numbers: { rise: 'How far up they float, in pixels.', life: 'How long they stay, in seconds.' },
      tip: 'Many action games leave these off. Try both.'
    },
    invincible: {
      name: 'Invincibility blink', moment: 'reaction',
      what: 'After you get hit, you can\'t be hit again for a short time, and your sprite blinks to show it.',
      why: 'Without it, two quick hits feel like one unfair hit. The blink tells you exactly how long you are safe, so you can escape.',
      strength: 'How long the safe time lasts.',
      numbers: { time: 'Safe time in seconds.' },
      tip: 'Only used by the Hurt preset. Somewhere between 0.5 and 1.5 seconds is common in action games.'
    },
    debris: {
      name: 'Debris', moment: 'reaction',
      what: 'Chunks of the victim fly out, bounce on the floor and stay there for a while.',
      why: 'Leaves proof of the kill in the world, so the fight leaves a mark.',
      strength: 'More chunks that fly further.',
      numbers: { count: 'How many chunks.', speed: 'How hard they fly out.', life: 'How long they stay on the floor, in seconds.' },
      tip: 'The game passes the chunk colours with each hit (debrisColors), so each enemy can break into its own colours.'
    },
    floorMarks: {
      name: 'Floor marks', moment: 'reaction',
      what: 'A dark scuff and a cut appear on the floor where the victim died.',
      why: 'Like debris, it leaves a trace of the fight behind.',
      strength: 'Bigger marks.',
      numbers: { size: 'Size in pixels.', life: 'How long they stay, in seconds.' },
      tip: 'Only used by the Kill preset.'
    }
  }
};
