/**
 * Every number a designer might want to tweak lives here.
 *
 * Units used below:
 *   - distances and positions: logical pixels on the 320x180 scene
 *   - speeds: pixels per second
 *   - times and cooldowns: seconds
 *   - wind "acceleration" values are unitless pushes handed to the wind system
 *
 * Two kinds of values live in this file:
 *   1. Fixed constants (BALANCE, SCENE). Change them here and reload.
 *   2. Live tuning sliders (`tuning`). The tuning panel edits this exact object,
 *      and gameplay code reads it every frame, so a slider takes effect at once.
 */

/** The logical scene size and the playable belt (the walkable strip of street). */
export const SCENE = {
  width: 320,
  height: 180,
  /** Left and right edge of the playable area (x). */
  left: 18,
  right: 302,
  /** Nearest and farthest depth lane the player can walk (y). */
  top: 118,
  bottom: 170,
};

export const BALANCE = {
  player: {
    maxHealth: 8,
    startX: 60,
    startY: 145,
    /** Walk speed in px/s. Depth (y) is slower than sideways (x). */
    walkSpeedX: 85,
    walkSpeedY: 55,
    /** Seconds of stun after being hit, and of invulnerability afterwards. */
    hurtStun: 0.3,
    invulnerableAfterHit: 1.1,
    /** Knockback per point of damage, as sliding speed (px/s) and an instant shove (px). */
    hitSlidePerDamage: 70,
    hitShove: 9,
    /** Sliding speed decays by this factor per second (smaller = stops faster). */
    slideDecayPerSecond: 0.002,
  },

  dodge: {
    duration: 0.24,
    cooldown: 0.8,
    speedX: 230,
    speedY: 120,
    /** Invulnerable for this long when a dodge starts. */
    invulnerableTime: 0.3,
  },

  gust: {
    cooldown: 0.45,
    castTime: 0.22,
    /** How far in front of the player Gust reaches, and how deep each side of the lane. */
    range: 90,
    depth: 15,
    /** The wind box is slightly longer than the hit range so scenery reacts too. */
    windExtraLength: 20,
    windAccelX: 2200,
    windAccelY: -150,
    windLife: 0.35,
    /** Launch: sideways speed, and upward speed (airborne targets get less lift). */
    launchSpeed: 330,
    launchLift: 95,
    launchLiftIfAirborne: 20,
    /** Shove and stagger: sliding speed and how long the target is dazed. */
    shoveSlide: 190,
    shoveDazeTime: 0.4,
    staggerSlide: 45,
    staggerDazeTime: 0.22,
    /** An already-airborne target is only nudged along instead of relaunched. */
    airNudgeShove: 110,
    airNudgeStagger: 35,
    /** Brute: moves a few pixels instead of flying. Launch-distance factor for brutes. */
    bruteStepLaunch: 7,
    bruteStepShove: 4,
    bruteLaunchFactor: 0.7,
    /** Hit-stop (freeze) and screen shake when Gust connects. */
    hitStop: 0.05,
    shake: 2,
  },

  updraft: {
    cooldown: 0.9,
    castTime: 0.18,
    /** How long the visual column lasts, and how far in front of the player it appears. */
    effectTime: 0.3,
    columnOffset: 22,
    /** Reach in front of the player. */
    range: 44,
    liftSpeed: 160,
    liftSpeedBrute: 140,
    windHalfWidth: 24,
    windHeight: 75,
    windAccelY: -2200,
    windLife: 0.4,
  },

  pull: {
    cooldown: 0.9,
    castTime: 0.2,
    effectTime: 0.3,
    range: 115,
    depth: 30,
    windAccelX: 2000,
    windAccelY: -120,
    windLife: 0.35,
    /** Time a caught enemy takes to arrive, and the gap left between caught enemies. */
    dragTime: 0.28,
    landingGap: 24,
    landingGapStep: 10,
    /** A pulled enemy is dazed for this long when it arrives. */
    arrivalDazeTime: 0.5,
    /** A brute is only dragged this many pixels toward you. */
    bruteDragMax: 8,
  },

  physics: {
    /** Downward acceleration for anything airborne (px/s per second). */
    gravity: 330,
    /** Airborne sideways speed kept per second (smaller = slows faster). */
    airDragPerSecond: 0.45,
    /** Landing harder than this speed bounces; softer lands and the enemy goes down. */
    bounceMinSpeed: 70,
    bounceVerticalKeep: 0.4,
    /** Sideways speed kept per bounce, raised to the Ground friction slider. */
    bounceHorizontalKeep: 0.65,
    /** Speed kept (direction reversed) when hitting the side walls or the lane edges. */
    wallBounceKeep: 0.55,
    laneBounceKeep: 0.5,
    /** Sideways speed kept per second while lying down, raised to the Ground friction slider. */
    downSlideKeepPerSecond: 0.01,
    /** Seconds spent lying down before getting up (a brute lies longer), and getting up. */
    downTime: 0.9,
    downTimeBrute: 1.1,
    getUpTime: 0.35,
    /** How long a knocked-out enemy flickers before it is replaced or removed. */
    koTime: 1.1,
    /** Spin speed (radians/s) while reeling in from Pull. */
    reelSpin: 2.5,
    /** An enemy reeled in from the air hovers between these heights, then hangs briefly. */
    reelHeightMin: 24,
    reelHeightMax: 34,
    reelHangSpeed: 70,
    /** Fight-mode replacements drop in from this height. */
    respawnDropHeight: 110,
  },

  collision: {
    /** One enemy flying into another: must be faster than this. */
    crashMinSpeed: 60,
    crashReachX: 14,
    crashReachXBrute: 18,
    crashReachY: 11,
    crashReachZ: 40,
    /** Speed handed to the enemy that is hit, and kept by the one that crashed into it. */
    crashVictimSpeedFactor: 0.8,
    crashSourceSpeedFactor: 0.35,
    /** Crashing into a planted brute: the thug bounces back with this much speed, the brute is unmoved. */
    crashIntoBruteBounce: 0.4,
    /** Crashing into a blocking monk: the thug bounces back with this much speed. */
    crashIntoMonkBounce: 0.5,
    wallSlamCooldown: 0.4,
  },

  enemies: {
    /** Health per enemy type. See src/entities/EnemyTypes.js for the type ids. */
    health: { thug: 5, brute: 10, monk: 8, archer: 4 },
    /** How heavy each type is when physics compares them (multiplied by the Mass slider). */
    mass: { thug: 1, brute: 2.5, monk: 1, archer: 0.8 },
    thug: {
      attackGap: 17,
      attackReach: 34,
      attackLaneTolerance: 5,
      /** The wind-up length comes from the "Thug windup" tuning slider. */
      punchTime: 0.2,
      recoverTime: 0.55,
      approachSpeedX: 42,
      approachSpeedY: 30,
      waitSpeedX: 24,
      waitSpeedY: 18,
      damage: 1,
      lungeReachBehind: 8,
      lungeReachAhead: 20,
      lungeLaneTolerance: 8,
    },
    brute: {
      attackGap: 26,
      attackReach: 30,
      attackLaneTolerance: 10,
      windupTime: 0.85,
      punchTime: 0.18,
      recoverTime: 1.1,
      approachSpeedX: 26,
      approachSpeedY: 20,
      waitSpeedX: 18,
      waitSpeedY: 14,
      damage: 2,
      slamReachBehind: 4,
      slamReachAhead: 40,
      slamLaneTolerance: 18,
    },
    monk: {
      windupTime: 0.5,
      /** A monk who reacts to your Pull winds up faster. */
      counterWindupTime: 0.3,
      thrustTime: 0.24,
      thrustSpeed: 210,
      recoverTime: 1,
      cooldown: 1.7,
      diveTime: 0.8,
      diveDamage: 2,
      startThrustDistance: 46,
      startThrustLane: 6,
      approachSpeedX: 52,
      approachSpeedY: 40,
      approachGap: 38,
      /** How long the staff keeps spinning after blocking a Gust. */
      blockSpinTime: 0.35,
    },
    archer: {
      windupTime: 0.8,
      recoverTime: 0.8,
      cooldown: 2.2,
      /** The archer keeps this distance and only shoots when lined up (lane tolerance in px). */
      keepDistance: 115,
      minShootDistance: 40,
      laneTolerance: 5,
      arrowSpeed: 155,
      arrowHeight: 13,
      speedX: 30,
      speedY: 26,
    },
    /** Seconds after taking a hit before the next attack token can be handed out. */
    attackWaitAfterTokenLost: 0.7,
    attackWaitAfterRecover: 0.8,
    attackWaitAtStart: 1.5,
    /** Enemies waiting their turn stand at this distance from you (plus a bit per enemy type). */
    waitDistanceBase: 60,
    waitDistancePerType: 9,
    waitLaneTop: 8,
    waitLaneSpacing: 19,
  },

  hazards: {
    spikeHeightLimit: 6,
    /** Enemy blast knockback. */
    blastCooldown: 0.8,
    barrelWallCooldown: 0.4,
    arrowDamageToEnemy: 2,
    arrowSpeedReturned: 260,
    /** A barrel's horizontal speed after a Gust, by distance zone. */
    barrelGustSpeed: { launch: 360, shove: 165, stagger: 55 },
    barrelGustLift: { launch: 70, shove: 30, stagger: 0 },
    barrelLiftSpeed: 165,
    barrelPullTime: 0.28,
  },
};

