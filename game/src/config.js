// Every number that tunes Ember Clash lives here: the arena, the clock, the
// fighters' bodies and the frame data of every move. One place to balance.
export const CANVAS = { width: 960, height: 540 };
export const ARENA = { left: 46, right: 914, ground: 468 };
export const STEP = 1 / 60;
export const ROUND_TIME = 60;
export const ROUNDS_TO_WIN = 2;
export const MAX_HP = 100;
export const MAX_METER = 100;
export const SPECIAL_COST = 50;
export const GRAVITY = 0.72;
export const FIGHTER = { width: 46, height: 112, walkPush: 2.2 };

// Frames are counted at 60 fps. startup: frames before the hitbox turns on.
// active: frames the hitbox stays on. recovery: frames before the fighter
// can act again. hitstun/blockstun: frames the defender cannot act.
export const MOVES = {
  jab: {
    label: 'Jab', startup: 4, active: 4, recovery: 8,
    range: 56, damage: 5, hitstun: 11, blockstun: 7,
    pushback: 2.6, hitstop: 3, meterGain: 7, height: 26,
  },
  kick: {
    label: 'Round Kick', startup: 9, active: 5, recovery: 15,
    range: 78, damage: 9, hitstun: 17, blockstun: 11,
    pushback: 4.6, hitstop: 4, meterGain: 10, height: 30,
  },
  // Bram's special: a travelling fireball. Wren's is a dashing slash (see
  // fighters.js); both share the cost and the stun, and differ below.
  special: {
    label: 'Special', startup: 12, active: 6, recovery: 20,
    range: 92, damage: 12, hitstun: 20, blockstun: 12,
    pushback: 6.0, hitstop: 6, meterGain: 0, height: 30,
  },
};

export const PROJECTILE = { speed: 7.5, width: 30, height: 22, damage: 12, lifetime: 90 };
export const DASH = { speed: 13, frames: 12, damage: 13, hitstun: 20 };

// Palette of the Skyforge stage: dusk sky, molten floor, torchlight.
export const STAGE = {
  skyTop: '#1b1030',
  skyMid: '#57244a',
  skyLow: '#c65a2e',
  horizon: '#f2a35e',
  mountainFar: '#3a1f4d',
  mountainNear: '#241533',
  platformTop: '#4a3a52',
  platformFace: '#2c2133',
  platformEdge: '#6b5578',
  lava: '#ff7a1a',
  lavaBright: '#ffd23e',
  torch: '#ffb347',
};
