export const combo = [
  {
    hitTime: 0.09,
    recovery: 0.19,
    range: 2.0,
    arc: 1.1,
    damage: 12,
    knockback: 4,
    lunge: 5,
    from: 1.6,
    to: -1.6,
  },
  {
    hitTime: 0.09,
    recovery: 0.19,
    range: 2.0,
    arc: 1.1,
    damage: 14,
    knockback: 4,
    lunge: 5,
    from: -1.6,
    to: 1.6,
  },
  {
    hitTime: 0.18,
    recovery: 0.28,
    range: 2.6,
    arc: 1.7,
    damage: 28,
    knockback: 11,
    lunge: 8,
    from: 2.6,
    to: -2.6,
  },
];

export const playerStats = {
  hp: 100,
  radius: 0.4,
  speed: 5.6,
  turnSpeed: 18,
  drag: 9,
  energyMax: 100,
  hitInvulnerability: 0.7,
  hitKnockback: 8,
  energyPerDamage: 0.45,
  healPerKill: 3,
};
export const sword = {
  buffer: 0.25,
  holdBuffer: 0.05,
  comboWindow: 0.4,
  assist: true,
  assistRange: 1.4,
  assistAngle: Math.PI, // half-angle around the intended direction
  closeHit: 0.6,
};
export const dash = {
  duration: 0.2,
  cooldown: 0.65,
  speed: 17,
  invulnerability: 0.32,
  perfectEnergy: 20,
  slowmo: 0.8,
};
export const burst = {
  range: 5,
  damage: 55,
  knockback: 15,
  invulnerability: 0.5,
};