/**
 * Live tuning sliders, shown in the lab and test panels.
 * Each slider is `{ key, label, min, max, default, step }`.
 * `panel` says where the group is shown:
 *   'all' = everywhere, 'street' / 'garden' = lab areas, 'hazards' = test fights.
 */
export const TUNING_GROUPS = [
  {
    title: 'Wind',
    panel: 'all',
    sliders: [
      { key: 'power', label: 'Strength', min: 0, max: 2.5, default: 1.2 },
      { key: 'breeze', label: 'Idle breeze', min: 0, max: 3, default: 0.2 },
    ],
  },
  {
    title: 'Lanterns',
    panel: 'street',
    sliders: [
      { key: 'lanSwing', label: 'Swing amount', min: 0, max: 3, default: 0.6 },
      { key: 'lanWeight', label: 'Weight', min: 0.4, max: 3, default: 1.6 },
      { key: 'lanSettle', label: 'Settle speed', min: 0.1, max: 4, default: 0.2 },
    ],
  },
  {
    title: 'Banners',
    panel: 'street',
    sliders: [
      { key: 'banPush', label: 'Billow', min: 0, max: 3, default: 0.3 },
      { key: 'banFlutter', label: 'Flutter', min: 0, max: 3, default: 0.1 },
      { key: 'banWeight', label: 'Weight', min: 0.3, max: 3, default: 1.4 },
    ],
  },
  {
    title: 'Smoke',
    panel: 'garden',
    sliders: [
      { key: 'smokeAmount', label: 'Amount', min: 0, max: 3, default: 1 },
      { key: 'smokeRise', label: 'Rise speed', min: 0.3, max: 3, default: 1 },
      { key: 'smokeLinger', label: 'Linger', min: 0.4, max: 3, default: 1 },
    ],
  },
  {
    title: 'Fence',
    panel: 'garden',
    sliders: [
      { key: 'rattle', label: 'Rattle', min: 0, max: 3, default: 1 },
      { key: 'tough', label: 'Toughness', min: 1, max: 6, default: 2 },
    ],
  },
  {
    title: 'Cherry tree',
    panel: 'garden',
    sliders: [
      { key: 'sway', label: 'Branch sway', min: 0, max: 3, default: 1 },
      { key: 'petals', label: 'Petals shed', min: 0, max: 3, default: 1 },
    ],
  },
  {
    title: 'Gust',
    panel: 'hazards',
    sliders: [
      // Distance zones in front of the player: closer than "launch" = launched,
      // up to "shove" = pushed back, farther = staggered.
      { key: 'gustClose', label: 'Launch range', min: 15, max: 90, default: 40, step: 1 },
      { key: 'gustMid', label: 'Shove range', min: 20, max: 90, default: 65, step: 1 },
    ],
  },
  {
    title: 'Collisions',
    panel: 'hazards',
    sliders: [
      { key: 'force', label: 'Wind force', min: 0.5, max: 2, default: 1 },
      { key: 'mass', label: 'Enemy mass', min: 0.5, max: 2.5, default: 1 },
      { key: 'friction', label: 'Ground friction', min: 0.3, max: 3, default: 1 },
      { key: 'wallDmg', label: 'Wall damage', min: 0, max: 4, default: 1.2 },
      { key: 'minSpeed', label: 'Min hit speed', min: 40, max: 250, default: 90, step: 5 },
    ],
  },
  {
    title: 'Spikes',
    panel: 'hazards',
    sliders: [
      { key: 'spikeDmg', label: 'Damage', min: 0, max: 6, default: 2, step: 1 },
      { key: 'spikeGap', label: 'Seconds between hits', min: 0.2, max: 3, default: 1 },
      { key: 'spikeWarn', label: 'Warning time', min: 0.2, max: 1.5, default: 0.6 },
      { key: 'spikeUp', label: 'Time up', min: 0.4, max: 3, default: 1.2 },
      { key: 'spikeRest', label: 'Rest time', min: 0.5, max: 6, default: 2.5 },
    ],
  },
  {
    title: 'Barrels',
    panel: 'hazards',
    sliders: [
      { key: 'barMass', label: 'Barrel mass', min: 0.5, max: 3, default: 1.2 },
      { key: 'blastDmg', label: 'Blast damage', min: 1, max: 10, default: 2, step: 0.5 },
      { key: 'blastR', label: 'Blast radius', min: 20, max: 90, default: 34, step: 2 },
      { key: 'blastPush', label: 'Blast knockback', min: 0.3, max: 2.5, default: 0.8 },
    ],
  },
  {
    title: 'Thugs & feel',
    panel: 'hazards',
    sliders: [
      { key: 'windup', label: 'Thug windup (sec)', min: 0.25, max: 1, default: 0.45, step: 0.05 },
      { key: 'lunge', label: 'Lunge distance', min: 0, max: 100, default: 70, step: 1 },
      { key: 'shake', label: 'Screen shake', min: 0, max: 2, default: 1 },
    ],
  },
];

/** Default slider step when a slider does not list its own. */
export const DEFAULT_SLIDER_STEP = 0.1;

/** localStorage key that remembers the slider values between visits. */
export const TUNING_STORAGE_KEY = 'windlab';

/**
 * The live tuning values, e.g. `tuning.gustClose`. Gameplay reads these directly.
 * @type {Record<string, number>}
 */
export const tuning = {};

/** Put every slider back to its default value (does not touch saved storage). */
export function applyTuningDefaults() {
  for (const group of TUNING_GROUPS) {
    for (const slider of group.sliders) {
      tuning[slider.key] = slider.default;
    }
  }
}

/** Read saved slider values from localStorage, ignoring anything that is not a number. */
export function loadSavedTuning() {
  try {
    const saved = JSON.parse(localStorage.getItem(TUNING_STORAGE_KEY) || '{}');
    for (const key in tuning) {
      if (typeof saved[key] === 'number') {
        tuning[key] = saved[key];
      }
    }
  } catch (error) {
    // No localStorage (private mode, tests) or corrupt data: keep the defaults.
  }
}

/** Write the current slider values to localStorage. */
export function saveTuning() {
  try {
    localStorage.setItem(TUNING_STORAGE_KEY, JSON.stringify(tuning));
  } catch (error) {
    // Storage is optional; the game works without it.
  }
}

applyTuningDefaults();
loadSavedTuning();
